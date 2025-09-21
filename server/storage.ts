import { 
  users, syncConfigurations, syncOperations, syncLogs, connectionStatus, entityMappings, 
  webhookDeliveries, payments, fulfillments, refunds, systemStats,
  type User, type InsertUser, type SyncConfiguration, type InsertSyncConfiguration,
  type SyncOperation, type InsertSyncOperation, type SyncLog, type InsertSyncLog,
  type ConnectionStatus, type InsertConnectionStatus, type EntityMapping, type InsertEntityMapping,
  type WebhookDelivery, type InsertWebhookDelivery, type Payment, type InsertPayment,
  type Fulfillment, type InsertFulfillment, type Refund, type InsertRefund, 
  type SystemStats, type InsertSystemStats
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, gte, lte } from "drizzle-orm";

export interface IStorage {
  // User methods
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Sync configuration methods
  getSyncConfigurations(): Promise<SyncConfiguration[]>;
  getSyncConfiguration(entityType: string): Promise<SyncConfiguration | undefined>;
  updateSyncConfiguration(id: string, config: Partial<SyncConfiguration>): Promise<SyncConfiguration>;
  createSyncConfiguration(config: InsertSyncConfiguration): Promise<SyncConfiguration>;

  // Sync operation methods
  getSyncOperations(limit?: number): Promise<SyncOperation[]>;
  getSyncOperation(id: string): Promise<SyncOperation | undefined>;
  createSyncOperation(operation: InsertSyncOperation): Promise<SyncOperation>;
  updateSyncOperation(id: string, updates: Partial<SyncOperation>): Promise<SyncOperation>;

  // Sync log methods
  getSyncLogs(operationId?: string, limit?: number): Promise<SyncLog[]>;
  createSyncLog(log: InsertSyncLog): Promise<SyncLog>;

  // Connection status methods
  getConnectionStatus(): Promise<ConnectionStatus[]>;
  updateConnectionStatus(service: string, status: Partial<ConnectionStatus>): Promise<ConnectionStatus>;

  // Entity mapping methods
  getEntityMapping(entityType: string, odooId?: string, shopifyId?: string): Promise<EntityMapping | undefined>;
  createEntityMapping(mapping: InsertEntityMapping): Promise<EntityMapping>;
  updateEntityMapping(id: string, updates: Partial<EntityMapping>): Promise<EntityMapping>;
  getEntityMappings(entityType?: string): Promise<EntityMapping[]>;
  getEntityMappingByOdooId(entityType: string, odooId: string): Promise<EntityMapping | undefined>;
  getEntityMappingByShopifyId(entityType: string, shopifyId: string): Promise<EntityMapping | undefined>;
  orphanEntityMapping(id: string): Promise<EntityMapping>;

  // Webhook delivery methods
  createWebhookDelivery(delivery: InsertWebhookDelivery): Promise<WebhookDelivery>;
  getWebhookDelivery(source: string, webhookId: string): Promise<WebhookDelivery | undefined>;
  updateWebhookDelivery(id: string, updates: Partial<WebhookDelivery>): Promise<WebhookDelivery>;
  getWebhookDeliveries(limit?: number, status?: string): Promise<WebhookDelivery[]>;
  getWebhooksForRetry(limit?: number): Promise<WebhookDelivery[]>;
  updateWebhookAttempt(id: string, attemptCount: number, lastError?: string, nextRetryAt?: Date): Promise<WebhookDelivery>;

  // Payment methods
  createPayment(payment: InsertPayment): Promise<Payment>;
  getPayment(id: string): Promise<Payment | undefined>;
  getPayments(limit?: number, offset?: number): Promise<Payment[]>;
  getPaymentByShopifyId(shopifyTransactionId: string): Promise<Payment | undefined>;
  updatePayment(id: string, updates: Partial<Payment>): Promise<Payment>;
  deletePayment(id: string): Promise<void>;
  getPaymentsByOrder(orderId: string): Promise<Payment[]>;

  // Fulfillment methods
  createFulfillment(fulfillment: InsertFulfillment): Promise<Fulfillment>;
  getFulfillment(id: string): Promise<Fulfillment | undefined>;
  getFulfillments(limit?: number, offset?: number): Promise<Fulfillment[]>;
  getFulfillmentByShopifyId(shopifyFulfillmentId: string): Promise<Fulfillment | undefined>;
  updateFulfillment(id: string, updates: Partial<Fulfillment>): Promise<Fulfillment>;
  deleteFulfillment(id: string): Promise<void>;
  getFulfillmentsByOrder(orderId: string): Promise<Fulfillment[]>;

  // Refund methods
  createRefund(refund: InsertRefund): Promise<Refund>;
  getRefund(id: string): Promise<Refund | undefined>;
  getRefunds(limit?: number, offset?: number): Promise<Refund[]>;
  getRefundByShopifyId(shopifyRefundId: string): Promise<Refund | undefined>;
  updateRefund(id: string, updates: Partial<Refund>): Promise<Refund>;
  deleteRefund(id: string): Promise<void>;
  getRefundsByOrder(orderId: string): Promise<Refund[]>;

  // System stats methods
  getSystemStats(): Promise<SystemStats | undefined>;
  updateSystemStats(stats: Partial<SystemStats>): Promise<SystemStats>;
}

export class DatabaseStorage implements IStorage {
  // User methods
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  // Sync configuration methods
  async getSyncConfigurations(): Promise<SyncConfiguration[]> {
    return await db.select().from(syncConfigurations);
  }

  async getSyncConfiguration(entityType: string): Promise<SyncConfiguration | undefined> {
    const [config] = await db.select().from(syncConfigurations)
      .where(eq(syncConfigurations.entityType, entityType as any));
    return config || undefined;
  }

  async updateSyncConfiguration(id: string, config: Partial<SyncConfiguration>): Promise<SyncConfiguration> {
    const [updated] = await db.update(syncConfigurations)
      .set({ ...config, updatedAt: new Date() })
      .where(eq(syncConfigurations.id, id))
      .returning();
    return updated;
  }

  async createSyncConfiguration(config: InsertSyncConfiguration): Promise<SyncConfiguration> {
    const [created] = await db.insert(syncConfigurations).values(config).returning();
    return created;
  }

  // Sync operation methods
  async getSyncOperations(limit: number = 50): Promise<SyncOperation[]> {
    return await db.select().from(syncOperations)
      .orderBy(desc(syncOperations.createdAt))
      .limit(limit);
  }

  async getSyncOperation(id: string): Promise<SyncOperation | undefined> {
    const [operation] = await db.select().from(syncOperations)
      .where(eq(syncOperations.id, id));
    return operation || undefined;
  }

  async createSyncOperation(operation: InsertSyncOperation): Promise<SyncOperation> {
    const [created] = await db.insert(syncOperations).values(operation).returning();
    return created;
  }

  async updateSyncOperation(id: string, updates: Partial<SyncOperation>): Promise<SyncOperation> {
    const [updated] = await db.update(syncOperations)
      .set(updates)
      .where(eq(syncOperations.id, id))
      .returning();
    return updated;
  }

  // Sync log methods
  async getSyncLogs(operationId?: string, limit: number = 100): Promise<SyncLog[]> {
    const query = db.select().from(syncLogs);
    
    if (operationId) {
      return await query.where(eq(syncLogs.operationId, operationId))
        .orderBy(desc(syncLogs.createdAt))
        .limit(limit);
    }
    
    return await query.orderBy(desc(syncLogs.createdAt)).limit(limit);
  }

  async createSyncLog(log: InsertSyncLog): Promise<SyncLog> {
    const [created] = await db.insert(syncLogs).values(log).returning();
    return created;
  }

  // Connection status methods
  async getConnectionStatus(): Promise<ConnectionStatus[]> {
    const statuses = await db.select().from(connectionStatus);
    // Filter out sensitive configuration data before returning
    return statuses.map(status => ({
      ...status,
      configuration: status.configuration ? this.filterSensitiveConfig(status.configuration) : null
    }));
  }

  private filterSensitiveConfig(config: any): any {
    if (!config || typeof config !== 'object') return config;
    
    const filtered = { ...config };
    
    // Remove sensitive fields that might contain credentials
    const sensitiveFields = [
      'password', 'secret', 'token', 'key', 'credential',
      'apiKey', 'api_key', 'accessToken', 'access_token',
      'privateKey', 'private_key', 'webhookSecret', 'webhook_secret',
      'clientSecret', 'client_secret', 'authToken', 'auth_token'
    ];
    
    sensitiveFields.forEach(field => {
      if (filtered[field]) {
        filtered[field] = '***';
      }
    });
    
    return filtered;
  }

  async updateConnectionStatus(service: string, status: Partial<ConnectionStatus>): Promise<ConnectionStatus> {
    const existing = await db.select().from(connectionStatus)
      .where(eq(connectionStatus.service, service));
    
    if (existing.length > 0) {
      const [updated] = await db.update(connectionStatus)
        .set({ ...status, updatedAt: new Date() })
        .where(eq(connectionStatus.service, service))
        .returning();
      return updated;
    } else {
      const [created] = await db.insert(connectionStatus)
        .values({ service, ...status, updatedAt: new Date() })
        .returning();
      return created;
    }
  }

  // Entity mapping methods
  async getEntityMapping(entityType: string, odooId?: string, shopifyId?: string): Promise<EntityMapping | undefined> {
    let conditions = [eq(entityMappings.entityType, entityType as any)];
    
    if (odooId) {
      conditions.push(eq(entityMappings.odooId, odooId));
    }
    
    if (shopifyId) {
      conditions.push(eq(entityMappings.shopifyId, shopifyId));
    }
    
    const [mapping] = await db.select().from(entityMappings).where(and(...conditions));
    return mapping || undefined;
  }

  async createEntityMapping(mapping: InsertEntityMapping): Promise<EntityMapping> {
    const [created] = await db.insert(entityMappings).values(mapping).returning();
    return created;
  }

  async updateEntityMapping(id: string, updates: Partial<EntityMapping>): Promise<EntityMapping> {
    const [updated] = await db.update(entityMappings)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(entityMappings.id, id))
      .returning();
    return updated;
  }

  async getEntityMappings(entityType?: string): Promise<EntityMapping[]> {
    if (entityType) {
      return await db.select().from(entityMappings)
        .where(eq(entityMappings.entityType, entityType as any))
        .orderBy(desc(entityMappings.createdAt));
    }
    return await db.select().from(entityMappings).orderBy(desc(entityMappings.createdAt));
  }

  async getEntityMappingByOdooId(entityType: string, odooId: string): Promise<EntityMapping | undefined> {
    const [mapping] = await db.select().from(entityMappings)
      .where(and(
        eq(entityMappings.entityType, entityType as any),
        eq(entityMappings.odooId, odooId)
      ));
    return mapping || undefined;
  }

  async getEntityMappingByShopifyId(entityType: string, shopifyId: string): Promise<EntityMapping | undefined> {
    const [mapping] = await db.select().from(entityMappings)
      .where(and(
        eq(entityMappings.entityType, entityType as any),
        eq(entityMappings.shopifyId, shopifyId)
      ));
    return mapping || undefined;
  }

  async orphanEntityMapping(id: string): Promise<EntityMapping> {
    const [updated] = await db.update(entityMappings)
      .set({ 
        mappingStatus: 'orphaned',
        updatedAt: new Date()
      })
      .where(eq(entityMappings.id, id))
      .returning();
    return updated;
  }

  // Webhook delivery methods
  async createWebhookDelivery(delivery: InsertWebhookDelivery): Promise<WebhookDelivery> {
    const [created] = await db.insert(webhookDeliveries).values(delivery).returning();
    return created;
  }

  async getWebhookDelivery(source: string, webhookId: string): Promise<WebhookDelivery | undefined> {
    const [delivery] = await db.select().from(webhookDeliveries)
      .where(and(
        eq(webhookDeliveries.source, source),
        eq(webhookDeliveries.webhookId, webhookId)
      ));
    return delivery || undefined;
  }

  async updateWebhookDelivery(id: string, updates: Partial<WebhookDelivery>): Promise<WebhookDelivery> {
    const [updated] = await db.update(webhookDeliveries)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(webhookDeliveries.id, id))
      .returning();
    return updated;
  }

  async getWebhookDeliveries(limit: number = 50, status?: string): Promise<WebhookDelivery[]> {
    if (status) {
      return await db.select().from(webhookDeliveries)
        .where(eq(webhookDeliveries.status, status as any))
        .orderBy(desc(webhookDeliveries.createdAt))
        .limit(limit);
    }
    
    return await db.select().from(webhookDeliveries)
      .orderBy(desc(webhookDeliveries.createdAt))
      .limit(limit);
  }

  async getWebhooksForRetry(limit: number = 10): Promise<WebhookDelivery[]> {
    const now = new Date();
    
    return await db.select().from(webhookDeliveries)
      .where(and(
        eq(webhookDeliveries.status, 'retry_scheduled'),
        lte(webhookDeliveries.nextRetryAt, now)
      ))
      .orderBy(webhookDeliveries.nextRetryAt)
      .limit(limit);
  }

  async updateWebhookAttempt(id: string, attemptCount: number, lastError?: string, nextRetryAt?: Date): Promise<WebhookDelivery> {
    const updates: any = {
      attemptCount,
      lastAttemptAt: new Date(),
      updatedAt: new Date()
    };
    
    if (lastError !== undefined) {
      updates.lastError = lastError;
    }
    
    if (nextRetryAt !== undefined) {
      updates.nextRetryAt = nextRetryAt;
    }
    
    const [updated] = await db.update(webhookDeliveries)
      .set(updates)
      .where(eq(webhookDeliveries.id, id))
      .returning();
    return updated;
  }

  // Payment methods
  async createPayment(payment: InsertPayment): Promise<Payment> {
    const [created] = await db.insert(payments).values(payment).returning();
    return created;
  }

  async getPayment(id: string): Promise<Payment | undefined> {
    const [payment] = await db.select().from(payments).where(eq(payments.id, id));
    return payment || undefined;
  }

  async getPayments(limit: number = 100, offset: number = 0): Promise<Payment[]> {
    return await db.select().from(payments)
      .orderBy(desc(payments.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async getPaymentByShopifyId(shopifyTransactionId: string): Promise<Payment | undefined> {
    const [payment] = await db.select().from(payments)
      .where(eq(payments.shopifyTransactionId, shopifyTransactionId));
    return payment || undefined;
  }

  async updatePayment(id: string, updates: Partial<Payment>): Promise<Payment> {
    const [updated] = await db.update(payments)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(payments.id, id))
      .returning();
    return updated;
  }

  async deletePayment(id: string): Promise<void> {
    await db.delete(payments).where(eq(payments.id, id));
  }

  async getPaymentsByOrder(orderId: string): Promise<Payment[]> {
    return await db.select().from(payments)
      .where(eq(payments.orderId, orderId))
      .orderBy(desc(payments.createdAt));
  }

  // Fulfillment methods
  async createFulfillment(fulfillment: InsertFulfillment): Promise<Fulfillment> {
    const [created] = await db.insert(fulfillments).values(fulfillment).returning();
    return created;
  }

  async getFulfillment(id: string): Promise<Fulfillment | undefined> {
    const [fulfillment] = await db.select().from(fulfillments).where(eq(fulfillments.id, id));
    return fulfillment || undefined;
  }

  async getFulfillments(limit: number = 100, offset: number = 0): Promise<Fulfillment[]> {
    return await db.select().from(fulfillments)
      .orderBy(desc(fulfillments.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async getFulfillmentByShopifyId(shopifyFulfillmentId: string): Promise<Fulfillment | undefined> {
    const [fulfillment] = await db.select().from(fulfillments)
      .where(eq(fulfillments.shopifyFulfillmentId, shopifyFulfillmentId));
    return fulfillment || undefined;
  }

  async updateFulfillment(id: string, updates: Partial<Fulfillment>): Promise<Fulfillment> {
    const [updated] = await db.update(fulfillments)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(fulfillments.id, id))
      .returning();
    return updated;
  }

  async deleteFulfillment(id: string): Promise<void> {
    await db.delete(fulfillments).where(eq(fulfillments.id, id));
  }

  async getFulfillmentsByOrder(orderId: string): Promise<Fulfillment[]> {
    return await db.select().from(fulfillments)
      .where(eq(fulfillments.orderId, orderId))
      .orderBy(desc(fulfillments.createdAt));
  }

  // Refund methods
  async createRefund(refund: InsertRefund): Promise<Refund> {
    const [created] = await db.insert(refunds).values(refund).returning();
    return created;
  }

  async getRefund(id: string): Promise<Refund | undefined> {
    const [refund] = await db.select().from(refunds).where(eq(refunds.id, id));
    return refund || undefined;
  }

  async getRefunds(limit: number = 100, offset: number = 0): Promise<Refund[]> {
    return await db.select().from(refunds)
      .orderBy(desc(refunds.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async getRefundByShopifyId(shopifyRefundId: string): Promise<Refund | undefined> {
    const [refund] = await db.select().from(refunds)
      .where(eq(refunds.shopifyRefundId, shopifyRefundId));
    return refund || undefined;
  }

  async updateRefund(id: string, updates: Partial<Refund>): Promise<Refund> {
    const [updated] = await db.update(refunds)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(refunds.id, id))
      .returning();
    return updated;
  }

  async deleteRefund(id: string): Promise<void> {
    await db.delete(refunds).where(eq(refunds.id, id));
  }

  async getRefundsByOrder(orderId: string): Promise<Refund[]> {
    return await db.select().from(refunds)
      .where(eq(refunds.orderId, orderId))
      .orderBy(desc(refunds.createdAt));
  }

  // System stats methods
  async getSystemStats(): Promise<SystemStats | undefined> {
    const [stats] = await db.select().from(systemStats)
      .orderBy(desc(systemStats.date))
      .limit(1);
    return stats || undefined;
  }

  async updateSystemStats(stats: Partial<SystemStats>): Promise<SystemStats> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const existing = await db.select().from(systemStats)
      .where(gte(systemStats.date, today));
    
    if (existing.length > 0) {
      const [updated] = await db.update(systemStats)
        .set(stats)
        .where(eq(systemStats.id, existing[0].id))
        .returning();
      return updated;
    } else {
      const [created] = await db.insert(systemStats)
        .values({ ...stats, date: new Date() })
        .returning();
      return created;
    }
  }
}

export const storage = new DatabaseStorage();
