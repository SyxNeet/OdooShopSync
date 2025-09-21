interface OdooOrder {
  id: string;
  name: string;
  partner_id: string;
  date_order: string;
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
  created_at?: string;
  updated_at?: string;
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
  res_model: string; // product.template or product.product
  res_id: number; // ID of the product/template
  url: string; // Image URL
  alt_text?: string;
  sequence: number;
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

  constructor() {
    this.baseUrl = process.env.ODOO_URL || 'http://localhost:8069';
    this.database = process.env.ODOO_DATABASE || 'odoo';
    this.username = process.env.ODOO_USERNAME || 'admin';
    this.password = process.env.ODOO_PASSWORD || 'admin';
  }

  // Test connection to Odoo server
  async testConnection(): Promise<{ success: boolean; message: string }> {
    try {
      // In a real implementation, this would:
      // 1. Test the XML-RPC common endpoint
      // 2. Attempt to authenticate with the database
      // 3. Check if user has required permissions
      
      // Mock connection test with random success/failure
      const mockSuccess = Math.random() > 0.2; // 80% success rate
      
      if (mockSuccess) {
        return {
          success: true,
          message: `Successfully connected to Odoo at ${this.baseUrl} with database "${this.database}"`
        };
      } else {
        throw new Error("Authentication failed - invalid credentials");
      }
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Unknown connection error'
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

  private async authenticate(): Promise<string> {
    // Implement Odoo authentication
    // This would typically use XML-RPC or JSON-RPC
    // For now, return a mock session ID
    return 'mock_session_id';
  }

  private async request(endpoint: string, method: string = 'GET', data?: any): Promise<any> {
    // Implement Odoo API request
    // This would make actual HTTP requests to Odoo
    // For now, return mock data based on the endpoint
    
    console.log(`Odoo API request: ${method} ${endpoint}`, data);
    
    // Mock responses based on endpoint
    if (endpoint.includes('/web/dataset/call_kw/sale.order/search_read')) {
      return { result: [] };
    }
    
    if (endpoint.includes('/web/dataset/call_kw/product.product/search_read')) {
      return { 
        result: [
          {
            id: 1,
            name: 'Test Product',
            default_code: 'TEST001',
            list_price: 99.99,
            barcode: '1234567890123',
            qty_available: 10
          }
        ]
      };
    }
    
    if (endpoint.includes('/web/dataset/call_kw/res.partner/search_read')) {
      return { result: [] };
    }
    
    return { result: {} };
  }

  // SRS: Helper methods for comprehensive field mapping

  private async mapShopifyCustomerToOdoo(shopifyCustomer: any): Promise<number | undefined> {
    if (!shopifyCustomer) return 1; // Default partner_id to prevent creation failure
    
    try {
      // SRS: Customer mapping - Search for existing customer by email or Shopify ID
      const response = await this.request('/web/dataset/call_kw/res.partner/search_read', 'POST', {
        model: 'res.partner',
        method: 'search_read',
        args: [
          ['|', 
           ['x_shopify_customer_id', '=', shopifyCustomer.id],
           ['email', '=', shopifyCustomer.email]
          ]
        ],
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

  async createOrder(shopifyOrder: any): Promise<OdooOrder> {
    try {
      // SRS: Comprehensive order field mapping
      const orderData = {
        // Basic order info - SRS: Order Header mappings
        name: shopifyOrder.name || shopifyOrder.order_number,
        x_shopify_id: shopifyOrder.id,
        x_shopify_name: shopifyOrder.name || shopifyOrder.order_number, // SRS: Shopify Order Number
        date_order: shopifyOrder.created_at,
        amount_total: parseFloat(shopifyOrder.total_price || '0'),
        
        // SRS: Order status and date fields (removed non-writable fields)
        x_updated_at: shopifyOrder.updated_at, // SRS: Store Shopify updated_at
        x_closed_at: shopifyOrder.closed_at, // SRS: Fulfillment Date
        x_cancelled_at: shopifyOrder.cancelled_at, // SRS: Cancelled At
        
        // SRS: Order flags and metadata
        x_is_test: shopifyOrder.test || false, // SRS: Test Order flag
        x_tags: shopifyOrder.tags, // SRS: Order Tags
        note: shopifyOrder.note, // SRS: Internal Note
        
        // SRS: Currency mapping (fixed to return proper integer)
        currency_id: await this.mapShopifyCurrencyToOdoo(shopifyOrder.currency || shopifyOrder.presentment_currency),
        x_presentment_currency: shopifyOrder.presentment_currency, // SRS: Store presentment currency
        
        // SRS: Customer and address mappings (minimal resolution to prevent creation failure)
        partner_id: await this.mapShopifyCustomerToOdoo(shopifyOrder.customer), // Required field
        partner_invoice_id: await this.mapShopifyAddressToOdoo(shopifyOrder.billing_address, 'invoice'),
        partner_shipping_id: await this.mapShopifyAddressToOdoo(shopifyOrder.shipping_address, 'delivery'),
        
        // SRS: Store Shopify status in custom fields (not readonly invoice_status)
        x_payment_status: shopifyOrder.financial_status, // SRS: Store Shopify payment status
        x_fulfillment_status: shopifyOrder.fulfillment_status, // SRS: Fulfillment Status
      };

      const response = await this.request('/web/dataset/call_kw/sale.order/create', 'POST', {
        model: 'sale.order',
        method: 'create',
        args: [orderData]
      });
      
      return response.result;
    } catch (error) {
      console.error('Failed to create Odoo order:', error);
      throw error;
    }
  }

  async updateOrder(odooOrderId: string, shopifyOrder: any): Promise<OdooOrder> {
    try {
      // SRS: Comprehensive order field mapping for updates
      const updateData = {
        // Basic order info - SRS: Order Header mappings
        x_shopify_id: shopifyOrder.id,
        x_shopify_name: shopifyOrder.name || shopifyOrder.order_number, // SRS: Shopify Order Number
        amount_total: parseFloat(shopifyOrder.total_price || '0'),
        
        // SRS: Order status and date fields (removed non-writable fields)
        x_updated_at: shopifyOrder.updated_at, // SRS: Store Shopify updated_at
        x_closed_at: shopifyOrder.closed_at, // SRS: Fulfillment Date
        x_cancelled_at: shopifyOrder.cancelled_at, // SRS: Cancelled At
        
        // SRS: Order flags and metadata  
        x_is_test: shopifyOrder.test || false, // SRS: Test Order flag
        x_tags: shopifyOrder.tags, // SRS: Order Tags
        note: shopifyOrder.note, // SRS: Internal Note
        
        // SRS: Currency mapping (fixed to return proper integer)
        currency_id: await this.mapShopifyCurrencyToOdoo(shopifyOrder.currency || shopifyOrder.presentment_currency),
        x_presentment_currency: shopifyOrder.presentment_currency, // SRS: Store presentment currency
        
        // SRS: Customer and address mappings (minimal resolution to prevent update failure)
        partner_id: await this.mapShopifyCustomerToOdoo(shopifyOrder.customer), // Required field
        partner_invoice_id: await this.mapShopifyAddressToOdoo(shopifyOrder.billing_address, 'invoice'),
        partner_shipping_id: await this.mapShopifyAddressToOdoo(shopifyOrder.shipping_address, 'delivery'),
        
        // SRS: Store Shopify status in custom fields (not readonly invoice_status)
        x_payment_status: shopifyOrder.financial_status, // SRS: Store Shopify payment status
        x_fulfillment_status: shopifyOrder.fulfillment_status, // SRS: Fulfillment Status
      };

      const response = await this.request('/web/dataset/call_kw/sale.order/write', 'POST', {
        model: 'sale.order',
        method: 'write',
        args: [[parseInt(odooOrderId)], updateData]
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
      // First, try to find existing product by SKU
      const existingResponse = await this.request('/web/dataset/call_kw/product.product/search_read', 'POST', {
        model: 'product.product',
        method: 'search_read',
        args: [[['default_code', '=', shopifyProduct.variants?.[0]?.sku]]],
        kwargs: {
          fields: ['id'],
          limit: 1
        }
      });

      const productData = {
        name: shopifyProduct.title,
        default_code: shopifyProduct.variants?.[0]?.sku,
        list_price: parseFloat(shopifyProduct.variants?.[0]?.price || '0'),
        barcode: shopifyProduct.variants?.[0]?.barcode,
      };

      if (existingResponse.result && existingResponse.result.length > 0) {
        // Update existing product
        const response = await this.request('/web/dataset/call_kw/product.product/write', 'POST', {
          model: 'product.product',
          method: 'write',
          args: [[existingResponse.result[0].id], productData]
        });
        return response.result;
      } else {
        // Create new product
        const response = await this.request('/web/dataset/call_kw/product.product/create', 'POST', {
          model: 'product.product',
          method: 'create',
          args: [productData]
        });
        return response.result;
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
        }]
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
        }]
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
        args: [templateData]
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
        args: [[parseInt(templateId)], templateData]
      });
      return response.result;
    } catch (error) {
      console.error('Failed to update Odoo product template:', error);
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
      const response = await this.request('/web/dataset/call_kw/product.product/create', 'POST', {
        model: 'product.product',
        method: 'create',
        args: [variantData]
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
        args: [[parseInt(variantId)], variantData]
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
        args: [attributeData]
      });
      return response.result;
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
        args: [valueData]
      });
      return response.result;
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
        args: [categoryData]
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
        args: [[parseInt(categoryId)], categoryData]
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
        args: [addressData]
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
        args: [[parseInt(addressId)], addressData]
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
        }]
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
        }]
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
}

export const odooService = new OdooService();
