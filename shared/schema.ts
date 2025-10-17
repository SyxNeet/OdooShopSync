import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, boolean, json, pgEnum, unique } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Enums
export const syncDirectionEnum = pgEnum('sync_direction', ['odoo_to_shopify', 'shopify_to_odoo', 'bidirectional']);
export const syncStatusEnum = pgEnum('sync_status', ['pending', 'in_progress', 'success', 'failed', 'cancelled']);
export const entityTypeEnum = pgEnum('entity_type', ['orders', 'products', 'product_variants', 'product_attributes', 'product_images', 'product_categories', 'stock', 'customers', 'prices', 'payments', 'fulfillments', 'refunds']);
export const webhookStatusEnum = pgEnum('webhook_status', ['received', 'processing', 'success', 'failed', 'retry_scheduled']);
export const fulfillmentStatusEnum = pgEnum('fulfillment_status', ['pending', 'partial', 'fulfilled', 'cancelled']);
export const paymentStatusEnum = pgEnum('payment_status', ['pending', 'authorized', 'paid', 'partially_paid', 'refunded', 'voided']);
export const refundStatusEnum = pgEnum('refund_status', ['pending', 'success', 'failure', 'error']);

// Users table
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

// Sync configurations table
export const syncConfigurations = pgTable("sync_configurations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  entityType: entityTypeEnum("entity_type").notNull(),
  direction: syncDirectionEnum("direction").notNull(),
  isEnabled: boolean("is_enabled").notNull().default(true),
  scheduleInterval: integer("schedule_interval"), // in minutes
  isAutomatic: boolean("is_automatic").notNull().default(false),
  lastSyncAt: timestamp("last_sync_at"),
  nextSyncAt: timestamp("next_sync_at"),
  settings: json("settings"), // entity-specific settings
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Sync operations table
export const syncOperations = pgTable("sync_operations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  entityType: entityTypeEnum("entity_type").notNull(),
  direction: syncDirectionEnum("direction").notNull(),
  status: syncStatusEnum("status").notNull().default('pending'),
  recordCount: integer("record_count").default(0),
  successCount: integer("success_count").default(0),
  errorCount: integer("error_count").default(0),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  duration: integer("duration"), // in seconds
  errorMessage: text("error_message"),
  errorDetails: json("error_details"),
  triggeredBy: text("triggered_by").notNull(), // 'manual', 'scheduled', 'webhook'
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Sync logs table for detailed tracking
export const syncLogs = pgTable("sync_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  operationId: varchar("operation_id").notNull().references(() => syncOperations.id, { onDelete: 'cascade' }),
  entityType: entityTypeEnum("entity_type").notNull(),
  entityId: text("entity_id"), // external ID from Odoo or Shopify
  action: text("action").notNull(), // 'create', 'update', 'delete'
  status: syncStatusEnum("status").notNull(),
  errorMessage: text("error_message"),
  sourceData: json("source_data"),
  targetData: json("target_data"),
  crossReference: json("cross_reference"), // mapping between Odoo and Shopify IDs
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Connection status table
export const connectionStatus = pgTable("connection_status", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  service: text("service").notNull(), // 'odoo', 'shopify'
  isConnected: boolean("is_connected").notNull().default(false),
  lastCheckedAt: timestamp("last_checked_at"),
  errorMessage: text("error_message"),
  configuration: json("configuration"), // service-specific config
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Entity mapping table for ID mapping between Odoo and Shopify
export const entityMappings = pgTable("entity_mappings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  entityType: entityTypeEnum("entity_type").notNull(),
  odooId: text("odoo_id").notNull(),
  shopifyId: text("shopify_id").notNull(),
  mappingStatus: text("mapping_status").notNull().default('active'), // 'active', 'orphaned', 'conflicted'
  lastSyncedAt: timestamp("last_synced_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => {
  return {
    uniqueOdooMapping: unique().on(table.entityType, table.odooId),
    uniqueShopifyMapping: unique().on(table.entityType, table.shopifyId),
  };
});

// Webhook deliveries table for webhook tracking and retry management
export const webhookDeliveries = pgTable("webhook_deliveries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  webhookId: text("webhook_id").notNull(), // Unique identifier from the webhook source
  source: text("source").notNull(), // 'shopify', 'odoo', etc.
  entityType: entityTypeEnum("entity_type").notNull(),
  entityId: text("entity_id").notNull(), // ID of the entity being updated
  eventType: text("event_type").notNull(), // 'created', 'updated', 'deleted'
  status: webhookStatusEnum("status").notNull().default('received'),
  payload: json("payload").notNull(), // Original webhook payload
  headers: json("headers"), // Original webhook headers
  attemptCount: integer("attempt_count").notNull().default(0),
  lastAttemptAt: timestamp("last_attempt_at"),
  nextRetryAt: timestamp("next_retry_at"),
  lastError: text("last_error"),
  operationId: varchar("operation_id").references(() => syncOperations.id, { onDelete: 'set null' }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => {
  return {
    uniqueWebhook: unique().on(table.source, table.webhookId),
  };
});

// Payments table - SRS: Shopify payment transactions → Odoo account.payment
export const payments = pgTable("payments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orderId: varchar("order_id"), // Associated order ID
  shopifyTransactionId: text("shopify_transaction_id").notNull(), // SRS: x_shopify_tx_id
  odooPaymentId: text("odoo_payment_id"), // Linked Odoo account.payment ID
  paymentMethod: text("payment_method"), // credit_card, paypal, etc.
  status: paymentStatusEnum("status").notNull(),
  amount: text("amount").notNull(), // Using text to preserve exact decimal values
  currency: text("currency").notNull(),
  gateway: text("gateway"), // Shopify payment gateway
  kind: text("kind"), // authorization, capture, sale, refund, void
  test: boolean("test").default(false),
  processedAt: timestamp("processed_at"),
  parentId: text("parent_id"), // For related transactions
  errorCode: text("error_code"),
  message: text("message"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => {
  return {
    uniqueShopifyTx: unique().on(table.shopifyTransactionId),
  };
});

// Fulfillments table - SRS: Shopify fulfillments → Odoo stock.picking
export const fulfillments = pgTable("fulfillments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orderId: varchar("order_id"), // Associated order ID
  shopifyFulfillmentId: text("shopify_fulfillment_id").notNull(), // SRS: x_shopify_fulfillment_id
  odooPickingId: text("odoo_picking_id"), // Linked Odoo stock.picking ID
  status: fulfillmentStatusEnum("status").notNull(),
  trackingCompany: text("tracking_company"),
  trackingNumber: text("tracking_number"),
  trackingUrls: json("tracking_urls"), // Array of tracking URLs
  notifyCustomer: boolean("notify_customer").default(false),
  lineItems: json("line_items"), // Array of line items fulfilled
  shipmentStatus: text("shipment_status"), // delivered, in_transit, etc.
  locationId: text("location_id"), // Shopify location/warehouse
  service: text("service"), // shipping service
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => {
  return {
    uniqueShopifyFulfillment: unique().on(table.shopifyFulfillmentId),
  };
});

// Refunds table - SRS: Shopify refunds → Odoo account.move (credit note)
export const refunds = pgTable("refunds", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orderId: varchar("order_id"), // Associated order ID
  shopifyRefundId: text("shopify_refund_id").notNull(), // SRS: x_shopify_refund_id
  odooMoveId: text("odoo_move_id"), // Linked Odoo account.move (credit note) ID
  status: refundStatusEnum("status").notNull(),
  amount: text("amount").notNull(), // Total refund amount
  currency: text("currency").notNull(),
  reason: text("reason"), // defective, duplicate, fraud, other
  note: text("note"), // Internal note
  restock: boolean("restock").default(false), // Whether to restock items
  refundLineItems: json("refund_line_items"), // Items being refunded
  transactions: json("transactions"), // Associated refund transactions
  processedAt: timestamp("processed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => {
  return {
    uniqueShopifyRefund: unique().on(table.shopifyRefundId),
  };
});

// Products table - SRS: Core product data synchronization
export const products = pgTable("products", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  shopifyId: text("shopify_id").unique(), // SRS: x_shopify_product_id
  odooId: text("odoo_id").unique(), // Odoo product.product ID
  title: text("title").notNull(),
  description: text("description"),
  productType: text("product_type"), // Category/type
  vendor: text("vendor"), // Brand/manufacturer
  tags: text("tags"), // Comma-separated tags
  handle: text("handle"), // URL handle
  status: text("status").default('active'), // active, archived, draft
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Product variants table - SRS: Variant-specific data (SKU, price, inventory)
export const productVariants = pgTable("product_variants", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  productId: varchar("product_id").notNull().references(() => products.id, { onDelete: 'cascade' }),
  shopifyVariantId: text("shopify_variant_id").unique(), // SRS: x_shopify_variant_id
  odooVariantId: text("odoo_variant_id").unique(), // Odoo product.product ID for variant
  title: text("title").notNull(),
  sku: text("sku").unique(), // Stock keeping unit
  barcode: text("barcode"),
  price: text("price").notNull(), // Using text to preserve exact decimal values
  compareAtPrice: text("compare_at_price"), // Original/MSRP price
  weight: text("weight"), // Weight in grams
  weightUnit: text("weight_unit").default('kg'),
  inventoryQuantity: integer("inventory_quantity").default(0),
  inventoryPolicy: text("inventory_policy").default('deny'), // deny, continue
  fulfillmentService: text("fulfillment_service").default('manual'),
  inventoryManagement: text("inventory_management"), // shopify, null
  position: integer("position").default(1),
  requiresShipping: boolean("requires_shipping").default(true),
  taxable: boolean("taxable").default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Product attributes table - SRS: Variant attributes (color, size, material, etc.)
export const productAttributes = pgTable("product_attributes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  variantId: varchar("variant_id").notNull().references(() => productVariants.id, { onDelete: 'cascade' }),
  name: text("name").notNull(), // option1, option2, option3 (Shopify) or attribute name
  value: text("value").notNull(), // Red, Large, Cotton, etc.
  position: integer("position").default(1), // For ordering
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Product images table - SRS: Product image synchronization
export const productImages = pgTable("product_images", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  productId: varchar("product_id").notNull().references(() => products.id, { onDelete: 'cascade' }),
  shopifyImageId: text("shopify_image_id").unique(), // Shopify image ID
  odooImageId: text("odoo_image_id"), // Odoo product template ID (not unique since multiple images per product)
  src: text("src").notNull(), // Image URL
  altText: text("alt_text"), // Alt text for accessibility
  position: integer("position").default(1), // Display order
  width: integer("width"),
  height: integer("height"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Product categories table - SRS: Category hierarchy synchronization
export const productCategories = pgTable("product_categories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  shopifyCollectionId: text("shopify_collection_id").unique(), // Shopify collection ID
  odooCategId: text("odoo_categ_id").unique(), // Odoo product.category ID
  name: text("name").notNull(),
  description: text("description"),
  handle: text("handle"), // URL handle
  parentId: varchar("parent_id"), // Will be set up as foreign key in relations
  sortOrder: integer("sort_order").default(0),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Product category assignments table - Many-to-many relationship
export const productCategoryAssignments = pgTable("product_category_assignments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  productId: varchar("product_id").notNull().references(() => products.id, { onDelete: 'cascade' }),
  categoryId: varchar("category_id").notNull().references(() => productCategories.id, { onDelete: 'cascade' }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => {
  return {
    uniqueProductCategory: unique().on(table.productId, table.categoryId),
  };
});

// Customer addresses table - SRS: Customer address synchronization
export const customerAddresses = pgTable("customer_addresses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  shopifyCustomerId: text("shopify_customer_id").notNull(), // SRS: Associated Shopify customer ID
  odooPartnerId: text("odoo_partner_id"), // Linked Odoo res.partner ID for address
  shopifyAddressId: text("shopify_address_id").unique(), // SRS: Shopify address ID
  firstName: text("first_name"),
  lastName: text("last_name"),
  company: text("company"),
  address1: text("address1").notNull(),
  address2: text("address2"),
  city: text("city").notNull(),
  province: text("province"), // State/Province
  provinceCode: text("province_code"), // State/Province code
  country: text("country").notNull(),
  countryCode: text("country_code").notNull(), // ISO country code
  zip: text("zip").notNull(),
  phone: text("phone"),
  name: text("name"), // Full name
  countryName: text("country_name"), // Full country name
  isDefault: boolean("is_default").default(false), // Default address flag
  addressType: text("address_type"), // billing, shipping, both
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Customer metafields table - SRS: Customer metafield synchronization including odoo.external_id
export const customerMetafields = pgTable("customer_metafields", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  shopifyCustomerId: text("shopify_customer_id").notNull(), // SRS: Associated Shopify customer ID
  shopifyMetafieldId: text("shopify_metafield_id").unique(), // SRS: Shopify metafield ID
  namespace: text("namespace").notNull(), // e.g., "odoo", "custom", "global"
  key: text("key").notNull(), // e.g., "external_id", "customer_group"
  value: text("value").notNull(), // Metafield value
  valueType: text("value_type").notNull(), // string, integer, json_string, etc.
  description: text("description"), // Optional description
  ownerResource: text("owner_resource").default('customer'), // Always 'customer' for customer metafields
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => {
  return {
    uniqueCustomerNamespaceKey: unique().on(table.shopifyCustomerId, table.namespace, table.key),
  };
});

// System statistics table
export const systemStats = pgTable("system_stats", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  date: timestamp("date").notNull().defaultNow(),
  ordersSynced: integer("orders_synced").default(0),
  productsSynced: integer("products_synced").default(0),
  customersSynced: integer("customers_synced").default(0),
  stockSynced: integer("stock_synced").default(0),
  pricesSynced: integer("prices_synced").default(0),
  totalErrors: integer("total_errors").default(0),
});

// Relations
export const syncOperationsRelations = relations(syncOperations, ({ many }) => ({
  logs: many(syncLogs),
}));

export const syncLogsRelations = relations(syncLogs, ({ one }) => ({
  operation: one(syncOperations, {
    fields: [syncLogs.operationId],
    references: [syncOperations.id],
  }),
}));

export const productsRelations = relations(products, ({ many }) => ({
  variants: many(productVariants),
  images: many(productImages),
  categoryAssignments: many(productCategoryAssignments),
}));

export const productVariantsRelations = relations(productVariants, ({ one, many }) => ({
  product: one(products, {
    fields: [productVariants.productId],
    references: [products.id],
  }),
  attributes: many(productAttributes),
}));

export const productAttributesRelations = relations(productAttributes, ({ one }) => ({
  variant: one(productVariants, {
    fields: [productAttributes.variantId],
    references: [productVariants.id],
  }),
}));

export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, {
    fields: [productImages.productId],
    references: [products.id],
  }),
}));

export const productCategoriesRelations = relations(productCategories, ({ one, many }) => ({
  parent: one(productCategories, {
    fields: [productCategories.parentId],
    references: [productCategories.id],
  }),
  children: many(productCategories),
  productAssignments: many(productCategoryAssignments),
}));

export const productCategoryAssignmentsRelations = relations(productCategoryAssignments, ({ one }) => ({
  product: one(products, {
    fields: [productCategoryAssignments.productId],
    references: [products.id],
  }),
  category: one(productCategories, {
    fields: [productCategoryAssignments.categoryId],
    references: [productCategories.id],
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
});

export const insertSyncConfigurationSchema = createInsertSchema(syncConfigurations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertSyncOperationSchema = createInsertSchema(syncOperations).omit({
  id: true,
  createdAt: true,
});

export const insertSyncLogSchema = createInsertSchema(syncLogs).omit({
  id: true,
  createdAt: true,
});

export const insertConnectionStatusSchema = createInsertSchema(connectionStatus).omit({
  id: true,
  updatedAt: true,
});

export const insertEntityMappingSchema = createInsertSchema(entityMappings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertWebhookDeliverySchema = createInsertSchema(webhookDeliveries).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertPaymentSchema = createInsertSchema(payments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertFulfillmentSchema = createInsertSchema(fulfillments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertRefundSchema = createInsertSchema(refunds).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertSystemStatsSchema = createInsertSchema(systemStats).omit({
  id: true,
  date: true,
});

export const insertProductSchema = createInsertSchema(products).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertProductVariantSchema = createInsertSchema(productVariants).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertProductAttributeSchema = createInsertSchema(productAttributes).omit({
  id: true,
  createdAt: true,
});

export const insertProductImageSchema = createInsertSchema(productImages).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertProductCategorySchema = createInsertSchema(productCategories).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertProductCategoryAssignmentSchema = createInsertSchema(productCategoryAssignments).omit({
  id: true,
  createdAt: true,
});

export const insertCustomerAddressSchema = createInsertSchema(customerAddresses).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertCustomerMetafieldSchema = createInsertSchema(customerMetafields).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type SyncConfiguration = typeof syncConfigurations.$inferSelect;
export type InsertSyncConfiguration = z.infer<typeof insertSyncConfigurationSchema>;

export type SyncOperation = typeof syncOperations.$inferSelect;
export type InsertSyncOperation = z.infer<typeof insertSyncOperationSchema>;

export type SyncLog = typeof syncLogs.$inferSelect;
export type InsertSyncLog = z.infer<typeof insertSyncLogSchema>;

export type ConnectionStatus = typeof connectionStatus.$inferSelect;
export type InsertConnectionStatus = z.infer<typeof insertConnectionStatusSchema>;

export type EntityMapping = typeof entityMappings.$inferSelect;
export type InsertEntityMapping = z.infer<typeof insertEntityMappingSchema>;

export type WebhookDelivery = typeof webhookDeliveries.$inferSelect;
export type InsertWebhookDelivery = z.infer<typeof insertWebhookDeliverySchema>;

export type Payment = typeof payments.$inferSelect;
export type InsertPayment = z.infer<typeof insertPaymentSchema>;

export type Fulfillment = typeof fulfillments.$inferSelect;
export type InsertFulfillment = z.infer<typeof insertFulfillmentSchema>;

export type Refund = typeof refunds.$inferSelect;
export type InsertRefund = z.infer<typeof insertRefundSchema>;

export type SystemStats = typeof systemStats.$inferSelect;
export type InsertSystemStats = z.infer<typeof insertSystemStatsSchema>;

export type Product = typeof products.$inferSelect;
export type InsertProduct = z.infer<typeof insertProductSchema>;

export type ProductVariant = typeof productVariants.$inferSelect;
export type InsertProductVariant = z.infer<typeof insertProductVariantSchema>;

export type ProductAttribute = typeof productAttributes.$inferSelect;
export type InsertProductAttribute = z.infer<typeof insertProductAttributeSchema>;

export type ProductImage = typeof productImages.$inferSelect;
export type InsertProductImage = z.infer<typeof insertProductImageSchema>;

export type ProductCategory = typeof productCategories.$inferSelect;
export type InsertProductCategory = z.infer<typeof insertProductCategorySchema>;

export type ProductCategoryAssignment = typeof productCategoryAssignments.$inferSelect;
export type InsertProductCategoryAssignment = z.infer<typeof insertProductCategoryAssignmentSchema>;

export type CustomerAddress = typeof customerAddresses.$inferSelect;
export type InsertCustomerAddress = z.infer<typeof insertCustomerAddressSchema>;

export type CustomerMetafield = typeof customerMetafields.$inferSelect;
export type InsertCustomerMetafield = z.infer<typeof insertCustomerMetafieldSchema>;
