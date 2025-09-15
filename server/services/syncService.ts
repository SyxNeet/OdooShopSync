import { storage } from "../storage";
import { odooService } from "./odooService";
import { shopifyService } from "./shopifyService";
import type { SyncOperation, InsertSyncOperation, InsertSyncLog } from "@shared/schema";
import * as cron from "node-cron";

class SyncService {
  private broadcast?: (data: any) => void;
  private cronJobs: Map<string, cron.ScheduledTask> = new Map();

  setBroadcast(broadcastFn: (data: any) => void) {
    this.broadcast = broadcastFn;
  }

  // Initialize scheduled sync tasks
  initializeScheduledSyncs() {
    // Schedule full sync every 6 hours (at 0, 6, 12, 18)
    this.scheduleSync('full-sync', '0 */6 * * *', async () => {
      console.log('Running scheduled full sync...');
      await this.syncAll('scheduled');
    });

    // Schedule order sync every 30 minutes
    this.scheduleSync('orders-sync', '*/30 * * * *', async () => {
      console.log('Running scheduled orders sync...');
      await this.syncOrders('scheduled');
    });

    // Schedule inventory sync every 2 hours
    this.scheduleSync('inventory-sync', '0 */2 * * *', async () => {
      console.log('Running scheduled inventory sync...');
      await this.syncStock('scheduled');
    });

    // Schedule price sync daily at 3 AM
    this.scheduleSync('prices-sync', '0 3 * * *', async () => {
      console.log('Running scheduled prices sync...');
      await this.syncPrices('scheduled');
    });

    console.log('Scheduled sync tasks initialized');
  }

  // Schedule a specific sync task
  scheduleSync(name: string, cronPattern: string, syncFunction: () => Promise<void>) {
    // Stop existing task if it exists
    if (this.cronJobs.has(name)) {
      this.cronJobs.get(name)?.stop();
      this.cronJobs.delete(name);
    }

    // Create new scheduled task
    const task = cron.schedule(cronPattern, async () => {
      try {
        await this.broadcastUpdate({ 
          type: 'scheduled_sync_started', 
          taskName: name,
          timestamp: new Date()
        });
        
        await syncFunction();
        
        await this.broadcastUpdate({ 
          type: 'scheduled_sync_completed', 
          taskName: name,
          timestamp: new Date()
        });
      } catch (error) {
        console.error(`Scheduled sync ${name} failed:`, error);
        
        await this.broadcastUpdate({ 
          type: 'scheduled_sync_failed', 
          taskName: name,
          error: error instanceof Error ? error.message : 'Unknown error',
          timestamp: new Date()
        });
      }
    }, {
      scheduled: true,
      timezone: "UTC"
    });

    this.cronJobs.set(name, task);
    console.log(`Scheduled sync task "${name}" with pattern "${cronPattern}"`);
  }

  // Get all scheduled sync tasks
  getScheduledSyncs() {
    const tasks = [];
    for (const [name, task] of this.cronJobs.entries()) {
      let nextDate = null;
      try {
        // node-cron uses nextDates(count) not nextDate()
        const nextDates = task.nextDates(1);
        if (nextDates && nextDates.length > 0) {
          nextDate = nextDates[0].toISO(); // Convert to ISO string
        }
      } catch (error) {
        console.warn(`Failed to get next date for task ${name}:`, error);
      }
      
      tasks.push({
        name,
        running: task.getStatus() === 'scheduled',
        nextDate
      });
    }
    return tasks;
  }

  // Stop a scheduled sync task
  stopScheduledSync(name: string) {
    if (this.cronJobs.has(name)) {
      this.cronJobs.get(name)?.stop();
      this.cronJobs.delete(name);
      console.log(`Stopped scheduled sync task: ${name}`);
      return true;
    }
    return false;
  }

  // Stop all scheduled sync tasks
  stopAllScheduledSyncs() {
    for (const [name, task] of this.cronJobs.entries()) {
      task.stop();
      console.log(`Stopped scheduled sync task: ${name}`);
    }
    this.cronJobs.clear();
  }

  private async broadcastUpdate(data: any) {
    if (this.broadcast) {
      this.broadcast(data);
    }
  }

  async syncOrders(triggeredBy: string): Promise<SyncOperation> {
    const operation = await this.createOperation('orders', 'shopify_to_odoo', triggeredBy);
    
    try {
      await this.updateOperationStatus(operation.id, 'in_progress');
      await this.broadcastUpdate({ type: 'sync_started', entity: 'orders', operationId: operation.id });

      // Get Shopify orders
      const shopifyOrders = await shopifyService.getOrders();
      
      let successCount = 0;
      let errorCount = 0;

      for (const order of shopifyOrders) {
        try {
          // Check if order already exists in Odoo
          const existingOrder = await odooService.findOrderByShopifyId(order.id);
          
          if (!existingOrder) {
            // Create new order in Odoo
            const odooOrder = await odooService.createOrder(order);
            
            await this.createLog(operation.id, 'orders', order.id, 'create', 'success', null, order, odooOrder);
            successCount++;
          } else {
            // Update existing order
            const updatedOrder = await odooService.updateOrder(existingOrder.id, order);
            
            await this.createLog(operation.id, 'orders', order.id, 'update', 'success', null, order, updatedOrder);
            successCount++;
          }

          await this.broadcastUpdate({ 
            type: 'order_synced', 
            orderId: order.id, 
            operationId: operation.id 
          });

        } catch (error) {
          errorCount++;
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          
          await this.createLog(operation.id, 'orders', order.id, 'create', 'failed', errorMessage, order, null);
          
          await this.broadcastUpdate({ 
            type: 'order_sync_failed', 
            orderId: order.id, 
            error: errorMessage, 
            operationId: operation.id 
          });
        }
      }

      const completed = await this.completeOperation(operation.id, shopifyOrders.length, successCount, errorCount);
      
      await this.broadcastUpdate({ 
        type: 'sync_completed', 
        entity: 'orders', 
        operationId: operation.id,
        stats: { total: shopifyOrders.length, success: successCount, errors: errorCount }
      });

      return completed;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return await this.failOperation(operation.id, errorMessage);
    }
  }

  async syncProducts(triggeredBy: string): Promise<SyncOperation> {
    const operation = await this.createOperation('products', 'bidirectional', triggeredBy);
    
    try {
      await this.updateOperationStatus(operation.id, 'in_progress');
      await this.broadcastUpdate({ type: 'sync_started', entity: 'products', operationId: operation.id });

      // Get configuration for products sync
      const config = await storage.getSyncConfiguration('products');
      
      let successCount = 0;
      let errorCount = 0;
      let totalRecords = 0;

      // Sync from Odoo to Shopify
      if (config?.direction === 'odoo_to_shopify' || config?.direction === 'bidirectional') {
        const odooProducts = await odooService.getProducts();
        totalRecords += odooProducts.length;

        for (const product of odooProducts) {
          try {
            const shopifyProduct = await shopifyService.createOrUpdateProduct(product);
            
            await this.createLog(operation.id, 'products', product.id, 'update', 'success', null, product, shopifyProduct);
            successCount++;

            await this.broadcastUpdate({ 
              type: 'product_synced', 
              productId: product.id, 
              direction: 'odoo_to_shopify',
              operationId: operation.id 
            });

          } catch (error) {
            errorCount++;
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            await this.createLog(operation.id, 'products', product.id, 'update', 'failed', errorMessage, product, null);
          }
        }
      }

      // Sync from Shopify to Odoo
      if (config?.direction === 'shopify_to_odoo' || config?.direction === 'bidirectional') {
        const shopifyProducts = await shopifyService.getProducts();
        totalRecords += shopifyProducts.length;

        for (const product of shopifyProducts) {
          try {
            const odooProduct = await odooService.createOrUpdateProduct(product);
            
            await this.createLog(operation.id, 'products', product.id, 'update', 'success', null, product, odooProduct);
            successCount++;

            await this.broadcastUpdate({ 
              type: 'product_synced', 
              productId: product.id, 
              direction: 'shopify_to_odoo',
              operationId: operation.id 
            });

          } catch (error) {
            errorCount++;
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            await this.createLog(operation.id, 'products', product.id, 'update', 'failed', errorMessage, product, null);
          }
        }
      }

      const completed = await this.completeOperation(operation.id, totalRecords, successCount, errorCount);
      
      await this.broadcastUpdate({ 
        type: 'sync_completed', 
        entity: 'products', 
        operationId: operation.id,
        stats: { total: totalRecords, success: successCount, errors: errorCount }
      });

      return completed;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return await this.failOperation(operation.id, errorMessage);
    }
  }

  async syncStock(triggeredBy: string): Promise<SyncOperation> {
    const operation = await this.createOperation('stock', 'odoo_to_shopify', triggeredBy);
    
    try {
      await this.updateOperationStatus(operation.id, 'in_progress');
      await this.broadcastUpdate({ type: 'sync_started', entity: 'stock', operationId: operation.id });

      const stockLevels = await odooService.getStockLevels();
      
      let successCount = 0;
      let errorCount = 0;

      for (const stock of stockLevels) {
        try {
          await shopifyService.updateInventoryLevel(stock.sku, stock.quantity);
          
          await this.createLog(operation.id, 'stock', stock.sku, 'update', 'success', null, stock, null);
          successCount++;

        } catch (error) {
          errorCount++;
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          await this.createLog(operation.id, 'stock', stock.sku, 'update', 'failed', errorMessage, stock, null);
        }
      }

      const completed = await this.completeOperation(operation.id, stockLevels.length, successCount, errorCount);
      
      await this.broadcastUpdate({ 
        type: 'sync_completed', 
        entity: 'stock', 
        operationId: operation.id,
        stats: { total: stockLevels.length, success: successCount, errors: errorCount }
      });

      return completed;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return await this.failOperation(operation.id, errorMessage);
    }
  }

  async syncCustomers(triggeredBy: string): Promise<SyncOperation> {
    const operation = await this.createOperation('customers', 'bidirectional', triggeredBy);
    
    try {
      await this.updateOperationStatus(operation.id, 'in_progress');
      await this.broadcastUpdate({ type: 'sync_started', entity: 'customers', operationId: operation.id });

      // Get configuration
      const config = await storage.getSyncConfiguration('customers');
      
      let successCount = 0;
      let errorCount = 0;
      let totalRecords = 0;

      // Sync from Shopify to Odoo
      if (config?.direction === 'shopify_to_odoo' || config?.direction === 'bidirectional') {
        const shopifyCustomers = await shopifyService.getCustomers();
        totalRecords += shopifyCustomers.length;

        for (const customer of shopifyCustomers) {
          try {
            // Check for duplicate by email
            const existingCustomer = await odooService.findCustomerByEmail(customer.email);
            
            if (!existingCustomer) {
              const odooCustomer = await odooService.createCustomer(customer);
              await this.createLog(operation.id, 'customers', customer.id, 'create', 'success', null, customer, odooCustomer);
            } else {
              const updatedCustomer = await odooService.updateCustomer(existingCustomer.id, customer);
              await this.createLog(operation.id, 'customers', customer.id, 'update', 'success', null, customer, updatedCustomer);
            }
            
            successCount++;

          } catch (error) {
            errorCount++;
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            await this.createLog(operation.id, 'customers', customer.id, 'create', 'failed', errorMessage, customer, null);
          }
        }
      }

      const completed = await this.completeOperation(operation.id, totalRecords, successCount, errorCount);
      
      await this.broadcastUpdate({ 
        type: 'sync_completed', 
        entity: 'customers', 
        operationId: operation.id,
        stats: { total: totalRecords, success: successCount, errors: errorCount }
      });

      return completed;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return await this.failOperation(operation.id, errorMessage);
    }
  }

  async syncPrices(triggeredBy: string): Promise<SyncOperation> {
    const operation = await this.createOperation('prices', 'odoo_to_shopify', triggeredBy);
    
    try {
      await this.updateOperationStatus(operation.id, 'in_progress');
      await this.broadcastUpdate({ type: 'sync_started', entity: 'prices', operationId: operation.id });

      const prices = await odooService.getPrices();
      
      let successCount = 0;
      let errorCount = 0;

      for (const price of prices) {
        try {
          await shopifyService.updateProductPrice(price.sku, price.price);
          
          await this.createLog(operation.id, 'prices', price.sku, 'update', 'success', null, price, null);
          successCount++;

        } catch (error) {
          errorCount++;
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          await this.createLog(operation.id, 'prices', price.sku, 'update', 'failed', errorMessage, price, null);
        }
      }

      const completed = await this.completeOperation(operation.id, prices.length, successCount, errorCount);
      
      await this.broadcastUpdate({ 
        type: 'sync_completed', 
        entity: 'prices', 
        operationId: operation.id,
        stats: { total: prices.length, success: successCount, errors: errorCount }
      });

      return completed;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return await this.failOperation(operation.id, errorMessage);
    }
  }

  async syncAll(triggeredBy: string): Promise<SyncOperation[]> {
    const operations = await Promise.all([
      this.syncOrders(triggeredBy),
      this.syncProducts(triggeredBy),
      this.syncStock(triggeredBy),
      this.syncCustomers(triggeredBy),
      this.syncPrices(triggeredBy)
    ]);

    await this.broadcastUpdate({ 
      type: 'sync_all_completed', 
      operationIds: operations.map(op => op.id)
    });

    return operations;
  }

  private async createOperation(entityType: string, direction: string, triggeredBy: string): Promise<SyncOperation> {
    const operationData: InsertSyncOperation = {
      entityType: entityType as any,
      direction: direction as any,
      status: 'pending',
      triggeredBy,
      startedAt: new Date()
    };

    return await storage.createSyncOperation(operationData);
  }

  private async updateOperationStatus(id: string, status: string): Promise<SyncOperation> {
    return await storage.updateSyncOperation(id, { status: status as any });
  }

  private async completeOperation(id: string, recordCount: number, successCount: number, errorCount: number): Promise<SyncOperation> {
    const completedAt = new Date();
    const operation = await storage.getSyncOperation(id);
    const duration = operation?.startedAt ? Math.floor((completedAt.getTime() - operation.startedAt.getTime()) / 1000) : 0;

    return await storage.updateSyncOperation(id, {
      status: errorCount > 0 ? 'failed' : 'success',
      recordCount,
      successCount,
      errorCount,
      completedAt,
      duration
    });
  }

  private async failOperation(id: string, errorMessage: string): Promise<SyncOperation> {
    return await storage.updateSyncOperation(id, {
      status: 'failed',
      errorMessage,
      completedAt: new Date()
    });
  }

  private async createLog(operationId: string, entityType: string, entityId: string, action: string, status: string, errorMessage: string | null, sourceData: any, targetData: any): Promise<void> {
    const logData: InsertSyncLog = {
      operationId,
      entityType: entityType as any,
      entityId,
      action,
      status: status as any,
      errorMessage,
      sourceData,
      targetData
    };

    await storage.createSyncLog(logData);
  }
}

export const syncService = new SyncService();
