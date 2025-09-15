interface OdooOrder {
  id: string;
  name: string;
  partner_id: string;
  date_order: string;
  amount_total: number;
  x_shopify_id?: string;
}

interface OdooProduct {
  id: string;
  name: string;
  default_code: string; // SKU
  list_price: number;
  barcode?: string;
  qty_available: number;
}

interface OdooCustomer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  x_shopify_customer_id?: string;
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
      const response = await this.request('/web/dataset/call_kw/sale.order/create', 'POST', {
        model: 'sale.order',
        method: 'create',
        args: [{
          name: shopifyOrder.name || shopifyOrder.order_number,
          x_shopify_id: shopifyOrder.id,
          date_order: shopifyOrder.created_at,
          amount_total: parseFloat(shopifyOrder.total_price || '0'),
          // Add more field mappings as needed
        }]
      });
      
      return response.result;
    } catch (error) {
      console.error('Failed to create Odoo order:', error);
      throw error;
    }
  }

  async updateOrder(odooOrderId: string, shopifyOrder: any): Promise<OdooOrder> {
    try {
      const response = await this.request('/web/dataset/call_kw/sale.order/write', 'POST', {
        model: 'sale.order',
        method: 'write',
        args: [[parseInt(odooOrderId)], {
          x_shopify_id: shopifyOrder.id,
          date_order: shopifyOrder.updated_at,
          amount_total: parseFloat(shopifyOrder.total_price || '0'),
          // Add more field mappings as needed
        }]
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
}

export const odooService = new OdooService();
