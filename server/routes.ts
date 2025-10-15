import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { syncService } from "./services/syncService";
import { webhookService } from "./services/webhookService";
import { odooService } from "./services/odooService";
import { shopifyService } from "./services/shopifyService";
import { 
  insertSyncConfigurationSchema, 
  insertSyncOperationSchema,
  insertPaymentSchema,
  insertFulfillmentSchema,
  insertRefundSchema
} from "@shared/schema";
import { z } from "zod";
import crypto from "crypto";

// Webhook verification function
function verifyShopifyWebhook(req: any): boolean {
  try {
    const webhookSecret = process.env.SHOPIFY_WEBHOOK_SECRET;
    if (!webhookSecret) {
      console.warn('SHOPIFY_WEBHOOK_SECRET not configured - webhook verification disabled');
      return false; // Allow through if no secret configured (for development)
    }

    const signature = req.get('X-Shopify-Hmac-Sha256');
    console.log('Webhook signature received:', signature);
    
    if (!signature) {
      console.log('No signature found in headers');
      return false;
    }

    // Use raw body string for HMAC verification
    const body = req.body ? req.body.toString('utf8') : '';
    
    const hash = crypto
      .createHmac('sha256', webhookSecret)
      .update(body, 'utf8')
      .digest('base64');
    
    const isValid = crypto.timingSafeEqual(
      Buffer.from(signature, 'base64'),
      Buffer.from(hash, 'base64')
    );
    
    return isValid;
  } catch (error) {
    console.error('Webhook verification error:', error instanceof Error ? error.message : 'Unknown error');
    return false;
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);

  // WebSocket server for real-time updates
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  
  wss.on('connection', (ws) => {
    console.log('WebSocket client connected');
    
    ws.on('close', () => {
      console.log('WebSocket client disconnected');
    });
  });

  // Broadcast function for real-time updates
  const broadcast = (data: any) => {
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify(data));
      }
    });
  };

  // Set broadcast function on sync service
  syncService.setBroadcast(broadcast);
  
  // Initialize scheduled syncs
  syncService.initializeScheduledSyncs();
  
  // Start webhook retry scheduler
  webhookService.startRetryScheduler();
  console.log('Webhook retry scheduler initialized');

  // API Routes

  // Get sync configurations
  app.get("/api/sync/configurations", async (req, res) => {
    try {
      const configurations = await storage.getSyncConfigurations();
      res.json(configurations);
    } catch (error) {
      res.status(500).json({ message: "Failed to get sync configurations" });
    }
  });

  // Update sync configuration
  app.post("/api/sync/configurations/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      
      // Clean up timestamp fields - remove null values and validate dates
      const cleanedUpdates = { ...updates };
      const timestampFields = ['lastSyncAt', 'nextSyncAt', 'createdAt', 'updatedAt'];
      
      timestampFields.forEach(field => {
        if (cleanedUpdates[field] === null || cleanedUpdates[field] === undefined) {
          delete cleanedUpdates[field];
        } else if (cleanedUpdates[field] && typeof cleanedUpdates[field] === 'string') {
          // Convert string to Date if it's a valid ISO string
          try {
            const date = new Date(cleanedUpdates[field]);
            if (isNaN(date.getTime())) {
              delete cleanedUpdates[field];
            } else {
              cleanedUpdates[field] = date;
            }
          } catch {
            delete cleanedUpdates[field];
          }
        }
      });
      
      console.log('Updating sync configuration:', id, cleanedUpdates);
      const updated = await storage.updateSyncConfiguration(id, cleanedUpdates);
      console.log('Configuration updated successfully:', updated);
      res.json(updated);
    } catch (error) {
      console.error('Failed to update sync configuration:', error);
      res.status(500).json({ 
        message: "Failed to update sync configuration",
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Create sync configuration
  app.post("/api/sync/configurations", async (req, res) => {
    try {
      const validated = insertSyncConfigurationSchema.parse(req.body);
      const created = await storage.createSyncConfiguration(validated);
      res.json(created);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid request data", errors: error.errors });
      } else {
        res.status(500).json({ message: "Failed to create sync configuration" });
      }
    }
  });

  // Get sync operations (history)
  app.get("/api/sync/operations", async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
      const operations = await storage.getSyncOperations(limit);
      res.json(operations);
    } catch (error) {
      res.status(500).json({ message: "Failed to get sync operations" });
    }
  });

 

  // Get sync logs
  app.get("/api/sync/logs", async (req, res) => {
    try {
      const operationId = req.query.operationId as string;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;
      const logs = await storage.getSyncLogs(operationId, limit);
      res.json(logs);
    } catch (error) {
      res.status(500).json({ message: "Failed to get sync logs" });
    }
  });

  // Get entity mappings
  app.get("/api/entity-mappings", async (req, res) => {
    try {
      const entityType = req.query.entityType as string;
      const mappings = await storage.getEntityMappings(entityType);
      res.json(mappings);
    } catch (error) {
      res.status(500).json({ message: "Failed to get entity mappings" });
    }
  });

  // Manual sync triggers
  app.post("/api/sync/orders", async (req, res) => {
    try {
      const operation = await syncService.syncOrders('manual');
      res.json(operation);
    } catch (error) {
      res.status(500).json({ message: "Failed to sync orders" });
    }
  });

  app.post("/api/sync/products", async (req, res) => {
    try {
      const operation = await syncService.syncProducts('manual');
      res.json(operation);
    } catch (error) {
      res.status(500).json({ message: "Failed to sync products" });
    }
  });

  app.post("/api/sync/stock", async (req, res) => {
    try {
      const operation = await syncService.syncStock('manual');
      res.json(operation);
    } catch (error) {
      res.status(500).json({ message: "Failed to sync stock" });
    }
  });

  app.post("/api/sync/customers", async (req, res) => {
    try {
      const operation = await syncService.syncCustomers('manual');
      res.json(operation);
    } catch (error) {
      res.status(500).json({ message: "Failed to sync customers" });
    }
  });

  app.post("/api/sync/prices", async (req, res) => {
    try {
      const operation = await syncService.syncPrices('manual');
      res.json(operation);
    } catch (error) {
      res.status(500).json({ message: "Failed to sync prices" });
    }
  });

  // Sync all entities
  app.post("/api/sync/all", async (req, res) => {
    try {
      const operations = await syncService.syncAll('manual');
      res.json(operations);
    } catch (error) {
      res.status(500).json({ message: "Failed to sync all entities" });
    }
  });

  // ===== SYNC SCHEDULE MANAGEMENT API (SRS: configurable 15/30 min intervals) =====
  
  // Update sync schedule for a specific entity
  app.put("/api/sync/schedules/:entityType", async (req, res) => {
    try {
      const { entityType } = req.params;
      const { scheduleInterval, isAutomatic = true } = req.body;

      if (!scheduleInterval || scheduleInterval <= 0) {
        return res.status(400).json({ 
          message: "scheduleInterval must be a positive number (in minutes)" 
        });
      }

      const success = await syncService.updateSyncSchedule(entityType, scheduleInterval, isAutomatic);
      
      if (success) {
        res.json({ 
          message: `Sync schedule updated for ${entityType}`,
          entityType,
          scheduleInterval,
          isAutomatic 
        });
      } else {
        res.status(500).json({ message: `Failed to update sync schedule for ${entityType}` });
      }
    } catch (error) {
      console.error('Failed to update sync schedule:', error);
      res.status(500).json({ 
        message: "Failed to update sync schedule",
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Toggle sync enabled/disabled for a specific entity
  app.post("/api/sync/schedules/:entityType/toggle", async (req, res) => {
    try {
      const { entityType } = req.params;
      const { enabled } = req.body;

      if (typeof enabled !== 'boolean') {
        return res.status(400).json({ 
          message: "enabled must be a boolean value" 
        });
      }

      const success = await syncService.toggleSyncEnabled(entityType, enabled);
      
      if (success) {
        res.json({ 
          message: `Sync ${enabled ? 'enabled' : 'disabled'} for ${entityType}`,
          entityType,
          enabled 
        });
      } else {
        res.status(500).json({ message: `Failed to toggle sync for ${entityType}` });
      }
    } catch (error) {
      console.error('Failed to toggle sync:', error);
      res.status(500).json({ 
        message: "Failed to toggle sync",
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Reload all sync schedules from database configurations
  app.post("/api/sync/schedules/reload", async (req, res) => {
    try {
      await syncService.reloadSyncSchedules();
      res.json({ 
        message: "Sync schedules reloaded successfully",
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Failed to reload sync schedules:', error);
      res.status(500).json({ 
        message: "Failed to reload sync schedules",
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Get current scheduled sync status
  app.get("/api/sync/schedules/status", async (req, res) => {
    try {
      const scheduledSyncs = syncService.getScheduledSyncs();
      const configurations = await storage.getSyncConfigurations();
      
      res.json({
        scheduledTasks: scheduledSyncs,
        configurations: configurations.map(config => ({
          id: config.id,
          entityType: config.entityType,
          scheduleInterval: config.scheduleInterval,
          isEnabled: config.isEnabled,
          isAutomatic: config.isAutomatic,
          lastSyncAt: config.lastSyncAt,
          nextSyncAt: config.nextSyncAt
        }))
      });
    } catch (error) {
      console.error('Failed to get sync schedules status:', error);
      res.status(500).json({ 
        message: "Failed to get sync schedules status",
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // ===== PAYMENTS API =====
  
  // Get all payments
  app.get("/api/payments", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 100;
      const offset = parseInt(req.query.offset as string) || 0;
      const payments = await storage.getPayments(limit, offset);
      res.json(payments);
    } catch (error) {
      res.status(500).json({ message: "Failed to get payments" });
    }
  });

  // Get payment by ID
  app.get("/api/payments/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const payment = await storage.getPayment(id);
      if (!payment) {
        return res.status(404).json({ message: "Payment not found" });
      }
      res.json(payment);
    } catch (error) {
      res.status(500).json({ message: "Failed to get payment" });
    }
  });

  // Create payment
  app.post("/api/payments", async (req, res) => {
    try {
      const validated = insertPaymentSchema.parse(req.body);
      const created = await storage.createPayment(validated);
      res.status(201).json(created);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid request data", errors: error.errors });
      } else if ((error as any).code === '23505') {
        // Unique constraint violation
        res.status(409).json({ message: "Payment with this Shopify transaction ID already exists" });
      } else {
        res.status(500).json({ message: "Failed to create payment" });
      }
    }
  });

  // Update payment
  app.put("/api/payments/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const validated = insertPaymentSchema.partial().parse(req.body);
      
      // Check if payment exists first
      const existing = await storage.getPayment(id);
      if (!existing) {
        return res.status(404).json({ message: "Payment not found" });
      }
      
      const updated = await storage.updatePayment(id, validated);
      res.json(updated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid request data", errors: error.errors });
      } else {
        res.status(500).json({ message: "Failed to update payment" });
      }
    }
  });

  // Delete payment
  app.delete("/api/payments/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deletePayment(id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete payment" });
    }
  });

  // Get payments by order
  app.get("/api/payments/order/:orderId", async (req, res) => {
    try {
      const { orderId } = req.params;
      const payments = await storage.getPaymentsByOrder(orderId);
      res.json(payments);
    } catch (error) {
      res.status(500).json({ message: "Failed to get payments for order" });
    }
  });

  // ===== FULFILLMENTS API =====
  
  // Get all fulfillments
  app.get("/api/fulfillments", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 100;
      const offset = parseInt(req.query.offset as string) || 0;
      const fulfillments = await storage.getFulfillments(limit, offset);
      res.json(fulfillments);
    } catch (error) {
      res.status(500).json({ message: "Failed to get fulfillments" });
    }
  });

  // Get fulfillment by ID
  app.get("/api/fulfillments/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const fulfillment = await storage.getFulfillment(id);
      if (!fulfillment) {
        return res.status(404).json({ message: "Fulfillment not found" });
      }
      res.json(fulfillment);
    } catch (error) {
      res.status(500).json({ message: "Failed to get fulfillment" });
    }
  });

  // Create fulfillment
  app.post("/api/fulfillments", async (req, res) => {
    try {
      const validated = insertFulfillmentSchema.parse(req.body);
      const created = await storage.createFulfillment(validated);
      res.status(201).json(created);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid request data", errors: error.errors });
      } else if ((error as any).code === '23505') {
        // Unique constraint violation
        res.status(409).json({ message: "Fulfillment with this Shopify fulfillment ID already exists" });
      } else {
        res.status(500).json({ message: "Failed to create fulfillment" });
      }
    }
  });

  // Update fulfillment
  app.put("/api/fulfillments/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const validated = insertFulfillmentSchema.partial().parse(req.body);
      
      // Check if fulfillment exists first
      const existing = await storage.getFulfillment(id);
      if (!existing) {
        return res.status(404).json({ message: "Fulfillment not found" });
      }
      
      const updated = await storage.updateFulfillment(id, validated);
      res.json(updated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid request data", errors: error.errors });
      } else {
        res.status(500).json({ message: "Failed to update fulfillment" });
      }
    }
  });

  // Delete fulfillment
  app.delete("/api/fulfillments/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteFulfillment(id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete fulfillment" });
    }
  });

  // Get fulfillments by order
  app.get("/api/fulfillments/order/:orderId", async (req, res) => {
    try {
      const { orderId } = req.params;
      const fulfillments = await storage.getFulfillmentsByOrder(orderId);
      res.json(fulfillments);
    } catch (error) {
      res.status(500).json({ message: "Failed to get fulfillments for order" });
    }
  });

  // ===== REFUNDS API =====
  
  // Get all refunds
  app.get("/api/refunds", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 100;
      const offset = parseInt(req.query.offset as string) || 0;
      const refunds = await storage.getRefunds(limit, offset);
      res.json(refunds);
    } catch (error) {
      res.status(500).json({ message: "Failed to get refunds" });
    }
  });

  // Get refund by ID
  app.get("/api/refunds/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const refund = await storage.getRefund(id);
      if (!refund) {
        return res.status(404).json({ message: "Refund not found" });
      }
      res.json(refund);
    } catch (error) {
      res.status(500).json({ message: "Failed to get refund" });
    }
  });

  // Create refund
  app.post("/api/refunds", async (req, res) => {
    try {
      const validated = insertRefundSchema.parse(req.body);
      const created = await storage.createRefund(validated);
      res.status(201).json(created);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid request data", errors: error.errors });
      } else if ((error as any).code === '23505') {
        // Unique constraint violation
        res.status(409).json({ message: "Refund with this Shopify refund ID already exists" });
      } else {
        res.status(500).json({ message: "Failed to create refund" });
      }
    }
  });

  // Update refund
  app.put("/api/refunds/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const validated = insertRefundSchema.partial().parse(req.body);
      
      // Check if refund exists first
      const existing = await storage.getRefund(id);
      if (!existing) {
        return res.status(404).json({ message: "Refund not found" });
      }
      
      const updated = await storage.updateRefund(id, validated);
      res.json(updated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid request data", errors: error.errors });
      } else {
        res.status(500).json({ message: "Failed to update refund" });
      }
    }
  });

  // Delete refund
  app.delete("/api/refunds/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteRefund(id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete refund" });
    }
  });

  // Get refunds by order
  app.get("/api/refunds/order/:orderId", async (req, res) => {
    try {
      const { orderId } = req.params;
      const refunds = await storage.getRefundsByOrder(orderId);
      res.json(refunds);
    } catch (error) {
      res.status(500).json({ message: "Failed to get refunds for order" });
    }
  });

  // Get connection status
  app.get("/api/connections/status", async (req, res) => {
    try {
      const status = await storage.getConnectionStatus();
      res.json(status);
    } catch (error) {
      res.status(500).json({ message: "Failed to get connection status" });
    }
  });

  // Get system stats
  app.get("/api/stats", async (req, res) => {
    try {
      const stats = await storage.getSystemStats();
      res.json(stats || {
        ordersSynced: 0,
        productsSynced: 0,
        customersSynced: 0,
        stockSynced: 0,
        pricesSynced: 0,
        totalErrors: 0
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to get system stats" });
    }
  });

  // Settings API endpoints
  app.post("/api/settings/:service", async (req, res) => {
    try {
      const { service } = req.params;
      const config = req.body;
      
      // Update service configuration
      if (service === 'odoo') {
        odooService.updateConfig(config);
      } else if (service === 'shopify') {
        shopifyService.updateConfig(config);
      } else {
        res.status(400).json({ message: "Invalid service" });
        return;
      }
      
      // Update connection status with new configuration
      await storage.updateConnectionStatus(service, {
        configuration: config,
        lastCheckedAt: new Date(),
        errorMessage: null
      });
      
      res.json({ success: true, message: `${service} configuration saved` });
    } catch (error) {
      res.status(500).json({ message: "Failed to save configuration" });
    }
  });

  app.post("/api/connections/test/:service", async (req, res) => {
    try {
      const { service } = req.params;
      let testResult: { success: boolean; message: string };
      
      if (service === 'odoo') {
        testResult = await odooService.testConnection();
      } else if (service === 'shopify') {
        testResult = await shopifyService.testConnection();
      } else {
        res.status(400).json({ message: "Invalid service" });
        return;
      }
      
      await storage.updateConnectionStatus(service, {
        isConnected: testResult.success,
        lastCheckedAt: new Date(),
        errorMessage: testResult.success ? null : testResult.message
      });
      
      res.json(testResult);
    } catch (error) {
      res.status(500).json({ message: "Failed to test connection" });
    }
  });

  // Webhook endpoints
  app.post("/webhooks/shopify/orders", async (req, res) => {
    try {
      // Verify webhook authenticity using HMAC
      if (!verifyShopifyWebhook(req)) {
        console.warn('Invalid Shopify webhook signature for orders');
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      // Extract webhook metadata
      const webhookId = req.get('X-Shopify-Webhook-Id') || `fallback-${Date.now()}`;
      const topic = req.get('X-Shopify-Topic') || 'orders/updated';
      
      // Parse JSON from raw body
      let orderData;
      try {
        orderData = JSON.parse(req.body.toString('utf8'));
      } catch (error) {
        console.error('Failed to parse webhook JSON:', error);
        return res.status(400).json({ message: "Invalid JSON payload" });
      }
      
      console.log('Parsed order data:', JSON.stringify(orderData, null, 2));
      
      if (!orderData || !orderData.id) {
        console.warn('Invalid order webhook data - missing order ID');
        return res.status(400).json({ message: "Invalid webhook payload" });
      }
      
      console.log(`Shopify order webhook received: ${webhookId} - ${topic}`);
      
      // Process webhook with enhanced service
      const result = await webhookService.processWebhook(
        'shopify',
        webhookId,
        'orders',
        orderData.id,
        topic.split('/')[1] || 'updated', // Extract event type (created/updated/deleted)
        orderData,
        {
          'X-Shopify-Topic': topic,
          'X-Shopify-Shop-Domain': req.get('X-Shopify-Shop-Domain'),
          'X-Shopify-Webhook-Id': webhookId
        }
      );
      
      if (result.success) {
        res.status(200).json({ 
          received: true,
          webhookDeliveryId: result.webhookDeliveryId,
          message: result.message 
        });
      } else {
        console.warn(`Order webhook processing failed: ${result.message}`);
        res.status(202).json({ // 202 Accepted - webhook will be retried
          received: true,
          webhookDeliveryId: result.webhookDeliveryId,
          message: result.message 
        });
      }
    } catch (error) {
      console.error('Shopify order webhook error:', error instanceof Error ? error.message : 'Unknown error');
      res.status(500).json({ message: "Webhook processing failed" });
    }
  });

  app.post("/webhooks/shopify/customers", async (req, res) => {
    try {
      // Verify webhook authenticity using HMAC
      if (!verifyShopifyWebhook(req)) {
        console.warn('Invalid Shopify webhook signature for customers');
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      // Extract webhook metadata
      const webhookId = req.get('X-Shopify-Webhook-Id') || `fallback-${Date.now()}`;
      const topic = req.get('X-Shopify-Topic') || 'customers/updated';
      
      // Parse JSON from raw body
      let customerData;
      try {
        customerData = JSON.parse(req.body.toString('utf8'));
      } catch (error) {
        console.error('Failed to parse webhook JSON:', error);
        return res.status(400).json({ message: "Invalid JSON payload" });
      }
      
      if (!customerData || !customerData.id) {
        console.warn('Invalid customer webhook data - missing customer ID');
        return res.status(400).json({ message: "Invalid webhook payload" });
      }
      
      console.log(`Shopify customer webhook received: ${webhookId} - ${topic}`);
      
      // Process webhook with enhanced service
      const result = await webhookService.processWebhook(
        'shopify',
        webhookId,
        'customers',
        customerData.id,
        topic.split('/')[1] || 'updated',
        customerData,
        {
          'X-Shopify-Topic': topic,
          'X-Shopify-Shop-Domain': req.get('X-Shopify-Shop-Domain'),
          'X-Shopify-Webhook-Id': webhookId
        }
      );
      
      if (result.success) {
        res.status(200).json({ 
          received: true,
          webhookDeliveryId: result.webhookDeliveryId,
          message: result.message 
        });
      } else {
        console.warn(`Customer webhook processing failed: ${result.message}`);
        res.status(202).json({
          received: true,
          webhookDeliveryId: result.webhookDeliveryId,
          message: result.message 
        });
      }
    } catch (error) {
      console.error('Shopify customer webhook error:', error instanceof Error ? error.message : 'Unknown error');
      res.status(500).json({ message: "Webhook processing failed" });
    }
  });

  app.post("/webhooks/shopify/products", async (req, res) => {
    try {
      // Verify webhook authenticity using HMAC
      if (!verifyShopifyWebhook(req)) {
        console.warn('Invalid Shopify webhook signature for products');
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      // Extract webhook metadata
      const webhookId = req.get('X-Shopify-Webhook-Id') || `fallback-${Date.now()}`;
      const topic = req.get('X-Shopify-Topic') || 'products/updated';
      
      // Parse JSON from raw body
      let productData;
      try {
        productData = JSON.parse(req.body.toString('utf8'));
      } catch (error) {
        console.error('Failed to parse webhook JSON:', error);
        return res.status(400).json({ message: "Invalid JSON payload" });
      }
      
      if (!productData || !productData.id) {
        console.warn('Invalid product webhook data - missing product ID');
        return res.status(400).json({ message: "Invalid webhook payload" });
      }
      
      console.log(`Shopify product webhook received: ${webhookId} - ${topic}`);
      
      // Process webhook with enhanced service
      const result = await webhookService.processWebhook(
        'shopify',
        webhookId,
        'products',
        productData.id,
        topic.split('/')[1] || 'updated',
        productData,
        {
          'X-Shopify-Topic': topic,
          'X-Shopify-Shop-Domain': req.get('X-Shopify-Shop-Domain'),
          'X-Shopify-Webhook-Id': webhookId
        }
      );
      
      if (result.success) {
        res.status(200).json({ 
          received: true,
          webhookDeliveryId: result.webhookDeliveryId,
          message: result.message 
        });
      } else {
        console.warn(`Product webhook processing failed: ${result.message}`);
        res.status(202).json({
          received: true,
          webhookDeliveryId: result.webhookDeliveryId,
          message: result.message 
        });
      }
    } catch (error) {
      console.error('Shopify product webhook error:', error instanceof Error ? error.message : 'Unknown error');
      res.status(500).json({ message: "Webhook processing failed" });
    }
  });

  // Webhook management endpoints
  app.get("/api/webhooks", async (req, res) => {
    try {
      // In a real implementation, this would fetch registered webhooks from Shopify
      const mockWebhooks = [
        {
          id: 'wh_orders_001',
          topic: 'orders/create',
          address: `${req.protocol}://${req.get('host')}/webhooks/shopify/orders`,
          created_at: new Date().toISOString(),
          format: 'json'
        },
        {
          id: 'wh_customers_001', 
          topic: 'customers/create',
          address: `${req.protocol}://${req.get('host')}/webhooks/shopify/customers`,
          created_at: new Date().toISOString(),
          format: 'json'
        }
      ];
      
      res.json(mockWebhooks);
    } catch (error) {
      res.status(500).json({ message: "Failed to get webhooks" });
    }
  });

  app.post("/api/webhooks/register", async (req, res) => {
    try {
      const { topics } = req.body;
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      
      const results = [];
      
      for (const topic of topics) {
        // In a real implementation, this would register webhooks with Shopify API
        const webhookUrl = `${baseUrl}/webhooks/shopify/${topic.split('/')[0]}`;
        
        const mockResult = {
          topic,
          address: webhookUrl,
          success: true,
          id: `wh_${topic.replace('/', '_')}_${Date.now()}`
        };
        
        results.push(mockResult);
        console.log(`Mock webhook registered: ${topic} -> ${webhookUrl}`);
      }
      
      res.json({ results, message: "Webhooks registered successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to register webhooks" });
    }
  });

  // Scheduled sync management endpoints
  app.get("/api/scheduled-syncs", async (req, res) => {
    try {
      const tasks = syncService.getScheduledSyncs();
      res.json(tasks);
    } catch (error) {
      res.status(500).json({ message: "Failed to get scheduled syncs" });
    }
  });

  app.post("/api/scheduled-syncs/:name/stop", async (req, res) => {
    try {
      const { name } = req.params;
      const stopped = syncService.stopScheduledSync(name);
      
      if (stopped) {
        res.json({ message: `Scheduled sync ${name} stopped` });
      } else {
        res.status(404).json({ message: `Scheduled sync ${name} not found` });
      }
    } catch (error) {
      res.status(500).json({ message: "Failed to stop scheduled sync" });
    }
  });

  app.post("/api/scheduled-syncs/stop-all", async (req, res) => {
    try {
      syncService.stopAllScheduledSyncs();
      res.json({ message: "All scheduled syncs stopped" });
    } catch (error) {
      res.status(500).json({ message: "Failed to stop all scheduled syncs" });
    }
  });

  app.post("/api/scheduled-syncs/restart", async (req, res) => {
    try {
      syncService.stopAllScheduledSyncs();
      syncService.initializeScheduledSyncs();
      res.json({ message: "Scheduled syncs restarted" });
    } catch (error) {
      res.status(500).json({ message: "Failed to restart scheduled syncs" });
    }
  });

  return httpServer;
}
