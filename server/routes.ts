import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { syncService } from "./services/syncService";
import { insertSyncConfigurationSchema, insertSyncOperationSchema } from "@shared/schema";
import { z } from "zod";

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
      const updated = await storage.updateSyncConfiguration(id, updates);
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update sync configuration" });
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

  return httpServer;
}
