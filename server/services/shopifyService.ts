interface ShopifyOrder {
  id: string;
  name: string;
  order_number: string;
  created_at: string;
  updated_at: string;
  total_price: string;
  customer: any;
  line_items: any[];
}

interface ShopifyProduct {
  id: string;
  title: string;
  handle: string;
  product_type: string;
  tags: string;
  variants: ShopifyVariant[];
}

interface ShopifyVariant {
  id: string;
  product_id: string;
  title: string;
  price: string;
  sku: string;
  barcode: string;
  inventory_quantity: number;
}

interface ShopifyCustomer {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  created_at: string;
  updated_at: string;
}

class ShopifyService {
  private baseUrl: string;
  private accessToken: string;
  private apiVersion: string;

  constructor() {
    this.baseUrl = process.env.SHOPIFY_SHOP_URL || 'https://example.myshopify.com';
    this.accessToken = process.env.SHOPIFY_ACCESS_TOKEN || '';
    this.apiVersion = process.env.SHOPIFY_API_VERSION || '2023-10';
  }

  // Test connection to Shopify store
  async testConnection(): Promise<{ success: boolean; message: string }> {
    try {
      // Test connection by fetching shop info
      const shopInfo = await this.request('/shop.json');
      
      if (shopInfo.shop) {
        return {
          success: true,
          message: `Successfully connected to Shopify store: ${shopInfo.shop.name} (${shopInfo.shop.domain})`
        };
      } else {
        throw new Error("Failed to retrieve shop information");
      }
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Unknown connection error'
      };
    }
  }

  // Update connection configuration
  updateConfig(config: { shopUrl?: string; accessToken?: string; apiVersion?: string }) {
    if (config.shopUrl) this.baseUrl = config.shopUrl;
    if (config.accessToken) this.accessToken = config.accessToken;
    if (config.apiVersion) this.apiVersion = config.apiVersion;
  }

  private async request(endpoint: string, method: string = 'GET', data?: any): Promise<any> {
    const url = `${this.baseUrl}/admin/api/${this.apiVersion}${endpoint}`;
    
    try {
      const response = await fetch(url, {
        method,
        headers: {
          'X-Shopify-Access-Token': this.accessToken,
          'Content-Type': 'application/json',
        },
        body: data ? JSON.stringify(data) : undefined,
      });

      if (!response.ok) {
        throw new Error(`Shopify API error: ${response.status} ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error(`Shopify API request failed: ${method} ${endpoint}`, error);
      throw error;
    }
  }

  private async graphqlRequest(query: string, variables?: any): Promise<any> {
    const url = `${this.baseUrl}/admin/api/${this.apiVersion}/graphql.json`;
    
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'X-Shopify-Access-Token': this.accessToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query, variables }),
      });

      if (!response.ok) {
        throw new Error(`Shopify GraphQL error: ${response.status} ${response.statusText}`);
      }

      const result = await response.json();
      
      if (result.errors) {
        throw new Error(`GraphQL errors: ${JSON.stringify(result.errors)}`);
      }

      return result.data;
    } catch (error) {
      console.error('Shopify GraphQL request failed:', error);
      throw error;
    }
  }

  async getOrders(limit: number = 250): Promise<ShopifyOrder[]> {
    try {
      const response = await this.request(`/orders.json?limit=${limit}&status=any`);
      return response.orders || [];
    } catch (error) {
      console.error('Failed to get Shopify orders:', error);
      throw error;
    }
  }

  async getProducts(limit: number = 250): Promise<ShopifyProduct[]> {
    try {
      const response = await this.request(`/products.json?limit=${limit}`);
      return response.products || [];
    } catch (error) {
      console.error('Failed to get Shopify products:', error);
      throw error;
    }
  }

  async createOrUpdateProduct(odooProduct: any): Promise<ShopifyProduct> {
    try {
      // First, try to find existing product by SKU
      const existingProducts = await this.request(`/products.json?handle=${odooProduct.default_code}`);
      
      const productData = {
        title: odooProduct.name,
        product_type: 'Default',
        variants: [{
          sku: odooProduct.default_code,
          price: odooProduct.list_price.toString(),
          barcode: odooProduct.barcode,
          inventory_quantity: odooProduct.qty_available || 0,
        }]
      };

      if (existingProducts.products && existingProducts.products.length > 0) {
        // Update existing product
        const productId = existingProducts.products[0].id;
        const response = await this.request(`/products/${productId}.json`, 'PUT', {
          product: productData
        });
        return response.product;
      } else {
        // Create new product
        const response = await this.request('/products.json', 'POST', {
          product: productData
        });
        return response.product;
      }
    } catch (error) {
      console.error('Failed to create/update Shopify product:', error);
      throw error;
    }
  }

  async updateInventoryLevel(sku: string, quantity: number): Promise<void> {
    try {
      // First, find the variant by SKU
      const products = await this.request(`/products.json?fields=id,variants`);
      
      let variantId: string | null = null;
      
      for (const product of products.products || []) {
        for (const variant of product.variants || []) {
          if (variant.sku === sku) {
            variantId = variant.id;
            break;
          }
        }
        if (variantId) break;
      }

      if (!variantId) {
        throw new Error(`Variant with SKU ${sku} not found`);
      }

      // Update inventory level using GraphQL
      const mutation = `
        mutation inventoryAdjustQuantity($input: InventoryAdjustQuantityInput!) {
          inventoryAdjustQuantity(input: $input) {
            inventoryLevel {
              id
              available
            }
            userErrors {
              field
              message
            }
          }
        }
      `;

      const variables = {
        input: {
          inventoryLevelId: `gid://shopify/InventoryLevel/${variantId}`,
          availableDelta: quantity
        }
      };

      await this.graphqlRequest(mutation, variables);
    } catch (error) {
      console.error('Failed to update Shopify inventory level:', error);
      throw error;
    }
  }

  async getCustomers(limit: number = 250): Promise<ShopifyCustomer[]> {
    try {
      const response = await this.request(`/customers.json?limit=${limit}`);
      return response.customers || [];
    } catch (error) {
      console.error('Failed to get Shopify customers:', error);
      throw error;
    }
  }

  async updateProductPrice(sku: string, price: number): Promise<void> {
    try {
      // Find the variant by SKU
      const products = await this.request(`/products.json?fields=id,variants`);
      
      let variantId: string | null = null;
      
      for (const product of products.products || []) {
        for (const variant of product.variants || []) {
          if (variant.sku === sku) {
            variantId = variant.id;
            break;
          }
        }
        if (variantId) break;
      }

      if (!variantId) {
        throw new Error(`Variant with SKU ${sku} not found`);
      }

      // Update price using GraphQL
      const mutation = `
        mutation productVariantUpdate($input: ProductVariantInput!) {
          productVariantUpdate(input: $input) {
            productVariant {
              id
              price
            }
            userErrors {
              field
              message
            }
          }
        }
      `;

      const variables = {
        input: {
          id: `gid://shopify/ProductVariant/${variantId}`,
          price: price.toString()
        }
      };

      await this.graphqlRequest(mutation, variables);
    } catch (error) {
      console.error('Failed to update Shopify product price:', error);
      throw error;
    }
  }

  async createWebhook(topic: string, address: string): Promise<any> {
    try {
      const response = await this.request('/webhooks.json', 'POST', {
        webhook: {
          topic,
          address,
          format: 'json'
        }
      });
      return response.webhook;
    } catch (error) {
      console.error('Failed to create Shopify webhook:', error);
      throw error;
    }
  }

  async getWebhooks(): Promise<any[]> {
    try {
      const response = await this.request('/webhooks.json');
      return response.webhooks || [];
    } catch (error) {
      console.error('Failed to get Shopify webhooks:', error);
      throw error;
    }
  }
}

export const shopifyService = new ShopifyService();
