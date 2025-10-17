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

// SRS: Enhanced product interface for comprehensive synchronization
interface ShopifyProduct {
  id: string;
  title: string;
  handle: string;
  product_type: string;
  vendor: string;
  tags: string;
  status: string; // active, archived, draft
  body_html: string;
  variants: ShopifyVariant[];
  images: ShopifyProductImage[];
  options: ShopifyProductOption[]; // Product attributes like Color, Size
  created_at: string;
  updated_at: string;
}

// SRS: Enhanced variant interface with comprehensive attributes
interface ShopifyVariant {
  id: string;
  product_id: string;
  title: string;
  price: string;
  compare_at_price?: string;
  sku: string;
  barcode?: string;
  inventory_quantity: number;
  inventory_policy: string; // deny, continue
  fulfillment_service: string; // manual, automatic
  inventory_management?: string; // shopify, null
  option1?: string; // First attribute value (e.g., "Red")
  option2?: string; // Second attribute value (e.g., "Large")
  option3?: string; // Third attribute value (e.g., "Cotton")
  weight?: number;
  weight_unit: string; // kg, g, lb, oz
  requires_shipping: boolean;
  taxable: boolean;
  position: number;
  created_at: string;
  updated_at: string;
  // grams: string;
}

// SRS: Product images for comprehensive image synchronization
interface ShopifyProductImage {
  id: string;
  product_id: string;
  src: string;
  alt?: string;
  position: number;
  width?: number;
  height?: number;
  created_at: string;
  updated_at: string;
}

// SRS: Product options/attributes (Color, Size, Material, etc.)
interface ShopifyProductOption {
  id: string;
  product_id: string;
  name: string; // "Color", "Size", "Material"
  position: number;
  values: string[]; // ["Red", "Blue", "Green"] or ["Small", "Medium", "Large"]
}

// SRS: Collections for category synchronization
interface ShopifyCollection {
  id: string;
  title: string;
  handle: string;
  description?: string;
  published_at?: string;
  sort_order: string;
  template_suffix?: string;
  products_count: number;
  collection_type: string; // smart, custom
  published_scope: string;
  created_at: string;
  updated_at: string;
}

// SRS: Enhanced customer interface with addresses and metafields
interface ShopifyCustomer {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  created_at: string;
  updated_at: string;
  default_address?: ShopifyCustomerAddress;
  addresses?: ShopifyCustomerAddress[];
  accepts_marketing: boolean;
  orders_count: number;
  state: string; // enabled, disabled, invited, declined
  total_spent: string;
  last_order_id?: string;
  note?: string;
  verified_email: boolean;
  multipass_identifier?: string;
  tax_exempt: boolean;
  tags: string;
  last_order_name?: string;
  currency: string;
  accepts_marketing_updated_at?: string;
  marketing_opt_in_level?: string;
  tax_exemptions?: string[];
  email_marketing_consent?: {
    state: string;
    opt_in_level: string;
    consent_updated_at?: string;
  };
  sms_marketing_consent?: {
    state: string;
    opt_in_level: string;
    consent_updated_at?: string;
    consent_collected_from: string;
  };
}

// SRS: Customer address interface
interface ShopifyCustomerAddress {
  id: string;
  customer_id: string;
  first_name: string;
  last_name: string;
  company?: string;
  address1: string;
  address2?: string;
  city: string;
  province: string;
  country: string;
  zip: string;
  phone?: string;
  name: string;
  province_code: string;
  country_code: string;
  country_name: string;
  default: boolean;
}

// SRS: Customer metafield interface for odoo.external_id and other metafields
interface ShopifyCustomerMetafield {
  id: string;
  namespace: string;
  key: string;
  value: string;
  value_type: string;
  description?: string;
  owner_id: string;
  owner_resource: string;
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

  // SRS: Enhanced product methods for comprehensive synchronization
  async getProductWithFullDetails(productId: string): Promise<ShopifyProduct> {
    try {
      const response = await this.request(`/products/${productId}.json`);
      return response.product;
    } catch (error) {
      console.error('Failed to get Shopify product with full details:', error);
      throw error;
    }
  }

  async createProductWithVariants(productData: Partial<ShopifyProduct>): Promise<ShopifyProduct> {
    try {
      const response = await this.request('/products.json', 'POST', {
        product: productData
      });
      return response.product;
    } catch (error) {
      console.error('Failed to create Shopify product with variants:', error);
      throw error;
    }
  }

  async updateProductWithVariants(productId: string, productData: Partial<ShopifyProduct>): Promise<ShopifyProduct> {
    try {
      const response = await this.request(`/products/${productId}.json`, 'PUT', {
        product: productData
      });
      return response.product;
    } catch (error) {
      console.error('Failed to update Shopify product with variants:', error);
      throw error;
    }
  }

  // SRS: Product variant methods for comprehensive variant synchronization
  async getVariants(productId: string): Promise<ShopifyVariant[]> {
    try {
      const response = await this.request(`/products/${productId}/variants.json`);
      return response.variants || [];
    } catch (error) {
      console.error('Failed to get Shopify variants:', error);
      throw error;
    }
  }

  async getVariant(variantId: string): Promise<ShopifyVariant> {
    try {
      const response = await this.request(`/variants/${variantId}.json`);
      return response.variant;
    } catch (error) {
      console.error('Failed to get Shopify variant:', error);
      throw error;
    }
  }

  async createVariant(productId: string, variantData: Partial<ShopifyVariant>): Promise<ShopifyVariant> {
    try {
      const response = await this.request(`/products/${productId}/variants.json`, 'POST', {
        variant: variantData
      });
      return response.variant;
    } catch (error) {
      console.error('Failed to create Shopify variant:', error);
      throw error;
    }
  }

  async updateVariant(variantId: string, variantData: Partial<ShopifyVariant>): Promise<ShopifyVariant> {
    try {
      const response = await this.request(`/variants/${variantId}.json`, 'PUT', {
        variant: variantData
      });
      return response.variant;
    } catch (error) {
      console.error('Failed to update Shopify variant:', error);
      throw error;
    }
  }

  async deleteVariant(variantId: string): Promise<void> {
    try {
      await this.request(`/variants/${variantId}.json`, 'DELETE');
    } catch (error) {
      console.error('Failed to delete Shopify variant:', error);
      throw error;
    }
  }

  // SRS: Product image methods for comprehensive image synchronization
  async getProductImages(productId: string): Promise<ShopifyProductImage[]> {
    try {
      const response = await this.request(`/products/${productId}/images.json`);
      return response.images || [];
    } catch (error) {
      console.error('Failed to get Shopify product images:', error);
      throw error;
    }
  }

  async createProductImage(productId: string, imageData: Partial<ShopifyProductImage>): Promise<ShopifyProductImage> {
    try {
      const response = await this.request(`/products/${productId}/images.json`, 'POST', {
        image: imageData
      });
      return response.image;
    } catch (error) {
      console.error('Failed to create Shopify product image:', error);
      throw error;
    }
  }

  async updateProductImage(productId: string, imageId: string, imageData: Partial<ShopifyProductImage>): Promise<ShopifyProductImage> {
    try {
      const response = await this.request(`/products/${productId}/images/${imageId}.json`, 'PUT', {
        image: imageData
      });
      return response.image;
    } catch (error) {
      console.error('Failed to update Shopify product image:', error);
      throw error;
    }
  }

  async deleteProductImage(productId: string, imageId: string): Promise<void> {
    try {
      await this.request(`/products/${productId}/images/${imageId}.json`, 'DELETE');
    } catch (error) {
      console.error('Failed to delete Shopify product image:', error);
      throw error;
    }
  }

  // SRS: Collection methods for comprehensive category synchronization
  async getCollections(limit: number = 250): Promise<ShopifyCollection[]> {
    try {
      const response = await this.request(`/collections.json?limit=${limit}`);
      return response.collections || [];
    } catch (error) {
      console.error('Failed to get Shopify collections:', error);
      throw error;
    }
  }

  async getCollection(collectionId: string): Promise<ShopifyCollection> {
    try {
      const response = await this.request(`/collections/${collectionId}.json`);
      return response.collection;
    } catch (error) {
      console.error('Failed to get Shopify collection:', error);
      throw error;
    }
  }

  async createCollection(collectionData: Partial<ShopifyCollection>): Promise<ShopifyCollection> {
    try {
      const response = await this.request('/collections.json', 'POST', {
        collection: collectionData
      });
      return response.collection;
    } catch (error) {
      console.error('Failed to create Shopify collection:', error);
      throw error;
    }
  }

  async updateCollection(collectionId: string, collectionData: Partial<ShopifyCollection>): Promise<ShopifyCollection> {
    try {
      const response = await this.request(`/collections/${collectionId}.json`, 'PUT', {
        collection: collectionData
      });
      return response.collection;
    } catch (error) {
      console.error('Failed to update Shopify collection:', error);
      throw error;
    }
  }

  async deleteCollection(collectionId: string): Promise<void> {
    try {
      await this.request(`/collections/${collectionId}.json`, 'DELETE');
    } catch (error) {
      console.error('Failed to delete Shopify collection:', error);
      throw error;
    }
  }

  // SRS: Collection product management
  async addProductToCollection(collectionId: string, productId: string): Promise<void> {
    try {
      await this.request(`/collections/${collectionId}/products.json`, 'POST', {
        product_id: productId
      });
    } catch (error) {
      console.error('Failed to add product to Shopify collection:', error);
      throw error;
    }
  }

  async removeProductFromCollection(collectionId: string, productId: string): Promise<void> {
    try {
      await this.request(`/collections/${collectionId}/products/${productId}.json`, 'DELETE');
    } catch (error) {
      console.error('Failed to remove product from Shopify collection:', error);
      throw error;
    }
  }

  async getCollectionProducts(collectionId: string, limit: number = 250): Promise<ShopifyProduct[]> {
    try {
      const response = await this.request(`/collections/${collectionId}/products.json?limit=${limit}`);
      return response.products || [];
    } catch (error) {
      console.error('Failed to get Shopify collection products:', error);
      throw error;
    }
  }

  // SRS: Customer address methods for comprehensive address synchronization
  async getCustomerAddresses(customerId: string): Promise<ShopifyCustomerAddress[]> {
    try {
      const response = await this.request(`/customers/${customerId}/addresses.json`);
      return response.addresses || [];
    } catch (error) {
      console.error('Failed to get Shopify customer addresses:', error);
      throw error;
    }
  }

  async getCustomerAddress(customerId: string, addressId: string): Promise<ShopifyCustomerAddress> {
    try {
      const response = await this.request(`/customers/${customerId}/addresses/${addressId}.json`);
      return response.address;
    } catch (error) {
      console.error('Failed to get Shopify customer address:', error);
      throw error;
    }
  }

  async createCustomerAddress(customerId: string, addressData: Partial<ShopifyCustomerAddress>): Promise<ShopifyCustomerAddress> {
    try {
      const response = await this.request(`/customers/${customerId}/addresses.json`, 'POST', {
        address: addressData
      });
      return response.address;
    } catch (error) {
      console.error('Failed to create Shopify customer address:', error);
      throw error;
    }
  }

  async updateCustomerAddress(customerId: string, addressId: string, addressData: Partial<ShopifyCustomerAddress>): Promise<ShopifyCustomerAddress> {
    try {
      const response = await this.request(`/customers/${customerId}/addresses/${addressId}.json`, 'PUT', {
        address: addressData
      });
      return response.address;
    } catch (error) {
      console.error('Failed to update Shopify customer address:', error);
      throw error;
    }
  }

  async deleteCustomerAddress(customerId: string, addressId: string): Promise<void> {
    try {
      await this.request(`/customers/${customerId}/addresses/${addressId}.json`, 'DELETE');
    } catch (error) {
      console.error('Failed to delete Shopify customer address:', error);
      throw error;
    }
  }

  async setDefaultCustomerAddress(customerId: string, addressId: string): Promise<void> {
    try {
      await this.request(`/customers/${customerId}/addresses/${addressId}/default.json`, 'PUT');
    } catch (error) {
      console.error('Failed to set default Shopify customer address:', error);
      throw error;
    }
  }

  // SRS: Customer metafield methods for odoo.external_id and other metafields
  async getCustomerMetafields(customerId: string): Promise<ShopifyCustomerMetafield[]> {
    try {
      const response = await this.request(`/customers/${customerId}/metafields.json`);
      return response.metafields || [];
    } catch (error) {
      console.error('Failed to get Shopify customer metafields:', error);
      throw error;
    }
  }

  async getCustomerMetafield(customerId: string, metafieldId: string): Promise<ShopifyCustomerMetafield> {
    try {
      const response = await this.request(`/customers/${customerId}/metafields/${metafieldId}.json`);
      return response.metafield;
    } catch (error) {
      console.error('Failed to get Shopify customer metafield:', error);
      throw error;
    }
  }

  async createCustomerMetafield(customerId: string, metafieldData: Partial<ShopifyCustomerMetafield>): Promise<ShopifyCustomerMetafield> {
    try {
      const response = await this.request(`/customers/${customerId}/metafields.json`, 'POST', {
        metafield: metafieldData
      });
      return response.metafield;
    } catch (error) {
      console.error('Failed to create Shopify customer metafield:', error);
      throw error;
    }
  }

  async updateCustomerMetafield(customerId: string, metafieldId: string, metafieldData: Partial<ShopifyCustomerMetafield>): Promise<ShopifyCustomerMetafield> {
    try {
      const response = await this.request(`/customers/${customerId}/metafields/${metafieldId}.json`, 'PUT', {
        metafield: metafieldData
      });
      return response.metafield;
    } catch (error) {
      console.error('Failed to update Shopify customer metafield:', error);
      throw error;
    }
  }

  async deleteCustomerMetafield(customerId: string, metafieldId: string): Promise<void> {
    try {
      await this.request(`/customers/${customerId}/metafields/${metafieldId}.json`, 'DELETE');
    } catch (error) {
      console.error('Failed to delete Shopify customer metafield:', error);
      throw error;
    }
  }

  // SRS: Find customer metafield by namespace/key for odoo.external_id mapping
  async findCustomerMetafieldByKey(customerId: string, namespace: string, key: string): Promise<ShopifyCustomerMetafield | undefined> {
    try {
      const metafields = await this.getCustomerMetafields(customerId);
      return metafields.find(mf => mf.namespace === namespace && mf.key === key);
    } catch (error) {
      console.error('Failed to find Shopify customer metafield by key:', error);
      throw error;
    }
  }
}

export const shopifyService = new ShopifyService();
