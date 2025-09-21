import { storage } from "../storage";
import { odooService } from "./odooService";
import { shopifyService } from "./shopifyService";
import type { SyncOperation, InsertSyncOperation, InsertSyncLog } from "@shared/schema";
import * as cron from "node-cron";
import { EnhancedError, normalizeError } from "../../shared/errorTypes";
import { logError, RetryManager, CircuitBreaker } from "../utils/errorHandler";

class SyncService {
  private broadcast?: (data: any) => void;
  private cronJobs: Map<string, cron.ScheduledTask> = new Map();
  private odooCircuitBreaker = new CircuitBreaker(5, 60000); // 5 failures, 1 min reset
  private shopifyCircuitBreaker = new CircuitBreaker(5, 60000);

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

      // Get Shopify orders with retry and circuit breaker
      const shopifyOrders = await RetryManager.withRetry(async () => {
        return await this.shopifyCircuitBreaker.execute(async () => {
          return await shopifyService.getOrders();
        }, 'shopify-get-orders');
      }, 3, 1000, 'shopify-get-orders');
      
      let successCount = 0;
      let errorCount = 0;

      for (const order of shopifyOrders) {
        try {
          // Process order with retry and circuit breaker, enhanced with ID mapping
          await RetryManager.withRetry(async () => {
            return await this.odooCircuitBreaker.execute(async () => {
              // Check for existing mapping first
              const existingMapping = await storage.getEntityMappingByShopifyId('orders', order.id);
              let odooOrder;
              
              if (existingMapping) {
                // Update existing order using mapped Odoo ID
                odooOrder = await odooService.updateOrder(existingMapping.odooId, order);
                
                // Update mapping timestamp
                await storage.updateEntityMapping(existingMapping.id, { 
                  lastSyncedAt: new Date() 
                });
                
                await this.createLog(operation.id, 'orders', order.id, 'update', 'success', null, order, odooOrder);
                successCount++;
              } else {
                // Check for existing order by Shopify ID as fallback
                const existingOrder = await odooService.findOrderByShopifyId(order.id);
                
                if (!existingOrder) {
                  // Create new order in Odoo
                  odooOrder = await odooService.createOrder(order);
                  
                  // Create new mapping
                  await storage.createEntityMapping({
                    entityType: 'orders',
                    odooId: odooOrder.id,
                    shopifyId: order.id,
                    lastSyncedAt: new Date()
                  });
                  
                  await this.createLog(operation.id, 'orders', order.id, 'create', 'success', null, order, odooOrder);
                  successCount++;
                } else {
                  // Update existing order and create mapping
                  odooOrder = await odooService.updateOrder(existingOrder.id, order);
                  
                  // Create mapping for existing order
                  await storage.createEntityMapping({
                    entityType: 'orders',
                    odooId: existingOrder.id,
                    shopifyId: order.id,
                    lastSyncedAt: new Date()
                  });
                  
                  await this.createLog(operation.id, 'orders', order.id, 'update', 'success', null, order, odooOrder);
                  successCount++;
                }
              }

              await this.broadcastUpdate({ 
                type: 'order_synced', 
                orderId: order.id, 
                operationId: operation.id 
              });
            }, `order-sync-${order.id}`);
          }, 3, 1000, `order-sync-${order.id}`);

        } catch (error) {
          errorCount++;
          
          // Enhanced error handling
          const enhancedError = error instanceof EnhancedError ? error : new EnhancedError(normalizeError(error), error instanceof Error ? error : undefined);
          
          logError(enhancedError, `Order sync failed for order ${order.id}`);
          
          await this.createLog(
            operation.id, 
            'orders', 
            order.id, 
            'create', 
            'failed', 
            enhancedError.details.userMessage,
            order, 
            null
          );
          
          await this.broadcastUpdate({ 
            type: 'order_sync_failed', 
            orderId: order.id, 
            error: enhancedError.details.userMessage,
            errorCode: enhancedError.details.code,
            retryable: enhancedError.details.retryable,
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
      // Enhanced top-level error handling for orders sync
      const enhancedError = error instanceof EnhancedError ? error : new EnhancedError(normalizeError(error), error instanceof Error ? error : undefined);
      
      logError(enhancedError, `Orders sync operation ${operation.id} failed`);
      
      await this.broadcastUpdate({
        type: 'sync_failed',
        entity: 'orders',
        operationId: operation.id,
        error: enhancedError.details.userMessage,
        errorCode: enhancedError.details.code,
        retryable: enhancedError.details.retryable
      });
      
      return await this.failOperation(operation.id, enhancedError.details.userMessage);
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
            // Check for existing mapping first
            const existingMapping = await storage.getEntityMappingByOdooId('products', product.id);
            let shopifyProduct;
            
            if (existingMapping) {
              // Update existing product using mapped Shopify ID
              shopifyProduct = await RetryManager.withRetry(async () => {
                return await this.shopifyCircuitBreaker.execute(async () => {
                  return await shopifyService.updateProduct(existingMapping.shopifyId, product);
                }, `shopify-update-product-${product.id}`);
              }, 3, 1000, `shopify-update-product-${product.id}`);
              
              // Update mapping timestamp
              await storage.updateEntityMapping(existingMapping.id, { 
                lastSyncedAt: new Date() 
              });
            } else {
              // Create or update product in Shopify
              shopifyProduct = await RetryManager.withRetry(async () => {
                return await this.shopifyCircuitBreaker.execute(async () => {
                  return await shopifyService.createOrUpdateProduct(product);
                }, `shopify-create-update-product-${product.id}`);
              }, 3, 1000, `shopify-create-update-product-${product.id}`);
              
              // Create new mapping if shopifyProduct has an ID
              if (shopifyProduct?.id) {
                await storage.createEntityMapping({
                  entityType: 'products',
                  odooId: product.id,
                  shopifyId: shopifyProduct.id,
                  lastSyncedAt: new Date()
                });
              }
            }
            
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
        const shopifyProducts = await RetryManager.withRetry(async () => {
          return await this.shopifyCircuitBreaker.execute(async () => {
            return await shopifyService.getProducts();
          }, 'shopify-get-products');
        }, 3, 1000, 'shopify-get-products');
        totalRecords += shopifyProducts.length;

        for (const product of shopifyProducts) {
          try {
            // Check for existing mapping first
            const existingMapping = await storage.getEntityMappingByShopifyId('products', product.id);
            let odooProduct;
            
            if (existingMapping) {
              // Update existing product using mapped Odoo ID
              odooProduct = await odooService.updateProduct(existingMapping.odooId, product);
              
              // Update mapping timestamp
              await storage.updateEntityMapping(existingMapping.id, { 
                lastSyncedAt: new Date() 
              });
            } else {
              // Create or update product in Odoo
              odooProduct = await odooService.createOrUpdateProduct(product);
              
              // Create new mapping if odooProduct has an ID
              if (odooProduct?.id) {
                await storage.createEntityMapping({
                  entityType: 'products',
                  odooId: odooProduct.id,
                  shopifyId: product.id,
                  lastSyncedAt: new Date()
                });
              }
            }
            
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
          await RetryManager.withRetry(async () => {
            return await this.shopifyCircuitBreaker.execute(async () => {
              return await shopifyService.updateInventoryLevel(stock.sku, stock.quantity);
            }, `shopify-update-inventory-${stock.sku}`);
          }, 3, 1000, `shopify-update-inventory-${stock.sku}`);
          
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
        const shopifyCustomers = await RetryManager.withRetry(async () => {
          return await this.shopifyCircuitBreaker.execute(async () => {
            return await shopifyService.getCustomers();
          }, 'shopify-get-customers');
        }, 3, 1000, 'shopify-get-customers');
        totalRecords += shopifyCustomers.length;

        for (const customer of shopifyCustomers) {
          try {
            // Check for existing mapping first
            const existingMapping = await storage.getEntityMappingByShopifyId('customers', customer.id);
            let odooCustomer;
            
            if (existingMapping) {
              // Update existing customer using mapped Odoo ID
              odooCustomer = await odooService.updateCustomer(existingMapping.odooId, customer);
              
              // Update mapping timestamp
              await storage.updateEntityMapping(existingMapping.id, { 
                lastSyncedAt: new Date() 
              });
              
              await this.createLog(operation.id, 'customers', customer.id, 'update', 'success', null, customer, odooCustomer);
            } else {
              // Check for duplicate by email as fallback
              const existingCustomer = await odooService.findCustomerByEmail(customer.email);
              
              if (!existingCustomer) {
                // Create new customer
                odooCustomer = await odooService.createCustomer(customer);
                
                // Create new mapping
                await storage.createEntityMapping({
                  entityType: 'customers',
                  odooId: odooCustomer.id,
                  shopifyId: customer.id,
                  lastSyncedAt: new Date()
                });
                
                await this.createLog(operation.id, 'customers', customer.id, 'create', 'success', null, customer, odooCustomer);
              } else {
                // Update existing customer and create mapping
                odooCustomer = await odooService.updateCustomer(existingCustomer.id, customer);
                
                // Create mapping for existing customer
                await storage.createEntityMapping({
                  entityType: 'customers',
                  odooId: existingCustomer.id,
                  shopifyId: customer.id,
                  lastSyncedAt: new Date()
                });
                
                await this.createLog(operation.id, 'customers', customer.id, 'update', 'success', null, customer, odooCustomer);
              }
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
          await RetryManager.withRetry(async () => {
            return await this.shopifyCircuitBreaker.execute(async () => {
              return await shopifyService.updateProductPrice(price.sku, price.price);
            }, `shopify-update-price-${price.sku}`);
          }, 3, 1000, `shopify-update-price-${price.sku}`);
          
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
