import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, boolean, json, pgEnum, unique } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Enums
export const syncDirectionEnum = pgEnum('sync_direction', ['odoo_to_shopify', 'shopify_to_odoo', 'bidirectional']);
export const syncStatusEnum = pgEnum('sync_status', ['pending', 'in_progress', 'success', 'failed', 'cancelled']);
export const entityTypeEnum = pgEnum('entity_type', ['orders', 'products', 'stock', 'customers', 'prices']);
export const webhookStatusEnum = pgEnum('webhook_status', ['received', 'processing', 'success', 'failed', 'retry_scheduled']);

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

export const insertSystemStatsSchema = createInsertSchema(systemStats).omit({
  id: true,
  date: true,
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

export type SystemStats = typeof systemStats.$inferSelect;
export type InsertSystemStats = z.infer<typeof insertSystemStatsSchema>;
