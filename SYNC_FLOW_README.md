# Luồng Hoạt Động Sync Orders - Chi Tiết

## Tổng Quan

Khi user nhấn nút "Sync Now" trong giao diện, hệ thống sẽ thực thi một chuỗi các function theo thứ tự để đồng bộ orders từ Shopify sang Odoo.

## Luồng Hoạt Động Chi Tiết

### 1. Frontend: ManualSyncControls Component

**File:** `client/src/components/ManualSyncControls.tsx`

```typescript
// Khi user nhấn nút "Sync Now"
const handleSyncNow = async () => {
  try {
    // Gọi API endpoint
    const response = await fetch("/api/sync/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        triggeredBy: "manual",
        syncType: "orders",
      }),
    });

    const result = await response.json();
    // Hiển thị kết quả cho user
  } catch (error) {
    // Xử lý lỗi
  }
};
```

### 2. Backend Route: Express Handler

**File:** `server/routes.ts`

```typescript
// API endpoint: POST /api/sync/orders
app.post("/api/sync/orders", async (req, res) => {
  try {
    const { triggeredBy } = req.body;

    // Gọi service sync orders
    const operation = await syncService.syncOrders(triggeredBy);

    res.json({
      success: true,
      operationId: operation.id,
      message: "Order sync started successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});
```

### 3. Sync Service: Tạo Operation và Bắt Đầu Sync

**File:** `server/services/syncService.ts`
**Function:** `syncOrders(triggeredBy: string)`

```typescript
async syncOrders(triggeredBy: string): Promise<SyncOperation> {
  // 3.1 Tạo operation log
  const operation = await this.createOperation('orders', 'shopify_to_odoo', triggeredBy);

  // 3.2 Lấy orders từ Shopify
  const orders = await this.getOrdersFromShopify();

  // 3.3 Broadcast update về frontend
  await this.broadcastUpdate({
    type: 'sync_started',
    operationId: operation.id,
    totalOrders: orders.length
  });

  // 3.4 Xử lý từng order với retry và circuit breaker
  for (const order of orders) {
    await this.processOrder(order, operation);
  }

  // 3.5 Hoàn thành operation
  const completed = await this.completeOperation(operation.id, totalRecords, successCount, errorCount);

  return completed;
}
```

### 4. Lấy Orders từ Shopify

**File:** `server/services/syncService.ts`
**Function:** `getOrdersFromShopify()`

```typescript
private async getOrdersFromShopify(): Promise<any[]> {
  // 4.1 Gọi Shopify API để lấy orders
  const shopifyOrders = await shopifyService.getOrders({
    limit: 250,
    status: 'any',
    updated_at_min: lastSyncTime
  });

  return shopifyOrders;
}
```

### 5. Xử lý Từng Order

**File:** `server/services/syncService.ts`
**Function:** `processOrder(order: any, operation: SyncOperation)`

```typescript
private async processOrder(order: any, operation: SyncOperation) {
  try {
    // 5.1 Retry Manager + Circuit Breaker
    await RetryManager.withRetry(async () => {
      return await this.odooCircuitBreaker.execute(async () => {

        // 5.2 Kiểm tra order đã tồn tại chưa
        const existingMapping = await storage.getEntityMappingByShopifyId('orders', order.id);

        if (!existingMapping) {
          // 5.3 Tạo order mới trong Odoo
          await this.createNewOrder(order, operation);
        } else {
          // 5.4 Cập nhật order existing
          await this.updateExistingOrder(existingMapping, order, operation);
        }

      }, `order-sync-${order.id}`);
    }, 3, 1000, `order-sync-${order.id}`);

  } catch (error) {
    // 5.5 Log lỗi và continue với order tiếp theo
    await this.createLog(operation.id, 'orders', order.id, 'error', error.message, order, null);
  }
}
```

### 6. Tạo Order Mới Trong Odoo

**File:** `server/services/syncService.ts`
**Function:** `createNewOrder(order: any, operation: SyncOperation)`

```typescript
private async createNewOrder(order: any, operation: SyncOperation) {
  // 6.1 Tìm order existing trong Odoo theo Shopify ID
  const existingOrder = await odooService.findOrderByShopifyId(order.id);

  if (!existingOrder) {
    // 6.2 Tạo order mới
    const odooOrder = await odooService.createOrder(order);

    // 6.3 Tạo entity mapping
    await storage.createEntityMapping({
      entityType: 'orders',
      odooId: odooOrder.id,
      shopifyId: order.id,
      lastSyncedAt: new Date()
    });

    // 6.4 Log success
    await this.createLog(operation.id, 'orders', order.id, 'create', 'success', null, order, odooOrder);

  } else {
    // 6.5 Nếu order đã tồn tại, tạo mapping và update
    await this.createMappingForExistingOrder(existingOrder, order, operation);
  }
}
```

### 7. Odoo Service: Tạo Order

**File:** `server/services/odooService.ts`
**Function:** `createOrder(shopifyOrder: any)`

```typescript
async createOrder(shopifyOrder: any): Promise<OdooOrder> {
  // 7.1 Map Shopify data sang Odoo format
  const orderData = {
    name: shopifyOrder.name,
    x_shopify_id: shopifyOrder.id,
    x_shopify_name: shopifyOrder.name,
    date_order: shopifyOrder.created_at,
    amount_total: parseFloat(shopifyOrder.total_price),
    // ... các field khác
  };

  // 7.2 Map customer
  orderData.partner_id = await this.mapShopifyCustomerToOdoo(shopifyOrder.customer);

  // 7.3 Map addresses
  orderData.partner_invoice_id = await this.mapShopifyAddressToOdoo(shopifyOrder.billing_address, 'invoice');
  orderData.partner_shipping_id = await this.mapShopifyAddressToOdoo(shopifyOrder.shipping_address, 'delivery');

  // 7.4 Map currency
  orderData.currency_id = await this.mapShopifyCurrencyToOdoo(shopifyOrder.currency);

  // 7.5 Gọi Odoo API tạo order
  const response = await this.request('/web/dataset/call_kw/sale.order/create', 'POST', {
    model: 'sale.order',
    method: 'create',
    args: [orderData],
    kwargs: {}
  });

  // 7.6 Trả về order object với ID
  return {
    id: response.result.toString(),
    name: orderData.name,
    // ... các field khác
  };
}
```

### 8. Customer Mapping

**File:** `server/services/odooService.ts`
**Function:** `mapShopifyCustomerToOdoo(shopifyCustomer: any)`

```typescript
private async mapShopifyCustomerToOdoo(shopifyCustomer: any): Promise<number | undefined> {
  if (!shopifyCustomer) return 1; // Default partner

  // 8.1 Tìm customer theo email
  const response = await this.request('/web/dataset/call_kw/res.partner/search_read', 'POST', {
    model: 'res.partner',
    method: 'search_read',
    args: [[['email', '=', shopifyCustomer.email]]],
    kwargs: {
      fields: ['id', 'name', 'email'],
      limit: 1
    }
  });

  if (response.result && response.result.length > 0) {
    // 8.2 Trả về ID customer existing
    return parseInt(response.result[0].id);
  }

  // 8.3 Nếu không tìm thấy, tạo customer mới
  const newCustomer = await this.createCustomer(shopifyCustomer);
  return parseInt(newCustomer.id);
}
```

### 9. Currency Mapping

**File:** `server/services/odooService.ts`
**Function:** `mapShopifyCurrencyToOdoo(currencyCode: string)`

```typescript
private async mapShopifyCurrencyToOdoo(currencyCode: string): Promise<number | undefined> {
  // 9.1 Tìm currency theo code
  const response = await this.request('/web/dataset/call_kw/res.currency/search_read', 'POST', {
    model: 'res.currency',
    method: 'search_read',
    args: [[['name', '=', currencyCode]]],
    kwargs: {
      fields: ['id', 'name'],
      limit: 1
    }
  });

  if (response.result && response.result.length > 0) {
    return parseInt(response.result[0].id);
  }

  return undefined; // Sử dụng currency mặc định
}
```

### 10. Address Mapping

**File:** `server/services/odooService.ts`
**Function:** `mapShopifyAddressToOdoo(shopifyAddress: any, addressType: 'invoice' | 'delivery')`

```typescript
private async mapShopifyAddressToOdoo(shopifyAddress: any, addressType: 'invoice' | 'delivery'): Promise<number | undefined> {
  if (!shopifyAddress) return undefined;

  // 10.1 Hiện tại chỉ return partner ID mặc định (đơn giản hóa)
  console.log(`Mapping Shopify ${addressType} address for ${shopifyAddress.first_name} ${shopifyAddress.last_name}`);
  return 1; // Default partner
}
```

### 11. Odoo API Request

**File:** `server/services/odooService.ts`
**Function:** `request(endpoint: string, method: string, data?: any)`

```typescript
private async request(endpoint: string, method: string, data?: any): Promise<any> {
  // 11.1 Authenticate nếu chưa có session
  await this.authenticate();

  // 11.2 Gọi Odoo API
  const response = await fetch(`${this.baseUrl}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': `session_id=${this.sessionId}`,
    },
    body: JSON.stringify(data)
  });

  const result = await response.json();

  if (result.error) {
    throw new Error(`Odoo API error: ${result.error.message}`);
  }

  return result;
}
```

### 12. Database Storage: Tạo Entity Mapping

**File:** `server/storage.ts`
**Function:** `createEntityMapping(mapping: EntityMapping)`

```typescript
async createEntityMapping(mapping: EntityMapping) {
  // 12.1 Insert vào database
  const result = await db.insert(entityMappings).values(mapping).returning();

  return result[0];
}
```

### 13. Broadcast Updates

**File:** `server/services/syncService.ts`
**Function:** `broadcastUpdate(data: any)`

```typescript
private async broadcastUpdate(data: any) {
  // 13.1 Gửi update qua WebSocket (nếu có)
  if (this.broadcast) {
    this.broadcast(data);
  }

  // 13.2 Hoặc gửi qua SSE, polling, etc.
}
```

## Error Handling & Recovery

### Retry Manager

```typescript
// Retry với exponential backoff
await RetryManager.withRetry(
  async () => { /* operation */ },
  maxAttempts: 3,
  baseDelay: 1000,
  operationId: `order-sync-${order.id}`
);
```

### Circuit Breaker

```typescript
// Ngắt circuit nếu fail nhiều lần
await this.odooCircuitBreaker.execute(async () => {
  /* operation */
}, `order-sync-${order.id}`);
```

### Error Logging

```typescript
// Log tất cả operations
await this.createLog(
  operation.id,
  "orders",
  order.id,
  "create",
  "success",
  null,
  shopifyOrder,
  odooOrder
);
```

## Data Flow Summary

```
User Click "Sync Now"
    ↓
Frontend API Call
    ↓
Express Route Handler
    ↓
SyncService.syncOrders()
    ↓
ShopifyService.getOrders()
    ↓
For each order:
    ↓
  Check existing mapping
    ↓
  If not exists: create new order
    ↓
    OdooService.createOrder()
      ↓
      mapShopifyCustomerToOdoo()
      ↓
      mapShopifyCurrencyToOdoo()
      ↓
      mapShopifyAddressToOdoo()
      ↓
      Odoo API call: create order
      ↓
      Storage.createEntityMapping()
    ↓
  Log success/failure
    ↓
Complete operation
    ↓
Broadcast result to frontend
```

## Files Involved

- `client/src/components/ManualSyncControls.tsx` - UI component
- `server/routes.ts` - API routes
- `server/services/syncService.ts` - Main sync logic
- `server/services/odooService.ts` - Odoo integration
- `server/services/shopifyService.ts` - Shopify integration
- `server/storage.ts` - Database operations
- `server/utils/errorHandler.ts` - Error handling utilities

## Current Issues

1. **Odoo API Authentication**: Đang mock, cần implement thật
2. **Field Mapping**: Một số fields Odoo chưa được map đúng
3. **Error Recovery**: Circuit breaker có thể cần tune
4. **Performance**: Batch operations có thể cần optimize

## Testing

Để test luồng này:

1. Start server: `npm run dev`
2. Open browser tại `http://localhost:5173`
3. Nhấn nút "Sync Now" trong tab Orders
4. Theo dõi logs trong terminal để xem từng step
