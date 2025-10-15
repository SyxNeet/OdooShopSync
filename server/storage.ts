import { 
  users, syncConfigurations, syncOperations, syncLogs, connectionStatus, entityMappings, 
  webhookDeliveries, payments, fulfillments, refunds, systemStats,
  products, productVariants, productAttributes, productImages, productCategories, productCategoryAssignments,
  customerAddresses, customerMetafields,
  type User, type InsertUser, type SyncConfiguration, type InsertSyncConfiguration,
  type SyncOperation, type InsertSyncOperation, type SyncLog, type InsertSyncLog,
  type ConnectionStatus, type InsertConnectionStatus, type EntityMapping, type InsertEntityMapping,
  type WebhookDelivery, type InsertWebhookDelivery, type Payment, type InsertPayment,
  type Fulfillment, type InsertFulfillment, type Refund, type InsertRefund, 
  type SystemStats, type InsertSystemStats, type Product, type InsertProduct,
  type ProductVariant, type InsertProductVariant, type ProductAttribute, type InsertProductAttribute,
  type ProductImage, type InsertProductImage, type ProductCategory, type InsertProductCategory,
  type ProductCategoryAssignment, type InsertProductCategoryAssignment,
  type CustomerAddress, type InsertCustomerAddress, type CustomerMetafield, type InsertCustomerMetafield
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, gte, lte, isNull } from "drizzle-orm";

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
  deleteEntityMapping(id: string): Promise<void>;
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

  // Product methods
  createProduct(product: InsertProduct): Promise<Product>;
  getProduct(id: string): Promise<Product | undefined>;
  getProducts(limit?: number, offset?: number): Promise<Product[]>;
  getProductByShopifyId(shopifyId: string): Promise<Product | undefined>;
  getProductByOdooId(odooId: string): Promise<Product | undefined>;
  updateProduct(id: string, updates: Partial<Product>): Promise<Product>;
  deleteProduct(id: string): Promise<void>;

  // Product variant methods
  createProductVariant(variant: InsertProductVariant): Promise<ProductVariant>;
  getProductVariant(id: string): Promise<ProductVariant | undefined>;
  getProductVariants(productId?: string, limit?: number, offset?: number): Promise<ProductVariant[]>;
  getProductVariantByShopifyId(shopifyVariantId: string): Promise<ProductVariant | undefined>;
  getProductVariantByOdooId(odooVariantId: string): Promise<ProductVariant | undefined>;
  getProductVariantBySku(sku: string): Promise<ProductVariant | undefined>;
  updateProductVariant(id: string, updates: Partial<ProductVariant>): Promise<ProductVariant>;
  deleteProductVariant(id: string): Promise<void>;

  // Product attribute methods
  createProductAttribute(attribute: InsertProductAttribute): Promise<ProductAttribute>;
  getProductAttribute(id: string): Promise<ProductAttribute | undefined>;
  getProductAttributes(variantId?: string, limit?: number, offset?: number): Promise<ProductAttribute[]>;
  updateProductAttribute(id: string, updates: Partial<ProductAttribute>): Promise<ProductAttribute>;
  deleteProductAttribute(id: string): Promise<void>;

  // Product image methods
  createProductImage(image: InsertProductImage): Promise<ProductImage>;
  getProductImage(id: string): Promise<ProductImage | undefined>;
  getProductImages(productId?: string, limit?: number, offset?: number): Promise<ProductImage[]>;
  getProductImageByShopifyId(shopifyImageId: string): Promise<ProductImage | undefined>;
  updateProductImage(id: string, updates: Partial<ProductImage>): Promise<ProductImage>;
  deleteProductImage(id: string): Promise<void>;

  // Product category methods
  createProductCategory(category: InsertProductCategory): Promise<ProductCategory>;
  getProductCategory(id: string): Promise<ProductCategory | undefined>;
  getProductCategories(parentId?: string | null, limit?: number, offset?: number): Promise<ProductCategory[]>;
  getProductCategoryByShopifyId(shopifyCollectionId: string): Promise<ProductCategory | undefined>;
  getProductCategoryByOdooId(odooCategId: string): Promise<ProductCategory | undefined>;
  updateProductCategory(id: string, updates: Partial<ProductCategory>): Promise<ProductCategory>;
  deleteProductCategory(id: string): Promise<void>;

  // Product category assignment methods
  createProductCategoryAssignment(assignment: InsertProductCategoryAssignment): Promise<ProductCategoryAssignment>;
  getProductCategoryAssignment(id: string): Promise<ProductCategoryAssignment | undefined>;
  getProductCategoryAssignments(productId?: string, categoryId?: string): Promise<ProductCategoryAssignment[]>;
  deleteProductCategoryAssignment(id: string): Promise<void>;
  getCategoriesForProduct(productId: string): Promise<ProductCategory[]>;
  getProductsByCategory(categoryId: string): Promise<Product[]>;

  // Customer address methods - SRS: Customer address synchronization
  createCustomerAddress(address: InsertCustomerAddress): Promise<CustomerAddress>;
  getCustomerAddress(id: string): Promise<CustomerAddress | undefined>;
  getCustomerAddresses(customerId: string, limit?: number, offset?: number): Promise<CustomerAddress[]>;
  getCustomerAddressByShopifyId(shopifyAddressId: string): Promise<CustomerAddress | undefined>;
  updateCustomerAddress(id: string, updates: Partial<CustomerAddress>): Promise<CustomerAddress>;
  deleteCustomerAddress(id: string): Promise<void>;

  // Customer metafield methods - SRS: Customer metafield synchronization including odoo.external_id
  createCustomerMetafield(metafield: InsertCustomerMetafield): Promise<CustomerMetafield>;
  getCustomerMetafield(id: string): Promise<CustomerMetafield | undefined>;
  getCustomerMetafields(customerId: string, limit?: number, offset?: number): Promise<CustomerMetafield[]>;
  getCustomerMetafieldByShopifyId(shopifyMetafieldId: string): Promise<CustomerMetafield | undefined>;
  getCustomerMetafieldByKey(customerId: string, namespace: string, key: string): Promise<CustomerMetafield | undefined>;
  updateCustomerMetafield(id: string, updates: Partial<CustomerMetafield>): Promise<CustomerMetafield>;
  deleteCustomerMetafield(id: string): Promise<void>;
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

  async deleteEntityMapping(id: string): Promise<void> {
    await db.delete(entityMappings).where(eq(entityMappings.id, id));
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

  // Product methods
  async createProduct(product: InsertProduct): Promise<Product> {
    const [created] = await db.insert(products).values(product).returning();
    return created;
  }

  async getProduct(id: string): Promise<Product | undefined> {
    const [product] = await db.select().from(products).where(eq(products.id, id));
    return product || undefined;
  }

  async getProducts(limit: number = 100, offset: number = 0): Promise<Product[]> {
    return await db.select().from(products)
      .orderBy(desc(products.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async getProductByShopifyId(shopifyId: string): Promise<Product | undefined> {
    const [product] = await db.select().from(products)
      .where(eq(products.shopifyId, shopifyId));
    return product || undefined;
  }

  async getProductByOdooId(odooId: string): Promise<Product | undefined> {
    const [product] = await db.select().from(products)
      .where(eq(products.odooId, odooId));
    return product || undefined;
  }

  async updateProduct(id: string, updates: Partial<Product>): Promise<Product> {
    const [updated] = await db.update(products)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(products.id, id))
      .returning();
    return updated;
  }

  async deleteProduct(id: string): Promise<void> {
    await db.delete(products).where(eq(products.id, id));
  }

  // Product variant methods
  async createProductVariant(variant: InsertProductVariant): Promise<ProductVariant> {
    const [created] = await db.insert(productVariants).values(variant).returning();
    return created;
  }

  async getProductVariant(id: string): Promise<ProductVariant | undefined> {
    const [variant] = await db.select().from(productVariants).where(eq(productVariants.id, id));
    return variant || undefined;
  }

  async getProductVariants(productId?: string, limit: number = 100, offset: number = 0): Promise<ProductVariant[]> {
    const query = db.select().from(productVariants);
    if (productId) {
      query.where(eq(productVariants.productId, productId));
    }
    return await query
      .orderBy(desc(productVariants.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async getProductVariantByShopifyId(shopifyVariantId: string): Promise<ProductVariant | undefined> {
    const [variant] = await db.select().from(productVariants)
      .where(eq(productVariants.shopifyVariantId, shopifyVariantId));
    return variant || undefined;
  }

  async getProductVariantByOdooId(odooVariantId: string): Promise<ProductVariant | undefined> {
    const [variant] = await db.select().from(productVariants)
      .where(eq(productVariants.odooVariantId, odooVariantId));
    return variant || undefined;
  }

  async getProductVariantBySku(sku: string): Promise<ProductVariant | undefined> {
    const [variant] = await db.select().from(productVariants)
      .where(eq(productVariants.sku, sku));
    return variant || undefined;
  }

  async updateProductVariant(id: string, updates: Partial<ProductVariant>): Promise<ProductVariant> {
    const [updated] = await db.update(productVariants)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(productVariants.id, id))
      .returning();
    return updated;
  }

  async deleteProductVariant(id: string): Promise<void> {
    await db.delete(productVariants).where(eq(productVariants.id, id));
  }

  // Product attribute methods
  async createProductAttribute(attribute: InsertProductAttribute): Promise<ProductAttribute> {
    const [created] = await db.insert(productAttributes).values(attribute).returning();
    return created;
  }

  async getProductAttribute(id: string): Promise<ProductAttribute | undefined> {
    const [attribute] = await db.select().from(productAttributes).where(eq(productAttributes.id, id));
    return attribute || undefined;
  }

  async getProductAttributes(variantId?: string, limit: number = 100, offset: number = 0): Promise<ProductAttribute[]> {
    const query = db.select().from(productAttributes);
    if (variantId) {
      query.where(eq(productAttributes.variantId, variantId));
    }
    return await query
      .orderBy(desc(productAttributes.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async updateProductAttribute(id: string, updates: Partial<ProductAttribute>): Promise<ProductAttribute> {
    const [updated] = await db.update(productAttributes)
      .set({ ...updates })
      .where(eq(productAttributes.id, id))
      .returning();
    return updated;
  }

  async deleteProductAttribute(id: string): Promise<void> {
    await db.delete(productAttributes).where(eq(productAttributes.id, id));
  }

  // Product image methods
  async createProductImage(image: InsertProductImage): Promise<ProductImage> {
    const [created] = await db.insert(productImages).values(image).returning();
    return created;
  }

  async getProductImage(id: string): Promise<ProductImage | undefined> {
    const [image] = await db.select().from(productImages).where(eq(productImages.id, id));
    return image || undefined;
  }

  async getProductImages(productId?: string, limit: number = 100, offset: number = 0): Promise<ProductImage[]> {
    const query = db.select().from(productImages);
    if (productId) {
      query.where(eq(productImages.productId, productId));
    }
    return await query
      .orderBy(desc(productImages.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async getProductImageByShopifyId(shopifyImageId: string): Promise<ProductImage | undefined> {
    const [image] = await db.select().from(productImages)
      .where(eq(productImages.shopifyImageId, shopifyImageId));
    return image || undefined;
  }

  async updateProductImage(id: string, updates: Partial<ProductImage>): Promise<ProductImage> {
    const [updated] = await db.update(productImages)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(productImages.id, id))
      .returning();
    return updated;
  }

  async deleteProductImage(id: string): Promise<void> {
    await db.delete(productImages).where(eq(productImages.id, id));
  }

  // Product category methods
  async createProductCategory(category: InsertProductCategory): Promise<ProductCategory> {
    const [created] = await db.insert(productCategories).values(category).returning();
    return created;
  }

  async getProductCategory(id: string): Promise<ProductCategory | undefined> {
    const [category] = await db.select().from(productCategories).where(eq(productCategories.id, id));
    return category || undefined;
  }

  async getProductCategories(parentId?: string | null, limit: number = 100, offset: number = 0): Promise<ProductCategory[]> {
    const query = db.select().from(productCategories);
    if (parentId !== undefined) {
      if (parentId === null) {
        // Get root categories
        query.where(isNull(productCategories.parentId));
      } else {
        // Get categories with specific parent
        query.where(eq(productCategories.parentId, parentId));
      }
    }
    return await query
      .orderBy(desc(productCategories.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async getProductCategoryByShopifyId(shopifyCollectionId: string): Promise<ProductCategory | undefined> {
    const [category] = await db.select().from(productCategories)
      .where(eq(productCategories.shopifyCollectionId, shopifyCollectionId));
    return category || undefined;
  }

  async getProductCategoryByOdooId(odooCategId: string): Promise<ProductCategory | undefined> {
    const [category] = await db.select().from(productCategories)
      .where(eq(productCategories.odooCategId, odooCategId));
    return category || undefined;
  }

  async updateProductCategory(id: string, updates: Partial<ProductCategory>): Promise<ProductCategory> {
    const [updated] = await db.update(productCategories)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(productCategories.id, id))
      .returning();
    return updated;
  }

  async deleteProductCategory(id: string): Promise<void> {
    await db.delete(productCategories).where(eq(productCategories.id, id));
  }

  // Product category assignment methods
  async createProductCategoryAssignment(assignment: InsertProductCategoryAssignment): Promise<ProductCategoryAssignment> {
    const [created] = await db.insert(productCategoryAssignments).values(assignment).returning();
    return created;
  }

  async getProductCategoryAssignment(id: string): Promise<ProductCategoryAssignment | undefined> {
    const [assignment] = await db.select().from(productCategoryAssignments).where(eq(productCategoryAssignments.id, id));
    return assignment || undefined;
  }

  async getProductCategoryAssignments(productId?: string, categoryId?: string): Promise<ProductCategoryAssignment[]> {
    const query = db.select().from(productCategoryAssignments);
    const conditions = [];
    if (productId) {
      conditions.push(eq(productCategoryAssignments.productId, productId));
    }
    if (categoryId) {
      conditions.push(eq(productCategoryAssignments.categoryId, categoryId));
    }
    if (conditions.length > 0) {
      query.where(and(...conditions));
    }
    return await query.orderBy(desc(productCategoryAssignments.createdAt));
  }

  async deleteProductCategoryAssignment(id: string): Promise<void> {
    await db.delete(productCategoryAssignments).where(eq(productCategoryAssignments.id, id));
  }

  async getCategoriesForProduct(productId: string): Promise<ProductCategory[]> {
    return await db.select({
      id: productCategories.id,
      shopifyCollectionId: productCategories.shopifyCollectionId,
      odooCategId: productCategories.odooCategId,
      name: productCategories.name,
      description: productCategories.description,
      handle: productCategories.handle,
      parentId: productCategories.parentId,
      sortOrder: productCategories.sortOrder,
      isActive: productCategories.isActive,
      createdAt: productCategories.createdAt,
      updatedAt: productCategories.updatedAt,
    })
    .from(productCategories)
    .innerJoin(productCategoryAssignments, eq(productCategories.id, productCategoryAssignments.categoryId))
    .where(eq(productCategoryAssignments.productId, productId));
  }

  async getProductsByCategory(categoryId: string): Promise<Product[]> {
    return await db.select({
      id: products.id,
      shopifyId: products.shopifyId,
      odooId: products.odooId,
      title: products.title,
      description: products.description,
      productType: products.productType,
      vendor: products.vendor,
      tags: products.tags,
      handle: products.handle,
      status: products.status,
      createdAt: products.createdAt,
      updatedAt: products.updatedAt,
    })
    .from(products)
    .innerJoin(productCategoryAssignments, eq(products.id, productCategoryAssignments.productId))
    .where(eq(productCategoryAssignments.categoryId, categoryId));
  }

  // Customer address methods - SRS: Customer address synchronization
  async createCustomerAddress(address: InsertCustomerAddress): Promise<CustomerAddress> {
    const [created] = await db.insert(customerAddresses).values(address).returning();
    return created;
  }

  async getCustomerAddress(id: string): Promise<CustomerAddress | undefined> {
    const [address] = await db.select().from(customerAddresses).where(eq(customerAddresses.id, id));
    return address || undefined;
  }

  async getCustomerAddresses(customerId: string, limit: number = 50, offset: number = 0): Promise<CustomerAddress[]> {
    return await db.select().from(customerAddresses)
      .where(eq(customerAddresses.shopifyCustomerId, customerId))
      .limit(limit)
      .offset(offset)
      .orderBy(desc(customerAddresses.createdAt));
  }

  async getCustomerAddressByShopifyId(shopifyAddressId: string): Promise<CustomerAddress | undefined> {
    const [address] = await db.select().from(customerAddresses)
      .where(eq(customerAddresses.shopifyAddressId, shopifyAddressId));
    return address || undefined;
  }

  async updateCustomerAddress(id: string, updates: Partial<CustomerAddress>): Promise<CustomerAddress> {
    const [updated] = await db.update(customerAddresses)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(customerAddresses.id, id))
      .returning();
    return updated;
  }

  async deleteCustomerAddress(id: string): Promise<void> {
    await db.delete(customerAddresses).where(eq(customerAddresses.id, id));
  }

  // Customer metafield methods - SRS: Customer metafield synchronization including odoo.external_id
  async createCustomerMetafield(metafield: InsertCustomerMetafield): Promise<CustomerMetafield> {
    const [created] = await db.insert(customerMetafields).values(metafield).returning();
    return created;
  }

  async getCustomerMetafield(id: string): Promise<CustomerMetafield | undefined> {
    const [metafield] = await db.select().from(customerMetafields).where(eq(customerMetafields.id, id));
    return metafield || undefined;
  }

  async getCustomerMetafields(customerId: string, limit: number = 50, offset: number = 0): Promise<CustomerMetafield[]> {
    return await db.select().from(customerMetafields)
      .where(eq(customerMetafields.shopifyCustomerId, customerId))
      .limit(limit)
      .offset(offset)
      .orderBy(desc(customerMetafields.createdAt));
  }

  async getCustomerMetafieldByShopifyId(shopifyMetafieldId: string): Promise<CustomerMetafield | undefined> {
    const [metafield] = await db.select().from(customerMetafields)
      .where(eq(customerMetafields.shopifyMetafieldId, shopifyMetafieldId));
    return metafield || undefined;
  }

  async getCustomerMetafieldByKey(customerId: string, namespace: string, key: string): Promise<CustomerMetafield | undefined> {
    const [metafield] = await db.select().from(customerMetafields)
      .where(and(
        eq(customerMetafields.shopifyCustomerId, customerId),
        eq(customerMetafields.namespace, namespace),
        eq(customerMetafields.key, key)
      ));
    return metafield || undefined;
  }

  async updateCustomerMetafield(id: string, updates: Partial<CustomerMetafield>): Promise<CustomerMetafield> {
    const [updated] = await db.update(customerMetafields)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(customerMetafields.id, id))
      .returning();
    return updated;
  }

  async deleteCustomerMetafield(id: string): Promise<void> {
    await db.delete(customerMetafields).where(eq(customerMetafields.id, id));
  }
}

export const storage = new DatabaseStorage();
