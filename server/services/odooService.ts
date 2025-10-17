interface OdooOrder {
  id: string;
  name: string;
  partner_id: string;
  date_order?: string;
  amount_total: number;
  x_shopify_id?: string;

  // SRS: Enhanced order fields for comprehensive synchronization (fixed types and removed non-writable fields)
  x_shopify_name?: string;          // SRS: Shopify Order Number/Name
  x_updated_at?: string;            // SRS: Shopify Updated At (custom field)
  x_closed_at?: string;             // SRS: Fulfillment Date
  x_cancelled_at?: string;          // SRS: Cancelled At
  x_is_test?: boolean;              // SRS: Test Order flag
  x_tags?: string;                  // SRS: Order Tags
  note?: string;                    // SRS: Internal Note
  currency_id?: number;             // SRS: Currency mapping (fixed to number)
  x_presentment_currency?: string;  // SRS: Presentment currency
  partner_invoice_id?: number;      // SRS: Billing Address (integer ID)
  partner_shipping_id?: number;     // SRS: Shipping Address (integer ID) 
  x_payment_status?: string;        // SRS: Shopify Payment Status (custom field)
  x_fulfillment_status?: string;    // SRS: Fulfillment Status
  x_shopify_line_item_id?: string;  // SRS: Shopify line item ID
}

// SRS: Enhanced product template interface (main product)
interface OdooProductTemplate {
  id: string;
  name: string;
  description?: string;
  categ_id?: number; // product.category ID
  company_id?: number;
  uom_id?: number; // Unit of measure
  uom_po_id?: number; // Purchase unit of measure
  type: string; // consu, service, product
  sale_ok: boolean;
  purchase_ok: boolean;
  active: boolean;
  x_shopify_product_id?: string; // SRS: Shopify product ID
  x_shopify_handle?: string; // SRS: Shopify handle
  x_shopify_vendor?: string; // SRS: Shopify vendor
  x_shopify_product_type?: string; // SRS: Shopify product type
  x_shopify_tags?: string; // SRS: Shopify tags
  created_at?: string;
  updated_at?: string;
}

// SRS: Product variant interface (individual SKUs)
interface OdooProduct {
  id: string;
  product_tmpl_id: number; // Reference to product template
  name: string;
  default_code: string; // SKU
  list_price: number;
  standard_price: number; // Cost price
  barcode?: string;
  qty_available: number;
  weight?: number;
  volume?: number;
  active: boolean;
  x_shopify_variant_id?: string; // SRS: Shopify variant ID
  x_shopify_option1?: string; // SRS: First attribute (Color)
  x_shopify_option2?: string; // SRS: Second attribute (Size)
  x_shopify_option3?: string; // SRS: Third attribute (Material)
  x_shopify_compare_at_price?: string; // SRS: MSRP price
  x_shopify_inventory_policy?: string; // SRS: deny, continue
  x_shopify_fulfillment_service?: string; // SRS: manual, automatic
  x_shopify_requires_shipping?: boolean; // SRS: Shipping required
  x_shopify_taxable?: boolean; // SRS: Taxable flag
  x_shopify_position?: number; // SRS: Display position
  create_date?: string;
  write_date?: string;
}

// SRS: Product attribute interface
interface OdooProductAttribute {
  id: string;
  name: string; // Color, Size, Material
  type: string; // select, radio, color
  create_variant: string; // always, dynamic, no_variant
  display_type: string; // radio, pills, select, color
  sequence: number;
  x_shopify_option_position?: number; // SRS: Shopify option position (1, 2, 3)
}

// SRS: Product attribute value interface
interface OdooProductAttributeValue {
  id: string;
  attribute_id: number;
  name: string; // Red, Large, Cotton
  sequence: number;
  html_color?: string; // For color attributes
  x_shopify_option_value?: string; // SRS: Shopify option value
}

// SRS: Product image interface
interface OdooProductImage {
  id: string;
  name: string;
  sequence: number;
  image_1920: string; // Base64 encoded image data
  product_tmpl_id?: number; // ID of product template
  product_variant_id?: number; // ID of product variant
  video_url?: string; // Video URL (optional)
  embed_code?: string; // Computed field
  can_image_1024_be_zoomed?: boolean; // Computed field
  x_shopify_image_id?: string; // SRS: Shopify image ID
  x_shopify_position?: number; // SRS: Shopify position
  x_shopify_width?: number; // SRS: Image width
  x_shopify_height?: number; // SRS: Image height
}

// SRS: Product category interface
interface OdooProductCategory {
  id: string;
  name: string;
  parent_id?: number; // Parent category
  parent_path?: string; // Full hierarchy path
  complete_name?: string; // Full category name with parents
  sequence: number;
  active: boolean;
  x_shopify_collection_id?: string; // SRS: Shopify collection ID
  x_shopify_handle?: string; // SRS: Shopify collection handle
  x_shopify_description?: string; // SRS: Collection description
  x_shopify_sort_order?: string; // SRS: Collection sort order
}

// SRS: Enhanced customer interface with comprehensive fields
interface OdooCustomer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  x_shopify_customer_id?: string;
  is_company: boolean;
  customer_rank: number; // 1 for customer, 0 for not
  supplier_rank: number; // 1 for supplier, 0 for not
  street?: string; // Primary address line 1
  street2?: string; // Primary address line 2
  city?: string;
  state_id?: number; // res.country.state ID
  zip?: string;
  country_id?: number; // res.country ID
  website?: string;
  comment?: string; // Internal notes
  category_id?: number[]; // res.partner.category IDs
  lang?: string; // Language code
  tz?: string; // Timezone
  vat?: string; // Tax ID
  active: boolean;
  x_shopify_accepts_marketing?: boolean; // SRS: Marketing consent
  x_shopify_orders_count?: number; // SRS: Order count
  x_shopify_total_spent?: string; // SRS: Total spent amount
  x_shopify_state?: string; // SRS: enabled, disabled, invited, declined
  x_shopify_tags?: string; // SRS: Customer tags
  x_shopify_verified_email?: boolean; // SRS: Email verification status
}

// SRS: Customer address interface for child contacts
interface OdooCustomerAddress {
  id: string;
  parent_id: number; // Main customer contact ID
  name: string;
  type: string; // contact, invoice, delivery, other
  street?: string;
  street2?: string;
  city?: string;
  state_id?: number; // res.country.state ID
  zip?: string;
  country_id?: number; // res.country ID
  phone?: string;
  email?: string;
  is_company: boolean;
  active: boolean;
  x_shopify_address_id?: string; // SRS: Shopify address ID
  x_shopify_is_default?: boolean; // SRS: Default address flag
}

// SRS: Customer metafield interface for external references
interface OdooCustomerMetafield {
  id: string;
  partner_id: number; // Associated res.partner ID
  namespace: string; // e.g., "odoo", "external"
  key: string; // e.g., "external_id", "shopify_customer_id"
  value: string; // Metafield value
  description?: string;
  x_shopify_metafield_id?: string; // SRS: Shopify metafield ID
}

class OdooService {
  private baseUrl: string;
  private database: string;
  private username: string;
  private password: string;
  private sessionId: string | null = null;

  constructor() {
    this.baseUrl = process.env.ODOO_URL || 'http://localhost:8069';
    this.database = process.env.ODOO_DATABASE || 'odoo';
    this.username = process.env.ODOO_USERNAME || 'admin';
    this.password = process.env.ODOO_PASSWORD || 'admin';
  }

  // Authenticate and get session ID
  private async authenticate(): Promise<string> {
    if (this.sessionId) {
      return this.sessionId;
    }

    const response = await fetch(`${this.baseUrl}/web/session/authenticate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: "include",
      body: JSON.stringify({
        jsonrpc: '2.0',
        method: 'call',
        params: {
          db: this.database,
          login: this.username,
          password: this.password,
        },
        id: 1
      })
    });

    if (!response.ok) {
      throw new Error(`Authentication failed: HTTP ${response.status}: ${response.statusText}`);
    }

    const result = await response.json();

    if (result.error) {
      throw new Error(`Authentication error: ${result.error.message}`);
    }

    // Extract session ID from cookies
    const cookies = response.headers.get('set-cookie');
    console.log('Authentication cookies:', cookies);

    if (cookies) {
      const sessionMatch = cookies.match(/session_id=([^;]+)/);
      if (sessionMatch) {
        this.sessionId = sessionMatch[1];
        console.log('Session ID extracted:', this.sessionId);
        return this.sessionId;
      }
    }

    // If no session ID in cookies, try to get it from response
    if (result.result && result.result.uid) {
      console.log('Authentication successful, but no session ID in cookies');
      // For now, use a placeholder session ID
      this.sessionId = 'authenticated_session';
      return this.sessionId;
    }

    throw new Error('Failed to get session ID from authentication response');
  }

  // Test connection to Odoo server
  async testConnection(): Promise<{ success: boolean; message: string }> {
    try {
      await this.authenticate();

      // Test a simple API call to verify connection
      const testResponse = await this.request('/web/dataset/call_kw/res.users/search_read', 'POST', {
        model: 'res.users',
        method: 'search_read',
        args: [[]],
        kwargs: {
          fields: ['id', 'name'],
          limit: 1
        }
      });

      // Test if x_shopify_id field exists in sale.order model
      try {
        const fieldTestResponse = await this.request('/web/dataset/call_kw/sale.order/search_read', 'POST', {
          model: 'sale.order',
          method: 'search_read',
          args: [[]],
          kwargs: {
            fields: ['id', 'name', 'x_shopify_id'],
            limit: 1
          }
        });

        return {
          success: true,
          message: `Successfully connected to Odoo at ${this.baseUrl}. Test query returned ${testResponse.result?.length || 0} users. Sale order field test: ${fieldTestResponse.result ? 'PASSED' : 'FAILED'}`
        };
      } catch (fieldError) {
        return {
          success: true,
          message: `Connected to Odoo but x_shopify_id field test failed: ${fieldError instanceof Error ? fieldError.message : 'Unknown error'}`
        };
      }
    } catch (error) {
      return {
        success: false,
        message: `Failed to connect to Odoo: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  // Update connection configuration
  updateConfig(config: { url?: string; database?: string; username?: string; password?: string }) {
    if (config.url) this.baseUrl = config.url;
    if (config.database) this.database = config.database;
    if (config.username) this.username = config.username;
    if (config.password) this.password = config.password;
  }


  // Config Request to Odoo API
  private async request(endpoint: string, method: string = 'GET', data?: any): Promise<any> {
    try {
      // Authenticate first to get session
      await this.authenticate();

      // console.log(`Odoo API request: ${method} ${endpoint}`, data);

      // Use Odoo JSON-RPC format for /web/dataset/call_kw endpoints
      const jsonRpcData = {
        jsonrpc: '2.0',
        method: 'call',
        params: data,
        id: Math.floor(Math.random() * 1000000)
      };

      // console.log('Request body being sent:', JSON.stringify(jsonRpcData, null, 2));

      const response = await fetch(`${this.baseUrl}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Cookie': `session_id=${this.sessionId}`,
        },
        body: JSON.stringify(jsonRpcData)
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('HTTP Error Response:', {
          status: response.status,
          statusText: response.statusText,
          headers: Object.fromEntries(response.headers.entries()),
          body: errorText
        });
        throw new Error(`Odoo API request failed: HTTP ${response.status}: ${response.statusText}`);
      }

      const responseText = await response.text();
      // console.log('Raw Odoo API response:', responseText);

      let result;
      try {
        result = JSON.parse(responseText);
      } catch (parseError) {
        console.error('Failed to parse JSON response:', parseError);
        throw new Error(`Invalid JSON response from Odoo: ${responseText.substring(0, 200)}...`);
      }

      // console.log('Parsed Odoo API response:', JSON.stringify(result, null, 2));

      if (result.error) {
        console.error('Odoo API error details:', result.error);
        throw new Error(`Odoo API error: ${result.error.message || 'Unknown error'}`);
      }

      return result;
    } catch (error) {
      console.error('Odoo API request failed:', error);
      // Reset session on error to force re-authentication
      this.sessionId = null;
      throw error;
    }
  }

  // SRS: Helper methods for comprehensive field mapping

  private async mapShopifyCustomerToOdoo(shopifyCustomer: any): Promise<number | undefined> {
    if (!shopifyCustomer) return 1; // Default partner_id to prevent creation failure

    try {
      // SRS: Customer mapping - Search for existing customer by email only (x_shopify_customer_id may not exist)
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
        return parseInt(response.result[0].id); // Return existing partner ID
      }

      // Fallback: return default partner (ID 1) to prevent creation failure
      console.warn(`Customer ${shopifyCustomer.email} not found, using default partner`);
      return 1; // Default partner_id
    } catch (error) {
      console.error('Failed to map Shopify customer:', error);
      return 1; // Default partner_id to prevent failure
    }
  }

  private async mapShopifyAddressToOdoo(shopifyAddress: any, addressType: 'invoice' | 'delivery'): Promise<number | undefined> {
    if (!shopifyAddress) return undefined;

    try {
      // SRS: Address mapping - For now, return same as customer (minimal implementation)
      // In full implementation, this would create/find child contacts for addresses
      console.log(`Mapping Shopify ${addressType} address for ${shopifyAddress.first_name} ${shopifyAddress.last_name}`);
      return 1; // Return default partner for address (minimal implementation)
    } catch (error) {
      console.error(`Failed to map Shopify ${addressType} address:`, error);
      return undefined;
    }
  }

  private async mapShopifyCurrencyToOdoo(currencyCode: string): Promise<number | undefined> {
    if (!currencyCode) return undefined;

    try {
      // SRS: Currency mapping - Query res.currency by currency code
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
        return parseInt(response.result[0].id); // Return proper integer ID
      }

      // Fallback: if currency not found, return undefined (Odoo will use default)
      console.warn(`Currency ${currencyCode} not found in Odoo, using default`);
      return undefined;
    } catch (error) {
      console.error('Failed to map currency:', error);
      return undefined;
    }
  }

  private mapShopifyPaymentStatusToOdoo(financialStatus: string): string {
    // SRS: Payment Status mapping - Fixed to use correct Odoo invoice_status values
    const statusMap: Record<string, string> = {
      'paid': 'invoiced',           // Payment received -> invoiced
      'pending': 'to invoice',      // Payment pending -> to invoice
      'authorized': 'to invoice',   // Payment authorized -> to invoice  
      'partially_paid': 'invoiced', // Partially paid -> invoiced
      'refunded': 'invoiced',       // Refunded -> invoiced (credit note handled separately)
      'voided': 'no',              // Voided payment -> no invoice needed
      'partially_refunded': 'invoiced' // Partially refunded -> invoiced
    };

    return statusMap[financialStatus] || 'no'; // Default to 'no' for draft orders
  }

  async getOrders(): Promise<OdooOrder[]> {
    try {
      const response = await this.request('/web/dataset/call_kw/sale.order/search_read', 'POST', {
        model: 'sale.order',
        method: 'search_read',
        args: [[]],
        kwargs: {
          fields: ['id', 'name', 'partner_id', 'date_order', 'amount_total', 'x_shopify_id'],
          limit: 100
        }
      });

      return response.result || [];
    } catch (error) {
      console.error('Failed to get Odoo orders:', error);
      throw error;
    }
  }

  async findOrderByShopifyId(shopifyId: string): Promise<OdooOrder | null> {
    try {
      const response = await this.request('/web/dataset/call_kw/sale.order/search_read', 'POST', {
        model: 'sale.order',
        method: 'search_read',
        args: [[['x_shopify_id', '=', shopifyId]]],
        kwargs: {
          fields: ['id', 'name', 'partner_id', 'date_order', 'amount_total', 'x_shopify_id'],
          limit: 1
        }
      });

      return response.result?.[0] || null;
    } catch (error) {
      console.error('Failed to find Odoo order by Shopify ID:', error);
      throw error;
    }
  }

  // SRS: Helper method to convert ISO datetime to Odoo format
  private convertToOdooDatetime(isoDateTime: string): string {
    if (!isoDateTime) return '';

    try {
      // Parse ISO datetime string (e.g., "2025-10-02T11:40:16-04:00")
      const date = new Date(isoDateTime);

      // Convert to Odoo format: "YYYY-MM-DD HH:MM:SS"
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      const seconds = String(date.getSeconds()).padStart(2, '0');

      return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
    } catch (error) {
      console.error('Failed to convert datetime:', error);
      return '';
    }
  }

  async createOrder(shopifyOrder: any): Promise<OdooOrder> {
    console.log('shopifyOrder', shopifyOrder);
    try {
      // SRS: Comprehensive order field mapping
      const orderData = {
        // Basic order info - SRS: Order Header mappings
        name: shopifyOrder.name || shopifyOrder.order_number,
        x_shopify_id: shopifyOrder.id,
        x_shopify_name: shopifyOrder.name || shopifyOrder.order_number, // SRS: Shopify Order Number
        date_order: this.convertToOdooDatetime(shopifyOrder.created_at),

        // SRS: Order status and date fields (removed non-writable fields)
        x_updated_at: this.convertToOdooDatetime(shopifyOrder.updated_at), // SRS: Store Shopify updated_at
        x_closed_at: this.convertToOdooDatetime(shopifyOrder.closed_at), // SRS: Fulfillment Date
        x_cancelled_at: this.convertToOdooDatetime(shopifyOrder.cancelled_at), // SRS: Cancelled At

        // SRS: Order flags and metadata
        x_is_test: shopifyOrder.test || false, // SRS: Test Order flag
        x_tags: shopifyOrder.tags, // SRS: Order Tags
        note: shopifyOrder.note, // SRS: Internal Note

        // SRS: Currency mapping (fixed to return proper integer)
        currency_id: await this.mapShopifyCurrencyToOdoo(shopifyOrder.currency || shopifyOrder.presentment_currency),
        x_presentment_currency: shopifyOrder.presentment_currency, // SRS: Store presentment currency

        // SRS: Customer and address mappings (minimal resolution to prevent creation failure)
        partner_id: await this.mapShopifyCustomerToOdoo(shopifyOrder.customer) || 1, // Required field - integer
        partner_invoice_id: await this.mapShopifyAddressToOdoo(shopifyOrder.billing_address, 'invoice'),
        partner_shipping_id: await this.mapShopifyAddressToOdoo(shopifyOrder.shipping_address, 'delivery'),

        // SRS: Store Shopify status in custom fields (not readonly invoice_status)
        x_payment_status: shopifyOrder.financial_status, // SRS: Store Shopify payment status
        x_fulfillment_status: shopifyOrder.fulfillment_status, // SRS: Fulfillment Status
        x_shopify_line_item_id: shopifyOrder.line_items.map((item: any) => item.id), // SRS: Shopify line item ID
      };

      const response = await this.request('/web/dataset/call_kw/sale.order/create', 'POST', {
        model: 'sale.order',
        method: 'create',
        args: [orderData],
        kwargs: {}
      });

      // Return the created order with ID - ensure we have a proper object structure
      const orderId = response.result;
      if (!orderId) {
        throw new Error('Failed to create order: No ID returned from Odoo');
      }

      // SRS: Create order lines to get proper amount_total
      if (shopifyOrder.line_items && shopifyOrder.line_items.length > 0) {
        await this.createOrderLines(orderId, shopifyOrder.line_items);
      }

      return {
        id: orderId.toString(),
        name: orderData.name,
        partner_id: orderData.partner_id.toString(),
        date_order: orderData.date_order,
        amount_total: parseFloat(shopifyOrder.total_price || '0'), // Will be computed from order lines
        x_shopify_id: orderData.x_shopify_id,
        x_shopify_name: orderData.x_shopify_name,
        x_updated_at: orderData.x_updated_at,
        x_closed_at: orderData.x_closed_at,
        x_cancelled_at: orderData.x_cancelled_at,
        x_is_test: orderData.x_is_test,
        x_tags: orderData.x_tags,
        note: orderData.note,
        currency_id: orderData.currency_id,
        x_presentment_currency: orderData.x_presentment_currency,
        partner_invoice_id: orderData.partner_invoice_id,
        partner_shipping_id: orderData.partner_shipping_id,
        x_payment_status: orderData.x_payment_status,
        x_fulfillment_status: orderData.x_fulfillment_status,
        x_shopify_line_item_id: orderData.x_shopify_line_item_id
      };
    } catch (error) {
      console.error('Failed to create Odoo order:', error);
      throw error;
    }
  }

  // SRS: Helper method to create order lines for proper amount_total calculation
  private async createOrderLines(orderId: number, lineItems: any[]): Promise<void> {
    try {
      for (const item of lineItems) {
        const lineData = {
          order_id: orderId,
          name: item.name || item.title,
          product_uom_qty: parseFloat(item.quantity || '1'),
          price_unit: parseFloat(item.price || '0'),
          // SRS: Store Shopify line item ID for tracking
          x_shopify_line_item_id: item.id,
        };

        await this.request('/web/dataset/call_kw/sale.order.line/create', 'POST', {
          model: 'sale.order.line',
          method: 'create',
          args: [lineData],
          kwargs: {}
        });
      }
    } catch (error) {
      console.error('Failed to create order lines:', error);
      // Don't throw error to prevent order creation failure
    }
  }

  async updateOrder(odooOrderId: string, shopifyOrder: any): Promise<OdooOrder> {
    try {
      // SRS: Comprehensive order field mapping for updates
      const updateData = {
        // Basic order info - SRS: Order Header mappings
        x_shopify_id: shopifyOrder.id,
        x_shopify_name: shopifyOrder.name || shopifyOrder.order_number, // SRS: Shopify Order Number

        // SRS: Order status and date fields (removed non-writable fields)
        x_updated_at: this.convertToOdooDatetime(shopifyOrder.updated_at), // SRS: Store Shopify updated_at
        x_closed_at: this.convertToOdooDatetime(shopifyOrder.closed_at), // SRS: Fulfillment Date
        x_cancelled_at: this.convertToOdooDatetime(shopifyOrder.cancelled_at), // SRS: Cancelled At

        // SRS: Order flags and metadata  
        x_is_test: shopifyOrder.test || false, // SRS: Test Order flag
        x_tags: shopifyOrder.tags, // SRS: Order Tags
        note: shopifyOrder.note, // SRS: Internal Note

        // SRS: Currency mapping (fixed to return proper integer)
        currency_id: await this.mapShopifyCurrencyToOdoo(shopifyOrder.currency || shopifyOrder.presentment_currency),
        x_presentment_currency: shopifyOrder.presentment_currency, // SRS: Store presentment currency

        // SRS: Customer and address mappings (minimal resolution to prevent update failure)
        partner_id: await this.mapShopifyCustomerToOdoo(shopifyOrder.customer) || 1, // Required field - integer
        partner_invoice_id: await this.mapShopifyAddressToOdoo(shopifyOrder.billing_address, 'invoice'),
        partner_shipping_id: await this.mapShopifyAddressToOdoo(shopifyOrder.shipping_address, 'delivery'),

        // SRS: Store Shopify status in custom fields (not readonly invoice_status)
        x_payment_status: shopifyOrder.financial_status, // SRS: Store Shopify payment status
        x_fulfillment_status: shopifyOrder.fulfillment_status, // SRS: Fulfillment Status
        x_shopify_line_item_id: shopifyOrder.line_items.map((item: any) => item.id), // SRS: Shopify line item ID
      };

      const response = await this.request('/web/dataset/call_kw/sale.order/write', 'POST', {
        model: 'sale.order',
        method: 'write',
        args: [[parseInt(odooOrderId)], updateData],
        kwargs: {}
      });

      return response.result;
    } catch (error) {
      console.error('Failed to update Odoo order:', error);
      throw error;
    }
  }

  async getProducts(): Promise<OdooProduct[]> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.product/search_read', 'POST', {
        model: 'product.product',
        method: 'search_read',
        args: [[]],
        kwargs: {
          fields: ['id', 'name', 'default_code', 'list_price', 'barcode', 'qty_available'],
          limit: 1000
        }
      });

      return response.result || [];
    } catch (error) {
      console.error('Failed to get Odoo products:', error);
      throw error;
    }
  }

  async createOrUpdateProduct(shopifyProduct: any): Promise<OdooProduct> {
    try {
      // Determine if product has variants and extract data accordingly
      const hasVariants = shopifyProduct.variants && shopifyProduct.variants.length > 0;
      const variant = hasVariants ? shopifyProduct.variants[0] : null;

      // Find existing product - use SKU if available, otherwise use Shopify ID
      const existingProduct = await this.findExistingProduct(shopifyProduct, variant);

      // Prepare product data based on whether it has variants
      const productData = this.prepareProductData(shopifyProduct, variant);

      if (existingProduct) {
        // Update existing product
        const response = await this.request('/web/dataset/call_kw/product.product/write', 'POST', {
          model: 'product.product',
          method: 'write',
          args: [[existingProduct.id], productData],
          kwargs: {}
        });
        return await this.normalizeProductResponse(response.result, productData);
      } else {
        // Create new product
        const response = await this.request('/web/dataset/call_kw/product.product/create', 'POST', {
          model: 'product.product',
          method: 'create',
          args: [productData],
          kwargs: {}
        });

        // Fetch complete product data after creation
        return await this.getProductById(response.result);
      }
    } catch (error) {
      console.error('Failed to create/update Odoo product:', error);
      throw error;
    }
  }

  async getStockLevels(): Promise<Array<{ sku: string; quantity: number }>> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.product/search_read', 'POST', {
        model: 'product.product',
        method: 'search_read',
        args: [[]],
        kwargs: {
          fields: ['default_code', 'qty_available'],
          limit: 1000
        }
      });

      return (response.result || []).map((product: any) => ({
        sku: product.default_code,
        quantity: product.qty_available || 0
      }));
    } catch (error) {
      console.error('Failed to get Odoo stock levels:', error);
      throw error;
    }
  }

  async findCustomerByEmail(email: string): Promise<OdooCustomer | null> {
    try {
      const response = await this.request('/web/dataset/call_kw/res.partner/search_read', 'POST', {
        model: 'res.partner',
        method: 'search_read',
        args: [[['email', '=', email]]],
        kwargs: {
          fields: ['id', 'name', 'email', 'phone', 'x_shopify_customer_id'],
          limit: 1
        }
      });

      return response.result?.[0] || null;
    } catch (error) {
      console.error('Failed to find Odoo customer by email:', error);
      throw error;
    }
  }

  async createCustomer(shopifyCustomer: any): Promise<OdooCustomer> {
    try {
      const response = await this.request('/web/dataset/call_kw/res.partner/create', 'POST', {
        model: 'res.partner',
        method: 'create',
        args: [{
          name: `${shopifyCustomer.first_name} ${shopifyCustomer.last_name}`.trim(),
          email: shopifyCustomer.email,
          phone: shopifyCustomer.phone,
          x_shopify_customer_id: shopifyCustomer.id,
        }],
        kwargs: {}
      });

      return response.result;
    } catch (error) {
      console.error('Failed to create Odoo customer:', error);
      throw error;
    }
  }

  async updateCustomer(odooCustomerId: string, shopifyCustomer: any): Promise<OdooCustomer> {
    try {
      const response = await this.request('/web/dataset/call_kw/res.partner/write', 'POST', {
        model: 'res.partner',
        method: 'write',
        args: [[parseInt(odooCustomerId)], {
          name: `${shopifyCustomer.first_name} ${shopifyCustomer.last_name}`.trim(),
          email: shopifyCustomer.email,
          phone: shopifyCustomer.phone,
          x_shopify_customer_id: shopifyCustomer.id,
        }],
        kwargs: {}
      });

      return response.result;
    } catch (error) {
      console.error('Failed to update Odoo customer:', error);
      throw error;
    }
  }

  async getPrices(): Promise<Array<{ sku: string; price: number }>> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.product/search_read', 'POST', {
        model: 'product.product',
        method: 'search_read',
        args: [[]],
        kwargs: {
          fields: ['default_code', 'list_price'],
          limit: 1000
        }
      });

      return (response.result || []).map((product: any) => ({
        sku: product.default_code,
        price: product.list_price || 0
      }));
    } catch (error) {
      console.error('Failed to get Odoo prices:', error);
      throw error;
    }
  }

  // SRS: Enhanced product template methods for comprehensive synchronization
  async getProductTemplates(): Promise<OdooProductTemplate[]> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.template/search_read', 'POST', {
        model: 'product.template',
        method: 'search_read',
        args: [[]],
        kwargs: {
          fields: ['id', 'name', 'description', 'categ_id', 'type', 'sale_ok', 'purchase_ok', 'active',
            'x_shopify_product_id', 'x_shopify_handle', 'x_shopify_vendor', 'x_shopify_product_type', 'x_shopify_tags'],
          limit: 1000
        }
      });
      return response.result || [];
    } catch (error) {
      console.error('Failed to get Odoo product templates:', error);
      throw error;
    }
  }

  async createProductTemplate(templateData: Partial<OdooProductTemplate>): Promise<OdooProductTemplate> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.template/create', 'POST', {
        model: 'product.template',
        method: 'create',
        args: [templateData],
        kwargs: {}
      });
      return response.result;
    } catch (error) {
      console.error('Failed to create Odoo product template:', error);
      throw error;
    }
  }

  async updateProductTemplate(templateId: string, templateData: Partial<OdooProductTemplate>): Promise<OdooProductTemplate> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.template/write', 'POST', {
        model: 'product.template',
        method: 'write',
        args: [[parseInt(templateId)], templateData],
        kwargs: {}
      });
      return response.result;
    } catch (error) {
      console.error('Failed to update Odoo product template:', error);
      throw error;
    }
  }

  async getProductTemplateById(templateId: string): Promise<OdooProductTemplate | undefined> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.template/search_read', 'POST', {
        model: 'product.template',
        method: 'search_read',
        args: [[['id', '=', parseInt(templateId)]]],
        kwargs: {
          fields: ['id', 'name'],
          limit: 1
        }
      });
      return response.result?.[0] || undefined;
    } catch (error) {
      console.error('Failed to get Odoo product template by ID:', error);
      throw error;
    }
  }

  async getProductTemplateByShopifyId(shopifyProductId: string): Promise<OdooProductTemplate | undefined> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.template/search_read', 'POST', {
        model: 'product.template',
        method: 'search_read',
        args: [[['x_shopify_product_id', '=', shopifyProductId]]],
        kwargs: {
          fields: ['id', 'name', 'description', 'categ_id', 'type', 'sale_ok', 'purchase_ok', 'active',
            'x_shopify_product_id', 'x_shopify_handle', 'x_shopify_vendor', 'x_shopify_product_type', 'x_shopify_tags'],
          limit: 1
        }
      });
      return response.result?.[0] || undefined;
    } catch (error) {
      console.error('Failed to get Odoo product template by Shopify ID:', error);
      throw error;
    }
  }

  // SRS: Enhanced product variant methods
  async getProductVariants(templateId?: string): Promise<OdooProduct[]> {
    try {
      const domain = templateId ? [['product_tmpl_id', '=', parseInt(templateId)]] : [];
      const response = await this.request('/web/dataset/call_kw/product.product/search_read', 'POST', {
        model: 'product.product',
        method: 'search_read',
        args: [domain],
        kwargs: {
          fields: ['id', 'product_tmpl_id', 'name', 'default_code', 'list_price', 'standard_price', 'barcode',
            'qty_available', 'weight', 'volume', 'active', 'x_shopify_variant_id', 'x_shopify_option1',
            'x_shopify_option2', 'x_shopify_option3', 'x_shopify_compare_at_price', 'x_shopify_inventory_policy',
            'x_shopify_fulfillment_service', 'x_shopify_requires_shipping', 'x_shopify_taxable', 'x_shopify_position'],
          limit: 1000
        }
      });
      return response.result || [];
    } catch (error) {
      console.error('Failed to get Odoo product variants:', error);
      throw error;
    }
  }

  async createProductVariant(variantData: Partial<OdooProduct>): Promise<OdooProduct> {
    try {
      const templateExists = await this.request('/web/dataset/call_kw/product.template/search_count', 'POST', {
        model: 'product.template',
        method: 'search_count',
        args: [[['id', '=', variantData.product_tmpl_id]]],
        kwargs: {}
      });
      
      if (!templateExists.result) {
        throw new Error(`Product template ${variantData.product_tmpl_id} does not exist`);
      }
      const response = await this.request('/web/dataset/call_kw/product.product/create', 'POST', {
        model: 'product.product',
        method: 'create',
        args: [variantData],
        kwargs: {}
      });
      return response.result;
    } catch (error) {
      console.error('Failed to create Odoo product variant:', error);
      throw error;
    }
  }

  async updateProductVariant(variantId: string, variantData: Partial<OdooProduct>): Promise<OdooProduct> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.product/write', 'POST', {
        model: 'product.product',
        method: 'write',
        args: [[parseInt(variantId)], variantData],
        kwargs: {}
      });
      return response.result;
    } catch (error) {
      console.error('Failed to update Odoo product variant:', error);
      throw error;
    }
  }

  async getProductVariantByShopifyId(shopifyVariantId: string): Promise<OdooProduct | undefined> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.product/search_read', 'POST', {
        model: 'product.product',
        method: 'search_read',
        args: [[['x_shopify_variant_id', '=', shopifyVariantId]]],
        kwargs: {
          fields: ['id', 'product_tmpl_id', 'name', 'default_code', 'list_price', 'standard_price', 'barcode',
            'qty_available', 'weight', 'volume', 'active', 'x_shopify_variant_id', 'x_shopify_option1',
            'x_shopify_option2', 'x_shopify_option3', 'x_shopify_compare_at_price', 'x_shopify_inventory_policy',
            'x_shopify_fulfillment_service', 'x_shopify_requires_shipping', 'x_shopify_taxable', 'x_shopify_position'],
          limit: 1
        }
      });
      return response.result?.[0] || undefined;
    } catch (error) {
      console.error('Failed to get Odoo product variant by Shopify ID:', error);
      throw error;
    }
  }



  // SRS: Product attribute methods for comprehensive attribute synchronization
  async getProductAttributes(): Promise<OdooProductAttribute[]> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.attribute/search_read', 'POST', {
        model: 'product.attribute',
        method: 'search_read',
        args: [[]],
        kwargs: {
          fields: ['id', 'name', 'type', 'create_variant', 'display_type', 'sequence', 'x_shopify_option_position'],
          limit: 1000
        }
      });
      return response.result || [];
    } catch (error) {
      console.error('Failed to get Odoo product attributes:', error);
      throw error;
    }
  }

  async createProductAttribute(attributeData: Partial<OdooProductAttribute>): Promise<OdooProductAttribute> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.attribute/create', 'POST', {
        model: 'product.attribute',
        method: 'create',
        args: [attributeData],
        kwargs: {}
      });

      // Fetch the created attribute to return full object
      const createdAttribute = await this.getProductAttributeByName(attributeData.name!);
      if (!createdAttribute) {
        throw new Error(`Failed to fetch created attribute: ${attributeData.name}`);
      }

      return createdAttribute;
    } catch (error) {
      console.error('Failed to create Odoo product attribute:', error);
      throw error;
    }
  }

  async getProductAttributeValues(attributeId?: string): Promise<OdooProductAttributeValue[]> {
    try {
      const domain = attributeId ? [['attribute_id', '=', parseInt(attributeId)]] : [];
      const response = await this.request('/web/dataset/call_kw/product.attribute.value/search_read', 'POST', {
        model: 'product.attribute.value',
        method: 'search_read',
        args: [domain],
        kwargs: {
          fields: ['id', 'attribute_id', 'name', 'sequence', 'html_color', 'x_shopify_option_value'],
          limit: 1000
        }
      });
      return response.result || [];
    } catch (error) {
      console.error('Failed to get Odoo product attribute values:', error);
      throw error;
    }
  }

  async createProductAttributeValue(valueData: Partial<OdooProductAttributeValue>): Promise<OdooProductAttributeValue> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.attribute.value/create', 'POST', {
        model: 'product.attribute.value',
        method: 'create',
        args: [valueData],
        kwargs: {}
      });

      // Fetch the created attribute value to return full object
      const createdValue = await this.getProductAttributeValueByName(valueData.attribute_id!, valueData.name!);
      if (!createdValue) {
        throw new Error(`Failed to fetch created attribute value: ${valueData.name}`);
      }

      return createdValue;
    } catch (error) {
      console.error('Failed to create Odoo product attribute value:', error);
      throw error;
    }
  }

  // SRS: Product category methods for comprehensive category synchronization
  async getProductCategories(): Promise<OdooProductCategory[]> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.category/search_read', 'POST', {
        model: 'product.category',
        method: 'search_read',
        args: [[]],
        kwargs: {
          fields: ['id', 'name', 'parent_id', 'parent_path', 'complete_name', 'sequence', 'active',
            'x_shopify_collection_id', 'x_shopify_handle', 'x_shopify_description', 'x_shopify_sort_order'],
          limit: 1000
        }
      });
      return response.result || [];
    } catch (error) {
      console.error('Failed to get Odoo product categories:', error);
      throw error;
    }
  }

  async createProductCategory(categoryData: Partial<OdooProductCategory>): Promise<OdooProductCategory> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.category/create', 'POST', {
        model: 'product.category',
        method: 'create',
        args: [categoryData],
        kwargs: {}
      });
      return response.result;
    } catch (error) {
      console.error('Failed to create Odoo product category:', error);
      throw error;
    }
  }

  async updateProductCategory(categoryId: string, categoryData: Partial<OdooProductCategory>): Promise<OdooProductCategory> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.category/write', 'POST', {
        model: 'product.category',
        method: 'write',
        args: [[parseInt(categoryId)], categoryData],
        kwargs: {}
      });
      return response.result;
    } catch (error) {
      console.error('Failed to update Odoo product category:', error);
      throw error;
    }
  }

  async getProductCategoryByShopifyId(shopifyCollectionId: string): Promise<OdooProductCategory | undefined> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.category/search_read', 'POST', {
        model: 'product.category',
        method: 'search_read',
        args: [[['x_shopify_collection_id', '=', shopifyCollectionId]]],
        kwargs: {
          fields: ['id', 'name', 'parent_id', 'parent_path', 'complete_name', 'sequence', 'active',
            'x_shopify_collection_id', 'x_shopify_handle', 'x_shopify_description', 'x_shopify_sort_order'],
          limit: 1
        }
      });
      return response.result?.[0] || undefined;
    } catch (error) {
      console.error('Failed to get Odoo product category by Shopify ID:', error);
      throw error;
    }
  }

  async getProductImages(productId: string): Promise<OdooProductImage[] | undefined> { 
    try {
      const response = await this.request('/web/dataset/call_kw/product.image/search_read', 'POST', {
        model: 'product.image',
        method: 'search_read',
        args: [[['product_id', '=', productId]]],
        kwargs: {
          fields: ['id', 'name', 'url', 'alt_text', 'sequence', 'x_shopify_image_id', 'x_shopify_position', 'x_shopify_width', 'x_shopify_height'],
          limit: 100
        }
      });
      return response.result || [];
    } catch (error) {
      console.error('Failed to get Odoo product images:', error);
      throw error;
    }
  }

  async createProductImage(imageData: Partial<OdooProductImage>): Promise<OdooProductImage> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.image/create', 'POST', {
        model: 'product.image',
        method: 'create',
        args: [imageData],
        kwargs: {}
      });
      return response.result;
    } catch (error) {
      console.error('Failed to create Odoo product image:', error);
      throw error;
    }
  }

  // SRS: Get product image by Shopify ID
  async getProductImageByShopifyId(shopifyImageId: string): Promise<OdooProductImage | null> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.image/search_read', 'POST', {
        model: 'product.image',
        method: 'search_read',
        args: [[['x_shopify_image_id', '=', shopifyImageId]]],
        kwargs: {
          fields: ['id', 'name', 'sequence', 'product_tmpl_id', 'product_variant_id', 
                  'x_shopify_image_id', 'x_shopify_position', 'x_shopify_width', 'x_shopify_height'],
          limit: 1
        }
      });
      return response.result && response.result.length > 0 ? response.result[0] : null;
    } catch (error) {
      console.error('Failed to get Odoo product image by Shopify ID:', error);
      throw error;
    }
  }

  // SRS: Upload image directly to product.template.image_1920
  async uploadImageToProductTemplate(
    imageBase64: string,
    productTemplateId: number
  ): Promise<{ success: boolean; message: string; templateId?: number }> {
    try {
      // Update product template with image base64 data
      const updateData = {
        image_1920: imageBase64
      };

      const response = await this.request('/web/dataset/call_kw/product.template/write', 'POST', {
        model: 'product.template',
        method: 'write',
        args: [[productTemplateId], updateData],
        kwargs: {}
      });
      
      return {
        success: true,
        message: `Image uploaded successfully to product template ${productTemplateId}`,
        templateId: productTemplateId
      };
    } catch (error) {
      console.error('Failed to upload image to product template:', error);
      return {
        success: false,
        message: `Failed to upload image to product template: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }


  // SRS: Customer address methods for comprehensive address synchronization
  async getCustomerAddresses(customerId: string): Promise<OdooCustomerAddress[]> {
    try {
      const response = await this.request('/web/dataset/call_kw/res.partner/search_read', 'POST', {
        model: 'res.partner',
        method: 'search_read',
        args: [[['parent_id', '=', parseInt(customerId)]]],
        kwargs: {
          fields: ['id', 'parent_id', 'name', 'type', 'street', 'street2', 'city', 'state_id', 'zip',
            'country_id', 'phone', 'email', 'is_company', 'active', 'x_shopify_address_id', 'x_shopify_is_default'],
          limit: 1000
        }
      });
      return response.result || [];
    } catch (error) {
      console.error('Failed to get Odoo customer addresses:', error);
      throw error;
    }
  }

  async createCustomerAddress(addressData: Partial<OdooCustomerAddress>): Promise<OdooCustomerAddress> {
    try {
      const response = await this.request('/web/dataset/call_kw/res.partner/create', 'POST', {
        model: 'res.partner',
        method: 'create',
        args: [addressData],
        kwargs: {}
      });
      return response.result;
    } catch (error) {
      console.error('Failed to create Odoo customer address:', error);
      throw error;
    }
  }

  async updateCustomerAddress(addressId: string, addressData: Partial<OdooCustomerAddress>): Promise<OdooCustomerAddress> {
    try {
      const response = await this.request('/web/dataset/call_kw/res.partner/write', 'POST', {
        model: 'res.partner',
        method: 'write',
        args: [[parseInt(addressId)], addressData],
        kwargs: {}
      });
      return response.result;
    } catch (error) {
      console.error('Failed to update Odoo customer address:', error);
      throw error;
    }
  }

  async getCustomerAddressByShopifyId(shopifyAddressId: string): Promise<OdooCustomerAddress | undefined> {
    try {
      const response = await this.request('/web/dataset/call_kw/res.partner/search_read', 'POST', {
        model: 'res.partner',
        method: 'search_read',
        args: [[['x_shopify_address_id', '=', shopifyAddressId]]],
        kwargs: {
          fields: ['id', 'parent_id', 'name', 'type', 'street', 'street2', 'city', 'state_id', 'zip',
            'country_id', 'phone', 'email', 'is_company', 'active', 'x_shopify_address_id', 'x_shopify_is_default'],
          limit: 1
        }
      });
      return response.result?.[0] || undefined;
    } catch (error) {
      console.error('Failed to get Odoo customer address by Shopify ID:', error);
      throw error;
    }
  }

  async deleteCustomerAddress(addressId: string): Promise<void> {
    try {
      await this.request('/web/dataset/call_kw/res.partner/unlink', 'POST', {
        model: 'res.partner',
        method: 'unlink',
        args: [[parseInt(addressId)]]
      });
    } catch (error) {
      console.error('Failed to delete Odoo customer address:', error);
      throw error;
    }
  }

  // SRS: Customer metafield methods for odoo.external_id and other metafields
  async getCustomerMetafields(customerId: string): Promise<OdooCustomerMetafield[]> {
    try {
      // In Odoo, customer metafields could be stored in ir.model.data or custom table
      // For this implementation, using a conceptual customer metafield approach
      const response = await this.request('/web/dataset/call_kw/ir.model.data/search_read', 'POST', {
        model: 'ir.model.data',
        method: 'search_read',
        args: [[['model', '=', 'res.partner'], ['res_id', '=', parseInt(customerId)]]],
        kwargs: {
          fields: ['id', 'name', 'module', 'res_id'],
          limit: 1000
        }
      });

      // Transform ir.model.data to metafield format
      return (response.result || []).map((item: any) => ({
        id: item.id.toString(),
        partner_id: item.res_id,
        namespace: item.module || 'odoo',
        key: item.name,
        value: `${item.module}.${item.name}`,
        description: `External ID: ${item.name}`
      }));
    } catch (error) {
      console.error('Failed to get Odoo customer metafields:', error);
      throw error;
    }
  }

  async createCustomerMetafield(metafieldData: Partial<OdooCustomerMetafield>): Promise<OdooCustomerMetafield> {
    try {
      // Create external ID reference for customer
      const response = await this.request('/web/dataset/call_kw/ir.model.data/create', 'POST', {
        model: 'ir.model.data',
        method: 'create',
        args: [{
          name: metafieldData.key,
          module: metafieldData.namespace || 'external',
          model: 'res.partner',
          res_id: metafieldData.partner_id
        }],
        kwargs: {}
      });

      return {
        id: response.result.toString(),
        partner_id: metafieldData.partner_id!,
        namespace: metafieldData.namespace || 'external',
        key: metafieldData.key!,
        value: metafieldData.value!,
        description: metafieldData.description
      };
    } catch (error) {
      console.error('Failed to create Odoo customer metafield:', error);
      throw error;
    }
  }

  async updateCustomerMetafield(metafieldId: string, metafieldData: Partial<OdooCustomerMetafield>): Promise<OdooCustomerMetafield> {
    try {
      const response = await this.request('/web/dataset/call_kw/ir.model.data/write', 'POST', {
        model: 'ir.model.data',
        method: 'write',
        args: [[parseInt(metafieldId)], {
          name: metafieldData.key,
          module: metafieldData.namespace
        }],
        kwargs: {}
      });

      return {
        id: metafieldId,
        partner_id: metafieldData.partner_id!,
        namespace: metafieldData.namespace!,
        key: metafieldData.key!,
        value: metafieldData.value!,
        description: metafieldData.description
      };
    } catch (error) {
      console.error('Failed to update Odoo customer metafield:', error);
      throw error;
    }
  }

  async getCustomerMetafieldByKey(customerId: string, namespace: string, key: string): Promise<OdooCustomerMetafield | undefined> {
    try {
      const response = await this.request('/web/dataset/call_kw/ir.model.data/search_read', 'POST', {
        model: 'ir.model.data',
        method: 'search_read',
        args: [[
          ['model', '=', 'res.partner'],
          ['res_id', '=', parseInt(customerId)],
          ['module', '=', namespace],
          ['name', '=', key]
        ]],
        kwargs: {
          fields: ['id', 'name', 'module', 'res_id'],
          limit: 1
        }
      });

      const result = response.result?.[0];
      if (!result) return undefined;

      return {
        id: result.id.toString(),
        partner_id: result.res_id,
        namespace: result.module,
        key: result.name,
        value: `${result.module}.${result.name}`,
        description: `External ID: ${result.name}`
      };
    } catch (error) {
      console.error('Failed to get Odoo customer metafield by key:', error);
      throw error;
    }
  }

  async deleteCustomerMetafield(metafieldId: string): Promise<void> {
    try {
      await this.request('/web/dataset/call_kw/ir.model.data/unlink', 'POST', {
        model: 'ir.model.data',
        method: 'unlink',
        args: [[parseInt(metafieldId)]]
      });
    } catch (error) {
      console.error('Failed to delete Odoo customer metafield:', error);
      throw error;
    }
  }

  // SRS: Additional methods needed for product attributes
  async getProductAttributeByName(name: string): Promise<OdooProductAttribute | null> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.attribute/search_read', 'POST', {
        model: 'product.attribute',
        method: 'search_read',
        args: [[['name', '=', name]]],
        kwargs: {
          fields: ['id', 'name', 'create_variant', 'display_type', 'sequence'],
          limit: 1
        }
      });
      return response.result && response.result.length > 0 ? response.result[0] : null;
    } catch (error) {
      console.error('Failed to get Odoo product attribute by name:', error);
      throw error;
    }
  }

  async getProductAttributeValueByName(attributeId: number, name: string): Promise<OdooProductAttributeValue | null> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.attribute.value/search_read', 'POST', {
        model: 'product.attribute.value',
        method: 'search_read',
        args: [[['attribute_id', '=', attributeId], ['name', '=', name]]],
        kwargs: {
          fields: ['id', 'name', 'attribute_id', 'sequence'],
          limit: 1
        }
      });
      return response.result && response.result.length > 0 ? response.result[0] : null;
    } catch (error) {
      console.error('Failed to get Odoo product attribute value by name:', error);
      throw error;
    }
  }

  async createProductTemplateAttributeLine(lineData: any): Promise<any> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.template.attribute.line/create', 'POST', {
        model: 'product.template.attribute.line',
        method: 'create',
        args: [lineData],
        kwargs: {}
      });
      return response.result;
    } catch (error) {
      console.error('Failed to create Odoo product template attribute line:', error);
      throw error;
    }
  }

  async getProductTemplateAttributeLine(templateId: number, attributeId: number): Promise<any | null> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.template.attribute.line/search_read', 'POST', {
        model: 'product.template.attribute.line',
        method: 'search_read',
        args: [[['product_tmpl_id', '=', templateId], ['attribute_id', '=', attributeId]]],
        kwargs: {
          fields: ['id', 'product_tmpl_id', 'attribute_id', 'value_ids'],
          limit: 1
        }
      });
      return response.result && response.result.length > 0 ? response.result[0] : null;
    } catch (error) {
      console.error('Failed to get Odoo product template attribute line:', error);
      throw error;
    }
  }

  async updateProductTemplateAttributeLine(lineId: number, lineData: any): Promise<any> {
    try {
      const response = await this.request('/web/dataset/call_kw/product.template.attribute.line/write', 'POST', {
        model: 'product.template.attribute.line',
        method: 'write',
        args: [[lineId], lineData],
        kwargs: {}
      });
      return response.result;
    } catch (error) {
      console.error('Failed to update Odoo product template attribute line:', error);
      throw error;
    }
  }

  // Helper methods for createOrUpdateProduct
  private async findExistingProduct(shopifyProduct: any, variant: any): Promise<any> {
    // Try to find by Shopify ID first
    try {
      const template = await this.getProductTemplateByShopifyId(shopifyProduct.id);
      if (template) {
        const variants = await this.request('/web/dataset/call_kw/product.product/search_read', 'POST', {
          model: 'product.product',
          method: 'search_read',
          args: [[['product_tmpl_id', '=', template.id]]],
          kwargs: { fields: ['id'], limit: 1 }
        });
        if (variants.result?.length > 0) {
          return variants.result[0];
        }
      }
    } catch (error) {
      console.warn(`Shopify ID lookup failed for ${shopifyProduct.id}:`, error);
    }

    // Fallback to SKU search if variant exists
    if (variant?.sku) {
      try {
        const response = await this.request('/web/dataset/call_kw/product.product/search_read', 'POST', {
          model: 'product.product',
          method: 'search_read',
          args: [[['default_code', '=', variant.sku]]],
          kwargs: { fields: ['id'], limit: 1 }
        });
        if (response.result?.length > 0) {
          return response.result[0];
        }
      } catch (error) {
        console.warn(`SKU lookup failed for ${variant.sku}:`, error);
      }
    }

    return null;
  }

  private prepareProductData(shopifyProduct: any, variant: any): any {
    const productName = shopifyProduct.title || `Shopify Product ${shopifyProduct.id}`;

    console.log('VARIANT DATA', variant);
    return {
      name: productName,
      default_code: variant?.sku || `SHOPIFY_${shopifyProduct.id}`,
      list_price: variant ? parseFloat(variant.price || '0') : 0,
      ...(variant?.barcode && { barcode: variant.barcode }),
      x_shopify_product_id: shopifyProduct.id,
    };
  }

  private async normalizeProductResponse(responseResult: any, productData: any): Promise<OdooProduct> {
    if (!responseResult) {
      throw new Error('Invalid response from Odoo update operation');
    }

    // Fetch complete product data
    try {
      return await this.getProductById(responseResult);
    } catch (error) {
      console.warn('Failed to fetch updated product data:', error);
      // Return basic info if fetch fails
      return {
        id: responseResult.toString(),
        product_tmpl_id: 0,
        name: productData.name,
        default_code: productData.default_code,
        list_price: productData.list_price,
        standard_price: productData.list_price,
        barcode: productData.barcode,
        qty_available: 0,
        active: true,
      } as OdooProduct;
    }
  }

  private async getProductById(productId: number): Promise<OdooProduct> {
    const response = await this.request('/web/dataset/call_kw/product.product/search_read', 'POST', {
      model: 'product.product',
      method: 'search_read',
      args: [[['id', '=', productId]]],
      kwargs: {
        fields: ['id', 'product_tmpl_id', 'name', 'default_code', 'list_price', 'barcode'],
        limit: 1
      }
    });

    if (!response.result?.[0]) {
      throw new Error(`Product ${productId} not found after creation/update`);
    }

    const product = response.result[0];
    const templateId = Array.isArray(product.product_tmpl_id)
      ? product.product_tmpl_id[0]
      : product.product_tmpl_id;

    return {
      id: product.id.toString(),
      product_tmpl_id: templateId,
      name: product.name,
      default_code: product.default_code,
      list_price: product.list_price || 0,
      standard_price: product.list_price || 0,
      barcode: product.barcode,
      qty_available: 0,
      active: true,
    };
  }
}

export const odooService = new OdooService();
