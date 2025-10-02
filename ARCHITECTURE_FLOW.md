# 🔄 Luồng Hoạt Động Chi Tiết - OdooShopSync

## 📋 Tổng quan Kiến trúc

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   🖥️  Client     │────│   🌐 HTTP/WS      │────│   🚀 Server      │
│   (React UI)    │    │   (Port 5000)    │    │   (Express)     │
└─────────────────┘    └──────────────────┘    └─────────────────┘
         │                       │                       │
         └───────────────────────┼───────────────────────┘
                                 │
                    ┌────────────────────┐
                    │  🗄️  Database      │
                    │  (PostgreSQL)     │
                    └────────────────────┘
```

## 🚀 1. Application Startup (server/index.ts)

### 1.1 Express App Initialization

```typescript
// server/index.ts:39-41
const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
```

### 1.2 Request Logging Middleware

```typescript
// server/index.ts:9-37
app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;

  // Intercept response.json() to capture response data
  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }
      log(logLine);
    }
  });
  next();
});
```

### 1.3 Route Registration & Services Initialization

```typescript
// server/index.ts:39-41
const server = await registerRoutes(app);
```

## 🔗 2. Route Registration (server/routes.ts)

### 2.1 HTTP Server & WebSocket Setup

```typescript
// server/routes.ts:50-51
const httpServer = createServer(app);

// WebSocket server for real-time updates
const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

wss.on("connection", (ws) => {
  console.log("WebSocket client connected");
  ws.on("close", () => {
    console.log("WebSocket client disconnected");
  });
});
```

### 2.2 Broadcast Function Setup

```typescript
// server/routes.ts:64-71
const broadcast = (data: any) => {
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(data));
    }
  });
};

// Set broadcast function on sync service
syncService.setBroadcast(broadcast);
```

### 2.3 Service Initialization

```typescript
// server/routes.ts:76-80
// Initialize scheduled syncs
syncService.initializeScheduledSyncs();

// Start webhook retry scheduler
webhookService.startRetryScheduler();
console.log("Webhook retry scheduler initialized");
```

## 🔐 3. Webhook Processing Flow

### 3.1 Webhook Verification (HMAC-SHA256)

```typescript
// server/routes.ts:19-48
function verifyShopifyWebhook(req: any): boolean {
  try {
    const webhookSecret = process.env.SHOPIFY_WEBHOOK_SECRET;
    if (!webhookSecret) {
      console.warn(
        "SHOPIFY_WEBHOOK_SECRET not configured - webhook verification disabled"
      );
      return true; // Allow through if no secret configured (for development)
    }

    const signature = req.get("X-Shopify-Hmac-Sha256");
    if (!signature) return false;

    // Use raw body string for HMAC verification
    const body =
      req.rawBody || Buffer.from(JSON.stringify(req.body)).toString("utf8");
    const hash = crypto
      .createHmac("sha256", webhookSecret)
      .update(body, "utf8")
      .digest("base64");

    return crypto.timingSafeEqual(
      Buffer.from(signature, "base64"),
      Buffer.from(hash, "base64")
    );
  } catch (error) {
    console.error("Webhook verification error:", error);
    return false;
  }
}
```

### 3.2 Webhook Route Handler

```typescript
// Example: server/routes.ts:697-750
app.post("/webhooks/shopify/orders", async (req, res) => {
  try {
    // Verify webhook authenticity
    if (!verifyShopifyWebhook(req)) {
      console.warn('Invalid Shopify webhook signature for orders');
      return res.status(401).json({ message: "Unauthorized" });
    }

    // Process webhook with enhanced service
    const result = await webhookService.processWebhook(
      'shopify',
      webhookId,
      'orders',
      orderData.id,
      topic.split('/')[1] || 'updated',
      orderData,
      { 'X-Shopify-Topic': topic, ... }
    );

    if (result.success) {
      res.status(200).json({
        received: true,
        webhookDeliveryId: result.webhookDeliveryId,
        message: result.message
      });
    } else {
      // 202 Accepted - webhook will be retried
      res.status(202).json({
        received: true,
        webhookDeliveryId: result.webhookDeliveryId,
        message: result.message
      });
    }
  } catch (error) {
    res.status(500).json({ message: "Webhook processing failed" });
  }
});
```

### 3.3 Webhook Service Processing

```typescript
// server/services/webhookService.ts:20-81
async processWebhook(source, webhookId, entityType, entityId, eventType, payload, headers) {
  // Check idempotency - avoid duplicate processing
  const existingDelivery = await storage.getWebhookDelivery(source, webhookId);

  if (existingDelivery && existingDelivery.status === 'success') {
    return { success: true, webhookDeliveryId: existingDelivery.id, message: 'Already processed' };
  }

  // Create webhook delivery record
  let webhookDelivery = existingDelivery ?
    await storage.updateWebhookDelivery(existingDelivery.id, { status: 'received', payload, headers }) :
    await storage.createWebhookDelivery({ webhookId, source, entityType, entityId, eventType, payload, headers, status: 'received' });

  // Process asynchronously (fire and forget)
  this.processWebhookAsync(webhookDelivery.id, entityType, entityId, eventType, payload);

  return { success: true, webhookDeliveryId: webhookDelivery.id, message: 'Queued for processing' };
}
```

### 3.4 Asynchronous Webhook Processing

```typescript
// server/services/webhookService.ts:86-130
private async processWebhookAsync(webhookDeliveryId, entityType, entityId, eventType, payload) {
  try {
    // Update status to processing
    await storage.updateWebhookDelivery(webhookDeliveryId, { status: 'processing' });

    // Execute targeted sync
    const result = await this.executeWebhookSync(entityType, entityId, eventType, payload);

    if (result.success) {
      await storage.updateWebhookDelivery(webhookDeliveryId, {
        status: 'success',
        operationId: result.operationId
      });
    } else {
      // Schedule for retry
      const nextRetryAt = this.calculateNextRetry(1);
      await storage.updateWebhookAttempt(webhookDeliveryId, 1, result.error, nextRetryAt);
      await storage.updateWebhookDelivery(webhookDeliveryId, { status: 'retry_scheduled' });
    }
  } catch (error) {
    // Schedule for retry on error
    const nextRetryAt = this.calculateNextRetry(1);
    await storage.updateWebhookAttempt(webhookDeliveryId, 1, error.message, nextRetryAt);
    await storage.updateWebhookDelivery(webhookDeliveryId, { status: 'retry_scheduled' });
  }
}
```

## ⏰ 4. Scheduled Sync System

### 4.1 SyncService Initialization

```typescript
// server/services/syncService.ts:9-13
class SyncService {
  private broadcast?: (data: any) => void;
  private cronJobs: Map<string, cron.ScheduledTask> = new Map();
  private odooCircuitBreaker = new CircuitBreaker(5, 60000); // 5 failures, 1 min reset
  private shopifyCircuitBreaker = new CircuitBreaker(5, 60000);
}
```

### 4.2 Cron Pattern Conversion

```typescript
// server/services/syncService.ts:19-41
private minutesToCronPattern(minutes: number): string {
  if (minutes <= 0) return '0 0 1 1 0'; // Never run

  // Standard intervals
  if (minutes === 15) return '*/15 * * * *';  // Every 15 minutes
  if (minutes === 30) return '*/30 * * * *';  // Every 30 minutes
  if (minutes === 60) return '0 * * * *';     // Every hour
  if (minutes === 120) return '0 */2 * * *';  // Every 2 hours
  if (minutes === 360) return '0 */6 * * *';  // Every 6 hours
  if (minutes === 1440) return '0 3 * * *';  // Daily at 3 AM

  // Dynamic patterns for other intervals
  if (minutes < 60) {
    return `*/${minutes} * * * *`;
  } else if (minutes < 1440) {
    const hours = Math.floor(minutes / 60);
    return `0 */${hours} * * *`;
  } else {
    const days = Math.floor(minutes / 1440);
    return `0 3 */${days} * *`;
  }
}
```

### 4.3 Initialize Scheduled Syncs

```typescript
// server/services/syncService.ts:44-79
async initializeScheduledSyncs() {
  // Clear existing tasks
  this.stopAllScheduledSyncs();

  // Get configurations from database
  const configurations = await storage.getSyncConfigurations();
  const enabledConfigs = configurations.filter(config =>
    config.isEnabled && config.isAutomatic && config.scheduleInterval
  );

  // Schedule each enabled configuration
  for (const config of enabledConfigs) {
    await this.scheduleEntitySync(config);
  }

  // Fallback full sync if no configs
  if (enabledConfigs.length === 0) {
    this.scheduleSync('fallback-full-sync', '0 */6 * * *', async () => {
      await this.syncAll('scheduled');
    });
  }
}
```

### 4.4 Schedule Individual Entity Sync

```typescript
// server/services/syncService.ts:82-116
private async scheduleEntitySync(config: any) {
  const { entityType, scheduleInterval } = config;
  const cronPattern = this.minutesToCronPattern(scheduleInterval);
  const taskName = `${entityType}-sync`;

  this.scheduleSync(taskName, cronPattern, async () => {
    switch (entityType) {
      case 'orders': await this.syncOrders('scheduled'); break;
      case 'products': await this.syncProducts('scheduled'); break;
      case 'stock': await this.syncStock('scheduled'); break;
      case 'customers': await this.syncCustomers('scheduled'); break;
      case 'prices': await this.syncPrices('scheduled'); break;
    }
  });

  // Update next sync time in database
  const nextSync = new Date(Date.now() + scheduleInterval * 60 * 1000);
  await storage.updateSyncConfiguration(config.id, { nextSyncAt: nextSync });
}
```

## 🔄 5. Sync Operation Flow

### 5.1 Circuit Breaker Pattern

```typescript
// server/services/syncService.ts:12-13
private odooCircuitBreaker = new CircuitBreaker(5, 60000); // 5 failures, 1 min reset
private shopifyCircuitBreaker = new CircuitBreaker(5, 60000);
```

### 5.2 Sync Orders (Shopify → Odoo)

```typescript
// server/services/syncService.ts:298-436
async syncOrders(triggeredBy: string): Promise<SyncOperation> {
  const operation = await this.createOperation('orders', 'shopify_to_odoo', triggeredBy);

  // Get Shopify orders with circuit breaker protection
  const shopifyOrders = await RetryManager.withRetry(async () => {
    return await this.shopifyCircuitBreaker.execute(async () => {
      return await shopifyService.getOrders();
    }, 'shopify-get-orders');
  }, 3, 1000, 'shopify-get-orders');

  for (const order of shopifyOrders) {
    try {
      await RetryManager.withRetry(async () => {
        return await this.odooCircuitBreaker.execute(async () => {
          // Check existing mapping
          const existingMapping = await storage.getEntityMappingByShopifyId('orders', order.id);

          if (existingMapping) {
            // Update existing order
            odooOrder = await odooService.updateOrder(existingMapping.odooId, order);
          } else {
            // Create new order
            odooOrder = await odooService.createOrder(order);

            // Create mapping
            await storage.createEntityMapping({
              entityType: 'orders',
              odooId: odooOrder.id,
              shopifyId: order.id,
              lastSyncedAt: new Date()
            });
          }

          await this.createLog(operation.id, 'orders', order.id, 'create', 'success', null, order, odooOrder);
        }, `order-sync-${order.id}`);
      }, 3, 1000, `order-sync-${order.id}`);

      // Broadcast progress
      await this.broadcastUpdate({
        type: 'order_synced',
        orderId: order.id,
        operationId: operation.id
      });

    } catch (error) {
      // Error handling with detailed logging
      await this.createLog(operation.id, 'orders', order.id, 'create', 'failed', error.message, order, null);
    }
  }

  // Complete operation
  const completed = await this.completeOperation(operation.id, shopifyOrders.length, successCount, errorCount);

  // Broadcast completion
  await this.broadcastUpdate({
    type: 'sync_completed',
    entity: 'orders',
    operationId: operation.id,
    stats: { total: shopifyOrders.length, success: successCount, errors: errorCount }
  });

  return completed;
}
```

### 5.3 Entity Mapping System

```typescript
// Entity mapping ensures data consistency
interface EntityMapping {
  id: string;
  entityType: 'orders' | 'products' | 'customers' | ...;
  odooId: string;
  shopifyId: string;
  mappingStatus: 'active' | 'orphaned' | 'conflicted';
  lastSyncedAt: Date;
}

// Usage in sync operations
const existingMapping = await storage.getEntityMappingByShopifyId('orders', shopifyOrderId);
if (existingMapping) {
  // Update existing entity using mapped ID
  await odooService.updateOrder(existingMapping.odooId, orderData);
} else {
  // Create new entity and mapping
  const odooOrder = await odooService.createOrder(orderData);
  await storage.createEntityMapping({
    entityType: 'orders',
    odooId: odooOrder.id,
    shopifyId: orderData.id,
    lastSyncedAt: new Date()
  });
}
```

## 📡 6. Real-time Broadcasting System

### 6.1 Broadcast Function

```typescript
// server/routes.ts:64-71
const broadcast = (data: any) => {
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(data));
    }
  });
};
```

### 6.2 Sync Progress Broadcasting

```typescript
// server/services/syncService.ts:292-296
private async broadcastUpdate(data: any) {
  if (this.broadcast) {
    this.broadcast(data);
  }
}

// Usage during sync
await this.broadcastUpdate({
  type: 'sync_started',
  entity: 'orders',
  operationId: operation.id
});

await this.broadcastUpdate({
  type: 'order_synced',
  orderId: order.id,
  operationId: operation.id
});
```

## 🛡️ 7. Error Handling & Retry System

### 7.1 Retry Manager

```typescript
// server/utils/errorHandler.ts
export class RetryManager {
  static async withRetry<T>(
    operation: () => Promise<T>,
    maxRetries: number = 3,
    baseDelay: number = 1000,
    operationName: string = "operation"
  ): Promise<T> {
    let lastError: Error;

    for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error as Error;

        if (attempt <= maxRetries) {
          const delay = baseDelay * Math.pow(2, attempt - 1); // Exponential backoff
          console.warn(
            `${operationName} failed (attempt ${attempt}/${
              maxRetries + 1
            }), retrying in ${delay}ms:`,
            error
          );
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }

    throw lastError!;
  }
}
```

### 7.2 Circuit Breaker

```typescript
// server/utils/errorHandler.ts
export class CircuitBreaker {
  private failureCount = 0;
  private lastFailureTime = 0;
  private state: "CLOSED" | "OPEN" | "HALF_OPEN" = "CLOSED";

  constructor(
    private readonly failureThreshold: number,
    private readonly resetTimeout: number
  ) {}

  async execute<T>(
    operation: () => Promise<T>,
    operationName: string
  ): Promise<T> {
    if (this.state === "OPEN") {
      if (Date.now() - this.lastFailureTime > this.resetTimeout) {
        this.state = "HALF_OPEN";
      } else {
        throw new Error(`Circuit breaker is OPEN for ${operationName}`);
      }
    }

    try {
      const result = await operation();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess() {
    this.failureCount = 0;
    this.state = "CLOSED";
  }

  private onFailure() {
    this.failureCount++;
    this.lastFailureTime = Date.now();

    if (this.failureCount >= this.failureThreshold) {
      this.state = "OPEN";
    }
  }
}
```

## 🎯 8. API Routes Structure

### 8.1 Sync Management APIs

```typescript
// Manual sync triggers
POST /api/sync/orders     # Sync orders Shopify → Odoo
POST /api/sync/products   # Bidirectional product sync
POST /api/sync/stock      # Sync inventory Odoo → Shopify
POST /api/sync/customers  # Bidirectional customer sync
POST /api/sync/prices     # Sync prices Odoo → Shopify
POST /api/sync/all        # Full system sync

// Schedule management
PUT  /api/sync/schedules/:entityType       # Update sync schedule
POST /api/sync/schedules/:entityType/toggle # Enable/disable sync
GET  /api/sync/schedules/status            # Get current schedules

// Monitoring
GET /api/sync/configurations    # Get sync configurations
GET /api/sync/operations        # Get sync operation history
GET /api/sync/logs              # Get detailed sync logs
```

### 8.2 Webhook Endpoints

```typescript
POST /webhooks/shopify/orders     # Order webhook handler
POST /webhooks/shopify/customers  # Customer webhook handler
POST /webhooks/shopify/products   # Product webhook handler
```

## 📊 9. Database Operations Flow

### 9.1 Storage Layer (Repository Pattern)

```typescript
// server/storage.ts - Data Access Layer
class Storage {
  // Sync Operations
  async createSyncOperation(data: InsertSyncOperation): Promise<SyncOperation>;
  async updateSyncOperation(
    id: string,
    updates: Partial<SyncOperation>
  ): Promise<SyncOperation>;

  // Entity Mappings
  async createEntityMapping(data: InsertEntityMapping): Promise<EntityMapping>;
  async getEntityMappingByShopifyId(
    entityType: string,
    shopifyId: string
  ): Promise<EntityMapping | null>;

  // Webhook Management
  async createWebhookDelivery(
    data: InsertWebhookDelivery
  ): Promise<WebhookDelivery>;
  async updateWebhookDelivery(
    id: string,
    updates: Partial<WebhookDelivery>
  ): Promise<WebhookDelivery>;
}
```

### 9.2 Transaction Management

```typescript
// Each sync operation is wrapped in transactions
async syncOrders(triggeredBy: string) {
  const operation = await this.createOperation('orders', 'shopify_to_odoo', triggeredBy);

  try {
    // Process orders with individual transaction handling
    for (const order of shopifyOrders) {
      // Each order sync is atomic
      await this.processOrder(order, operation.id);
    }

    // Complete operation
    await this.completeOperation(operation.id, totalCount, successCount, errorCount);
  } catch (error) {
    await this.failOperation(operation.id, error.message);
  }
}
```

## 🎨 10. Frontend Integration

### 10.1 WebSocket Connection (client/src/hooks/useWebSocket.tsx)

```typescript
// Real-time updates from server
useEffect(() => {
  const ws = new WebSocket(`ws://${window.location.host}/ws`);

  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);

    switch (data.type) {
      case "sync_started":
        // Update UI with sync start
        break;
      case "order_synced":
        // Update progress
        break;
      case "sync_completed":
        // Show completion notification
        break;
    }
  };

  return () => ws.close();
}, []);
```

### 10.2 React Query Integration

```typescript
// client/src/lib/queryClient.ts
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      refetchOnWindowFocus: false,
    },
  },
});

// Usage in components
const { data: syncOperations } = useQuery({
  queryKey: ["/api/sync/operations"],
  refetchInterval: 30000, // Auto-refresh every 30s
});
```

## 🔄 11. Complete Flow Summary

### 11.1 Webhook Flow

```
1. Shopify Event → Webhook POST /webhooks/shopify/*
2. HMAC Verification → verifyShopifyWebhook()
3. Queue Processing → webhookService.processWebhook()
4. Async Processing → processWebhookAsync()
5. Entity Sync → syncService.syncOrders()
6. Database Update → Storage operations
7. Real-time Broadcast → WebSocket clients
```

### 11.2 Scheduled Sync Flow

```
1. Cron Trigger → node-cron schedule
2. Configuration Check → getSyncConfigurations()
3. Circuit Breaker Check → CircuitBreaker.execute()
4. API Calls → RetryManager.withRetry()
5. Entity Processing → Individual entity sync
6. Mapping Management → Entity mapping updates
7. Progress Broadcasting → WebSocket updates
8. Operation Completion → Status updates
```

### 11.3 Manual Sync Flow

```
1. UI Button Click → API POST /api/sync/*
2. Validation → Zod schema validation
3. Operation Creation → createSyncOperation()
4. Sync Execution → syncService methods
5. Real-time Updates → WebSocket broadcasting
6. Result Display → UI notifications
```

## 🎯 Key Architectural Patterns

1. **Circuit Breaker**: Prevents cascade failures
2. **Retry with Backoff**: Handles transient errors
3. **Idempotency**: Webhook duplicate prevention
4. **Repository Pattern**: Clean data access layer
5. **Observer Pattern**: Real-time UI updates
6. **Strategy Pattern**: Configurable sync directions
7. **Factory Pattern**: Dynamic sync operation creation

---

_This document provides a comprehensive view of how OdooShopSync processes data synchronization between Odoo ERP and Shopify eCommerce platforms._
