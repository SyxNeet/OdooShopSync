# OdooShopSync - HappyPoints Integration Platform

[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6+-blue.svg)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-13+-blue.svg)](https://www.postgresql.org/)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> 🚀 **Nền tảng tích hợp đồng bộ dữ liệu thời gian thực giữa Odoo ERP và Shopify eCommerce**

## 📋 Mục lục

- [🎯 Tổng quan dự án](#-tổng-quan-dự-án)
- [🏗️ Kiến trúc tổng quan](#️-kiến-trúc-tổng-quan)
- [🎨 Design Patterns](#-design-patterns)
- [🔄 Luồng hoạt động](#-luồng-hoạt-động)
- [📦 Các Module Chính](#-các-module-chính)
- [🚀 Setup và Deployment](#-setup-và-deployment)
- [📡 API Documentation](#-api-documentation)
- [🔧 Key Control Points](#-key-control-points)
- [🛠️ Troubleshooting](#️-troubleshooting)
- [🔒 Security Considerations](#-security-considerations)
- [📈 Monitoring & Alerting](#-monitoring--alerting)
- [🚀 Future Enhancements](#-future-enhancements)
- [📞 Support](#-support)

---

## 🎯 Tổng quan dự án

**OdooShopSync** là một nền tảng tích hợp đồng bộ dữ liệu thời gian thực giữa **Odoo ERP** và **Shopify eCommerce**. Dự án được thiết kế để tự động đồng bộ hóa đơn, sản phẩm, khách hàng, tồn kho và giá cả giữa hai hệ thống, với khả năng xử lý lỗi mạnh mẽ và giao diện quản lý trực quan.

### 🎯 Mục tiêu chính

- **⚡ Đồng bộ thời gian thực**: Webhook-driven synchronization
- **🛡️ Khả năng chịu lỗi cao**: Circuit breaker, retry mechanisms
- **📊 Monitoring toàn diện**: Real-time dashboards và logging
- **🔧 Tính linh hoạt**: Configurable sync schedules và directions
- **📈 Khả năng mở rộng**: Modular architecture cho future integrations

## 🏗️ Kiến trúc tổng quan

### Technology Stack

```
Frontend: React + TypeScript + Vite + TailwindCSS + Radix UI
Backend: Node.js + Express + TypeScript
Database: PostgreSQL + Drizzle ORM
Real-time: WebSocket
Scheduling: node-cron
Authentication: Passport.js
```

### Cấu trúc thư mục

```
/
├── client/                 # React frontend application
│   ├── src/
│   │   ├── components/     # UI components (Radix UI)
│   │   ├── pages/         # Application pages
│   │   ├── hooks/         # Custom React hooks
│   │   └── lib/           # Utilities và configurations
├── server/                 # Express backend server
│   ├── routes.ts           # API routes và WebSocket handling
│   ├── services/           # Business logic services
│   │   ├── syncService.ts  # Core sync orchestration
│   │   ├── odooService.ts  # Odoo ERP integration
│   │   ├── shopifyService.ts # Shopify API integration
│   │   └── webhookService.ts # Webhook processing
│   ├── storage.ts          # Database operations
│   └── utils/              # Utilities (error handling)
├── shared/                 # Shared types và schemas
│   ├── schema.ts           # Database schema (Drizzle)
│   └── errorTypes.ts       # Error handling types
└── db.ts                   # Database connection
```

## 🎨 Design Patterns

### 1. Service Layer Pattern

```typescript
// Services được tổ chức theo domain responsibilities
- syncService: Orchestrates sync operations
- odooService: Odoo API interactions
- shopifyService: Shopify API interactions
- webhookService: Webhook processing và retry logic
```

### 2. Repository Pattern (Storage Layer)

```typescript
// storage.ts implements data access layer
class Storage {
  // CRUD operations với type safety
  async getSyncConfigurations(): Promise<SyncConfiguration[]>;
  async createSyncOperation(data: InsertSyncOperation): Promise<SyncOperation>;
}
```

### 3. Circuit Breaker Pattern

```typescript
// Prevents cascading failures
private odooCircuitBreaker = new CircuitBreaker(5, 60000);
private shopifyCircuitBreaker = new CircuitBreaker(5, 60000);
```

### 4. Observer Pattern (WebSocket Broadcasting)

```typescript
// Real-time updates to frontend
const broadcast = (data: any) => {
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(data));
    }
  });
};
```

### 5. Strategy Pattern (Sync Directions)

```typescript
// Configurable sync directions
enum SyncDirection {
  odoo_to_shopify = "odoo_to_shopify",
  shopify_to_odoo = "shopify_to_odoo",
  bidirectional = "bidirectional",
}
```

## 🔄 Luồng hoạt động

### Sync Flow Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Shopify       │────│  Webhook Service │────│   Sync Service  │
│   Webhook       │    │  Processing      │    │   Orchestrator  │
└─────────────────┘    └──────────────────┘    └─────────────────┘
         │                       │                       │
         └───────────────────────┼───────────────────────┘
                                 │
                    ┌────────────────────┐
                    │  Entity Mapping    │
                    │  & Tracking       │
                    └────────────────────┘
         ┌─────────────────┐    ┌─────────────────┐
         │     Odoo        │    │    Database     │
         │     API         │    │   (PostgreSQL)  │
         └─────────────────┘    └─────────────────┘
```

### Sync Process Flow

1. **Trigger Phase**

   - Manual: User clicks sync button
   - Scheduled: Cron job executes
   - Webhook: Shopify sends webhook event

2. **Validation Phase**

   - Check connection status
   - Validate entity mappings
   - Circuit breaker checks

3. **Execution Phase**

   - Fetch source data
   - Transform data format
   - Retry with exponential backoff
   - Update target system

4. **Tracking Phase**
   - Log operation details
   - Update entity mappings
   - Broadcast real-time updates
   - Handle errors gracefully

## 📦 Các Module Chính

### 1. SyncService (Core Orchestrator)

**Responsibilities:**

- Quản lý scheduled syncs với cron jobs
- Orchestrates multi-entity sync operations
- Implements circuit breaker pattern
- Handles retry logic với exponential backoff
- Broadcasts real-time updates via WebSocket

**Key Features:**

```typescript
class SyncService {
  // Scheduled sync management
  initializeScheduledSyncs();
  updateSyncSchedule(entityType, interval, isAutomatic);

  // Sync operations
  syncOrders(triggeredBy);
  syncProducts(triggeredBy); // Bidirectional
  syncStock(triggeredBy); // Odoo → Shopify
  syncCustomers(triggeredBy); // Bidirectional
  syncPrices(triggeredBy); // Odoo → Shopify

  // Configuration management
  toggleSyncEnabled(entityType, enabled);
  reloadSyncSchedules();
}
```

### 2. OdooService & ShopifyService

**OdooService Features:**

- 🔗 XML-RPC API integration với Odoo
- 🏷️ Custom fields mapping (`x_shopify_*`)
- 📦 Product template/variant handling
- 📋 Order lifecycle management
- 🔍 Connection testing và health checks

**ShopifyService Features:**

- 🔗 REST API integration với Shopify
- 🔐 Webhook verification (HMAC-SHA256)
- 📦 Product/variant/attribute mapping
- 📋 Order processing với metadata
- ⚡ Rate limiting handling

### 3. WebhookService

**Capabilities:**

- 🔐 Webhook signature verification
- 🔄 Retry queue với exponential backoff
- 🚫 Duplicate prevention
- 🎯 Event type filtering
- 📊 Error tracking và recovery

### 4. Storage Layer (Database Operations)

**Database Schema:**

```sql
-- 🎯 Core sync tracking
sync_configurations    -- Sync settings per entity
sync_operations        -- Sync operation history
sync_logs             -- Detailed operation logs

-- 🔗 Entity mappings
entity_mappings       -- Odoo ↔ Shopify ID relationships

-- 🪝 Webhook management
webhook_deliveries    -- Webhook processing tracking

-- 💼 Business entities
payments, fulfillments, refunds
products, product_variants, product_attributes
customer_addresses, customer_metafields
```

### 5. Frontend Components

**Dashboard Layout:**

- **📊 StatusCards**: Connection status và system health
- **⚙️ SyncConfiguration**: Schedule management UI
- **📡 ActivityFeed**: Real-time sync activity
- **🎮 ManualSyncControls**: Trigger manual syncs
- **📋 SyncLogsTable**: Paginated sync history

## 🚀 Setup và Deployment

### 📋 Prerequisites

```bash
✅ Node.js 18+
✅ PostgreSQL 13+
✅ npm or yarn
```

### 🛠️ Installation

```bash
# 📥 Clone repository
git clone <repository-url>
cd OdooShopSync-HappyPoints

# 📦 Install dependencies
npm install

# 🗄️ Setup database
npm run db:push

# ⚙️ Configure environment variables
cp .env.example .env
# Edit .env với Odoo và Shopify credentials
```

### 🔧 Environment Variables

```env
# 🗄️ Database
DATABASE_URL=postgresql://user:password@localhost:5432/odoo_shopify_sync

# 🏢 Odoo Configuration
ODOO_URL=https://your-odoo-instance.com
ODOO_DB=your_database
ODOO_USERNAME=your_username
ODOO_PASSWORD=your_password

# 🛒 Shopify Configuration
SHOPIFY_SHOP_DOMAIN=your-shop.myshopify.com
SHOPIFY_ACCESS_TOKEN=your_access_token
SHOPIFY_WEBHOOK_SECRET=your_webhook_secret

# 🚀 Application
NODE_ENV=development
PORT=5000
```

### ▶️ Running the Application

```bash
# 🔧 Development mode
npm run dev

# 🏗️ Production build
npm run build
npm start

# 🗄️ Database migrations
npm run db:push
```

## 📡 API Documentation

### 🔄 Sync Management APIs

#### 🎯 Manual Sync Triggers

```http
POST /api/sync/orders     # 📦 Sync orders from Shopify → Odoo
POST /api/sync/products   # 🔄 Bidirectional product sync
POST /api/sync/stock      # 📊 Sync inventory Odoo → Shopify
POST /api/sync/customers  # 👥 Bidirectional customer sync
POST /api/sync/prices     # 💰 Sync prices Odoo → Shopify
POST /api/sync/all        # 🚀 Full system sync
```

#### ⏰ Schedule Management

```http
PUT  /api/sync/schedules/:entityType       # ⚙️ Update sync schedule
POST /api/sync/schedules/:entityType/toggle # 🟢/🔴 Enable/disable sync
POST /api/sync/schedules/reload            # 🔄 Reload schedules
GET  /api/sync/schedules/status            # 📊 Get current schedules
```

#### 📊 Monitoring APIs

```http
GET /api/sync/configurations    # ⚙️ Get sync configurations
GET /api/sync/operations        # 📋 Get sync operation history
GET /api/sync/logs              # 📝 Get detailed sync logs
GET /api/stats                  # 📈 Get system statistics
GET /api/connections/status     # 🔗 Get connection status
```

### 🪝 Webhook Endpoints

```http
POST /webhooks/shopify/orders     # 📦 Order webhook handler
POST /webhooks/shopify/customers  # 👥 Customer webhook handler
POST /webhooks/shopify/products   # 📦 Product webhook handler
```

## 🔧 Key Control Points

### 1. ⚙️ Sync Configuration Management

- **📍 Location**: Database `sync_configurations` table
- **🎛️ Control**: Admin UI trong Configuration page
- **💡 Impact**: Determines sync frequency và direction

### 2. 🛡️ Circuit Breaker Settings

- **📍 Location**: `SyncService` constructor
- **🎛️ Control**: Hard-coded (5 failures, 60s reset)
- **💡 Impact**: Prevents system overload during outages

### 3. 🔄 Retry Configuration

- **📍 Location**: `RetryManager` calls
- **🎛️ Control**: 3 retries với exponential backoff
- **💡 Impact**: Handles transient network issues

### 4. 🪝 Webhook Retry Scheduler

- **📍 Location**: `webhookService.startRetryScheduler()`
- **🎛️ Control**: Exponential backoff queue
- **💡 Impact**: Ensures webhook delivery reliability

### 5. 🔗 Entity Mapping System

- **📍 Location**: Database `entity_mappings` table
- **🎛️ Control**: Automatic updates during sync
- **💡 Impact**: Maintains data consistency across systems

## 🛠️ Troubleshooting

### 🚨 Common Issues

#### 🔗 Connection Failures

```bash
# 🔍 Check connection status
curl http://localhost:5000/api/connections/status

# 🏢 Test Odoo connection
curl -X POST http://localhost:5000/api/connections/test/odoo

# 🛒 Test Shopify connection
curl -X POST http://localhost:5000/api/connections/test/shopify
```

#### 🔄 Sync Failures

```bash
# 📋 Check recent operations
curl http://localhost:5000/api/sync/operations?limit=10

# 📝 Check detailed logs
curl "http://localhost:5000/api/sync/logs?operationId=<operation_id>"
```

#### 🪝 Webhook Issues

```bash
# 📡 Check webhook deliveries
curl http://localhost:5000/api/webhooks

# 🔄 Manual webhook retry
# Use webhook service methods
```

### 📈 Performance Monitoring

- **🗄️ Database queries**: Check PostgreSQL slow query logs
- **⚡ API response times**: Monitor via application logs
- **💾 Memory usage**: Check Node.js process metrics
- **📡 Webhook processing**: Monitor retry queue length

## 🔒 Security Considerations

### 🔐 Authentication & Authorization

- 🪝 Webhook HMAC verification
- ✅ API request validation với Zod schemas
- 🗄️ Database connection security

### 🛡️ Data Protection

- 🔒 Sensitive configuration encryption
- 🔑 Secure credential storage
- 🧹 Input sanitization

### 🌐 Network Security

- 🔒 HTTPS enforcement
- 🛑 Rate limiting implementation
- 🌍 CORS configuration

## 📈 Monitoring & Alerting

### 📡 Real-time Monitoring

- 🌐 WebSocket-based activity feeds
- 🔗 Connection status indicators
- 📊 Sync operation progress

### 📝 Logging & Auditing

- 📋 Comprehensive operation logs
- 🚨 Error tracking với context
- 📜 Audit trails for data changes

### 📊 Performance Metrics

- ⏱️ Sync operation durations
- 📈 Success/error rates
- 💻 System resource usage

## 🚀 Future Enhancements

### 🎯 Planned Features

1. **🏪 Multi-shop support**: Handle multiple Shopify stores
2. **🔗 Advanced mapping**: Custom field mappings UI
3. **📦 Bulk operations**: Batch sync operations
4. **📊 Analytics dashboard**: Sync performance metrics
5. **⚡ API rate limiting**: Intelligent throttling
6. **💾 Backup & recovery**: Data backup automation

### 📈 Scalability Improvements

1. **📨 Message queues**: Redis/RabbitMQ integration
2. **🔧 Microservices**: Split into separate services
3. **🗂️ Database sharding**: Handle large datasets
4. **🚀 Caching layer**: Redis for performance
5. **⚖️ Load balancing**: Multiple instance support

---

## 📞 Support

For technical support or questions about the OdooShopSync platform, please refer to the codebase documentation or contact the development team.

**📌 Version**: 1.0.0
**📅 Last Updated**: October 2025

---

<div align="center">

**Made with ❤️ for seamless Odoo ↔ Shopify integration**

[⬆️ Back to Top](#odooshopsync---happy-points-integration-platform)

</div>
