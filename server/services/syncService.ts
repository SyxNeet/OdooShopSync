import { storage } from "../storage";
import { odooService } from "./odooService";
import { shopifyService } from "./shopifyService";
import type { SyncOperation, InsertSyncOperation, InsertSyncLog } from "@shared/schema";
import * as cron from "node-cron";
import { EnhancedError, normalizeError } from "../../shared/errorTypes";
import { logError, RetryManager, CircuitBreaker } from "../utils/errorHandler";

class SyncService {
  private broadcast?: (data: any) => void;
  private cronJobs: Map<string, cron.ScheduledTask> = new Map();
  private odooCircuitBreaker = new CircuitBreaker(5, 60000); // 5 failures, 1 min reset
  private shopifyCircuitBreaker = new CircuitBreaker(5, 60000);

  setBroadcast(broadcastFn: (data: any) => void) {
    this.broadcast = broadcastFn;
  }

  // Convert minutes to cron pattern (supports 15/30 min intervals as per SRS)
  private minutesToCronPattern(minutes: number): string {
    if (minutes <= 0) return '0 0 1 1 0'; // Never run (invalid date)

    // Handle standard intervals as per SRS requirements
    if (minutes === 15) return '*/15 * * * *';  // Every 15 minutes
    if (minutes === 30) return '*/30 * * * *';  // Every 30 minutes
    if (minutes === 60) return '0 * * * *';     // Every hour
    if (minutes === 120) return '0 */2 * * *';  // Every 2 hours
    if (minutes === 360) return '0 */6 * * *';  // Every 6 hours
    if (minutes === 1440) return '0 3 * * *';  // Daily at 3 AM

    // For other intervals, use minute-based pattern
    if (minutes < 60) {
      return `*/${minutes} * * * *`;
    } else if (minutes < 1440) {
      const hours = Math.floor(minutes / 60);
      return `0 */${hours} * * *`;
    } else {
      const days = Math.floor(minutes / 1440);
      return `0 3 */${days} * *`;
    }
  }

  /**
   * Helper method: Create product in Odoo and store mapping
   */
  private async createProductWithMapping(product: any) {
    // Create or update product in Odoo
    const odooProduct = await odooService.createOrUpdateProduct(product);
    
    // Create mapping if product was successfully created
    if (odooProduct?.id) {
      await storage.createEntityMapping({
        entityType: 'products',
        odooId: odooProduct.id,
        shopifyId: product.id,
        lastSyncedAt: new Date()
      });
    }
    
    return odooProduct;
  }

  // Initialize scheduled sync tasks from database configurations
  async initializeScheduledSyncs() {
    try {
      // Clear existing scheduled tasks
      this.stopAllScheduledSyncs();

      // Get all sync configurations from database
      const configurations = await storage.getSyncConfigurations();

      // Filter enabled automatic configurations
      const enabledConfigs = configurations.filter(config =>
        config.isEnabled && config.isAutomatic && config.scheduleInterval
      );

      console.log(`Found ${enabledConfigs.length} enabled sync configurations`);

      // Schedule each enabled configuration
      for (const config of enabledConfigs) {
        await this.scheduleEntitySync(config);
      }

      // Always schedule a fallback full sync if no configurations are set
      if (enabledConfigs.length === 0) {
        console.log('No enabled sync configurations found, scheduling fallback full sync');
        this.scheduleSync('fallback-full-sync', '0 */6 * * *', async () => {
          console.log('Running fallback scheduled full sync...');
          await this.syncAll('scheduled');
        });
      }

      console.log('Scheduled sync tasks initialized from database configurations');
    } catch (error) {
      console.error('Failed to initialize scheduled syncs from database:', error);
      // Fallback to default schedules if database fails
      this.initializeFallbackSchedules();
    }
  }

  // Schedule sync for a specific entity configuration
  private async scheduleEntitySync(config: any) {
    const { entityType, scheduleInterval } = config;
    const cronPattern = this.minutesToCronPattern(scheduleInterval);
    const taskName = `${entityType}-sync`;

    console.log(`Scheduling ${entityType} sync every ${scheduleInterval} minutes (${cronPattern})`);

    this.scheduleSync(taskName, cronPattern, async () => {
      console.log(`Running scheduled ${entityType} sync...`);

      switch (entityType) {
        case 'orders':
          await this.syncOrders('scheduled');
          break;
        case 'products':
          await this.syncProducts('scheduled');
          break;
        case 'stock':
          await this.syncStock('scheduled');
          break;
        case 'customers':
          await this.syncCustomers('scheduled');
          break;
        case 'prices':
          await this.syncPrices('scheduled');
          break;
        default:
          console.warn(`Unknown entity type for sync: ${entityType}`);
      }
    });

    // Update nextSyncAt in database
    const nextSync = new Date(Date.now() + scheduleInterval * 60 * 1000);
    await storage.updateSyncConfiguration(config.id, { nextSyncAt: nextSync });
  }

  // Fallback to hard-coded schedules if database fails
  private initializeFallbackSchedules() {
    console.log('Initializing fallback sync schedules...');

    // Schedule order sync every 30 minutes (default)
    this.scheduleSync('orders-sync', '*/30 * * * *', async () => {
      console.log('Running fallback scheduled orders sync...');
      await this.syncOrders('scheduled');
    });

    // Schedule full sync every 6 hours (fallback)
    this.scheduleSync('full-sync', '0 */6 * * *', async () => {
      console.log('Running fallback scheduled full sync...');
      await this.syncAll('scheduled');
    });

    console.log('Fallback sync schedules initialized');
  }

  // Reload sync schedules when configuration changes
  async reloadSyncSchedules() {
    console.log('Reloading sync schedules from database configurations...');
    await this.initializeScheduledSyncs();
  }

  // Update a specific sync configuration and reload schedules
  async updateSyncSchedule(entityType: string, scheduleInterval: number, isAutomatic: boolean = true) {
    try {
      // Get existing configuration
      let config = await storage.getSyncConfiguration(entityType);

      if (config) {
        // Update existing configuration
        await storage.updateSyncConfiguration(config.id, {
          scheduleInterval,
          isAutomatic,
          isEnabled: true,
          updatedAt: new Date()
        });
        console.log(`Updated sync schedule for ${entityType}: ${scheduleInterval} minutes`);
      } else {
        // Create new configuration
        await storage.createSyncConfiguration({
          entityType: entityType as any,
          direction: 'bidirectional',
          scheduleInterval,
          isAutomatic,
          isEnabled: true
        });
        console.log(`Created new sync schedule for ${entityType}: ${scheduleInterval} minutes`);
      }

      // Reload all schedules to apply changes
      await this.reloadSyncSchedules();

      return true;
    } catch (error) {
      console.error(`Failed to update sync schedule for ${entityType}:`, error);
      return false;
    }
  }

  // Enable/disable sync for a specific entity
  async toggleSyncEnabled(entityType: string, enabled: boolean) {
    try {
      const config = await storage.getSyncConfiguration(entityType);

      if (config) {
        await storage.updateSyncConfiguration(config.id, {
          isEnabled: enabled,
          updatedAt: new Date()
        });
        console.log(`${enabled ? 'Enabled' : 'Disabled'} sync for ${entityType}`);

        // Reload schedules to apply changes
        await this.reloadSyncSchedules();
        return true;
      } else {
        console.warn(`No sync configuration found for ${entityType}`);
        return false;
      }
    } catch (error) {
      console.error(`Failed to toggle sync for ${entityType}:`, error);
      return false;
    }
  }

  // Schedule a specific sync task
  scheduleSync(name: string, cronPattern: string, syncFunction: () => Promise<void>) {
    // Stop existing task if it exists
    if (this.cronJobs.has(name)) {
      this.cronJobs.get(name)?.stop();
      this.cronJobs.delete(name);
    }

    // Create new scheduled task
    const task = cron.schedule(cronPattern, async () => {
      try {
        await this.broadcastUpdate({
          type: 'scheduled_sync_started',
          taskName: name,
          timestamp: new Date()
        });

        await syncFunction();

        await this.broadcastUpdate({
          type: 'scheduled_sync_completed',
          taskName: name,
          timestamp: new Date()
        });
      } catch (error) {
        console.error(`Scheduled sync ${name} failed:`, error);

        await this.broadcastUpdate({
          type: 'scheduled_sync_failed',
          taskName: name,
          error: error instanceof Error ? error.message : 'Unknown error',
          timestamp: new Date()
        });
      }
    }, {
      // scheduled: true,
      timezone: "UTC"
    });

    this.cronJobs.set(name, task);
    console.log(`Scheduled sync task "${name}" with pattern "${cronPattern}"`);
  }

  // Get all scheduled sync tasks
  getScheduledSyncs() {
    const tasks = [];
    for (const [name, task] of Array.from(this.cronJobs.entries())) {
      let nextDate = null;
      try {
        // node-cron uses nextDates(count) not nextDate()
        const nextDates = (task as any).nextDates(1);
        if (nextDates && nextDates.length > 0) {
          nextDate = nextDates[0].toISO(); // Convert to ISO string
        }

        // Get next execution date from cron task
        // const nextDateObj = (task as any).nextDate();
        // if (nextDateObj) {
        //   nextDate = nextDateObj.toISO(); // Convert to ISO string
        // }
      } catch (error) {
        console.warn(`Failed to get next date for task ${name}:`, error);
      }

      tasks.push({
        name,
        running: task.getStatus() === 'scheduled',
        nextDate
      });
    }
    return tasks;
  }

  // Stop a scheduled sync task
  stopScheduledSync(name: string) {
    if (this.cronJobs.has(name)) {
      this.cronJobs.get(name)?.stop();
      this.cronJobs.delete(name);
      console.log(`Stopped scheduled sync task: ${name}`);
      return true;
    }
    return false;
  }

  // Stop all scheduled sync tasks
  stopAllScheduledSyncs() {
    for (const [name, task] of Array.from(this.cronJobs.entries())) {
      task.stop();
      console.log(`Stopped scheduled sync task: ${name}`);
    }
    this.cronJobs.clear();
  }

  private async broadcastUpdate(data: any) {
    if (this.broadcast) {
      this.broadcast(data);
    }
  }

  async syncOrders(triggeredBy: string): Promise<SyncOperation> {
    const operation = await this.createOperation('orders', 'shopify_to_odoo', triggeredBy);

    try {
      await this.updateOperationStatus(operation.id, 'in_progress');
      await this.broadcastUpdate({ type: 'sync_started', entity: 'orders', operationId: operation.id });

      // Get Shopify orders with retry and circuit breaker
      const shopifyOrders = await RetryManager.withRetry(async () => {
        return await this.shopifyCircuitBreaker.execute(async () => {
          return await shopifyService.getOrders();
        }, 'shopify-get-orders');
      }, 3, 1000, 'shopify-get-orders');

      let successCount = 0;
      let errorCount = 0;

      for (const order of shopifyOrders) {
        try {
          // Process order with retry and circuit breaker, enhanced with ID mapping
          await RetryManager.withRetry(async () => {
            return await this.odooCircuitBreaker.execute(async () => {
              // Check for existing mapping first
              const existingMapping = await storage.getEntityMappingByShopifyId('orders', order.id);
              let odooOrder;

              if (existingMapping) {
                // Update existing order using mapped Odoo ID
                odooOrder = await odooService.updateOrder(existingMapping.odooId, order);

                // Update mapping timestamp
                await storage.updateEntityMapping(existingMapping.id, {
                  lastSyncedAt: new Date()
                });

                await this.createLog(operation.id, 'orders', order.id, 'update', 'success', null, order, odooOrder);
                successCount++;
              } else {
                // Check for existing order by Shopify ID as fallback
                const existingOrder = await odooService.findOrderByShopifyId(order.id);
                console.log('EXISTING ORDER', existingOrder);
                if (!existingOrder) {
                  // Create new order in Odoo
                  odooOrder = await odooService.createOrder(order);
                  console.log('ODOO ORDER', odooOrder);
                  // Validate odoo_id before creating mapping
                  if (!odooOrder.id) {
                    throw new Error('Failed to create order: No ID returned from Odoo');
                  }
                  // Create new mapping
                  await storage.createEntityMapping({
                    entityType: 'orders',
                    odooId: odooOrder.id,
                    shopifyId: order.id,
                    lastSyncedAt: new Date()
                  });

                  await this.createLog(operation.id, 'orders', order.id, 'create', 'success', null, order, odooOrder);
                  successCount++;
                } else {
                  // Update existing order and create mapping
                  odooOrder = await odooService.updateOrder(existingOrder.id, order);

                  // Validate odoo_id before creating mapping
                  if (!existingOrder.id) {
                    throw new Error('Failed to update order: No ID found for existing order');
                  }

                  // Create mapping for existing order
                  await storage.createEntityMapping({
                    entityType: 'orders',
                    odooId: existingOrder.id,
                    shopifyId: order.id,
                    lastSyncedAt: new Date()
                  });

                  await this.createLog(operation.id, 'orders', order.id, 'update', 'success', null, order, odooOrder);
                  successCount++;
                }
              }

              await this.broadcastUpdate({
                type: 'order_synced',
                orderId: order.id,
                operationId: operation.id
              });
            }, `order-sync-${order.id}`);
          }, 3, 1000, `order-sync-${order.id}`);

        } catch (error) {
          errorCount++;

          // Enhanced error handling
          const enhancedError = error instanceof EnhancedError ? error : new EnhancedError(normalizeError(error), error instanceof Error ? error : undefined);

          logError(enhancedError, `Order sync failed for order ${order.id}`);

          await this.createLog(
            operation.id,
            'orders',
            order.id,
            'create',
            'failed',
            enhancedError.details.userMessage,
            order,
            null
          );

          await this.broadcastUpdate({
            type: 'order_sync_failed',
            orderId: order.id,
            error: enhancedError.details.userMessage,
            errorCode: enhancedError.details.code,
            retryable: enhancedError.details.retryable,
            operationId: operation.id
          });
        }
      }

      const completed = await this.completeOperation(operation.id, shopifyOrders.length, successCount, errorCount);

      await this.broadcastUpdate({
        type: 'sync_completed',
        entity: 'orders',
        operationId: operation.id,
        stats: { total: shopifyOrders.length, success: successCount, errors: errorCount }
      });

      return completed;

    } catch (error) {
      // Enhanced top-level error handling for orders sync
      const enhancedError = error instanceof EnhancedError ? error : new EnhancedError(normalizeError(error), error instanceof Error ? error : undefined);

      logError(enhancedError, `Orders sync operation ${operation.id} failed`);

      await this.broadcastUpdate({
        type: 'sync_failed',
        entity: 'orders',
        operationId: operation.id,
        error: enhancedError.details.userMessage,
        errorCode: enhancedError.details.code,
        retryable: enhancedError.details.retryable
      });

      return await this.failOperation(operation.id, enhancedError.details.userMessage);
    }
  }

  async syncProducts(triggeredBy: string): Promise<SyncOperation> {
    // Get configuration for products sync
    const config = await storage.getSyncConfiguration('products');
    const derection = config?.direction || 'bidirectional';
    const operation = await this.createOperation('products', derection, triggeredBy);
    try {
      await this.updateOperationStatus(operation.id, 'in_progress');
      await this.broadcastUpdate({ type: 'sync_started', entity: 'products', operationId: operation.id });

      
      let successCount = 0;
      let errorCount = 0;
      let totalRecords = 0;

      // Sync from Odoo to Shopify
      if (derection === 'odoo_to_shopify' || derection === 'bidirectional') {
        const odooProducts = await odooService.getProducts();
        totalRecords += odooProducts.length;

        for (const product of odooProducts) {
          try {
            // Check for existing mapping first
            const existingMapping = await storage.getEntityMappingByOdooId('products', product.id);
            let shopifyProduct;

            if (existingMapping) {
              // Update existing product using mapped Shopify ID
              shopifyProduct = await RetryManager.withRetry(async () => {
                return await this.shopifyCircuitBreaker.execute(async () => {
                  return await shopifyService.updateProductWithVariants(existingMapping.shopifyId, product);
                }, `shopify-update-product-${product.id}`);
              }, 3, 1000, `shopify-update-product-${product.id}`);

              // Update mapping timestamp
              await storage.updateEntityMapping(existingMapping.id, {
                lastSyncedAt: new Date()
              });
            } else {
              // Create or update product in Shopify
              shopifyProduct = await RetryManager.withRetry(async () => {
                return await this.shopifyCircuitBreaker.execute(async () => {
                  return await shopifyService.createOrUpdateProduct(product);
                }, `shopify-create-update-product-${product.id}`);
              }, 3, 1000, `shopify-create-update-product-${product.id}`);

              // Create new mapping if shopifyProduct has an ID
              if (shopifyProduct?.id) {
                await storage.createEntityMapping({
                  entityType: 'products',
                  odooId: product.id,
                  shopifyId: shopifyProduct.id,
                  lastSyncedAt: new Date()
                });
              }
            }

            await this.createLog(operation.id, 'products', product.id, 'update', 'success', null, product, shopifyProduct);
            successCount++;

            await this.broadcastUpdate({
              type: 'product_synced',
              productId: product.id,
              direction: 'odoo_to_shopify',
              operationId: operation.id
            });

          } catch (error) {
            errorCount++;
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            await this.createLog(operation.id, 'products', product.id, 'update', 'failed', errorMessage, product, null);
          }
        }
      }

      // Sync from Shopify to Odoo
      if (derection === 'shopify_to_odoo' || derection === 'bidirectional') {
        const shopifyProducts = await RetryManager.withRetry(async () => {
          return await this.shopifyCircuitBreaker.execute(async () => {
            return await shopifyService.getProducts();
          }, 'shopify-get-products');
        }, 3, 1000, 'shopify-get-products');
        totalRecords += shopifyProducts.length;

        for (const product of shopifyProducts) {
          try {
            // Check for existing mapping first
            const existingMapping = await storage.getEntityMappingByShopifyId('products', product.id);
            let odooProduct;
            const odooProductData = {
              id: product.id,
              name: product.title,
              description: product.body_html,
              type: 'consu',
              sale_ok: product.status === 'active',
              purchase_ok: product.status === 'active',
              active: product.status === 'active',
              x_shopify_product_id: product.id,
              x_shopify_handle: product.handle,
              x_shopify_vendor: product.vendor,
              x_shopify_product_type: product.product_type,
              x_shopify_tags: product.tags,
              // created_at: product.created_at,
              // updated_at: product.updated_at,
            }
            // Handle product sync based on existing mapping
            if (existingMapping) {
              // Check record exists in odoo and verify the mapping is still valid
              const isRecordExisting = await odooService.getProductTemplateByShopifyId(existingMapping.shopifyId)
              if (!isRecordExisting) {
                // Record doesn't exist, delete invalid mapping and create new
                await storage.deleteEntityMapping(existingMapping.id)
                odooProduct = await this.createProductWithMapping(product);
              } else {
                // Check if the existing record ID matches the mapped Odoo ID
                if (isRecordExisting.id.toString() === existingMapping.odooId) {
                  // Mapping is valid, update existing product
                  odooProduct = await odooService.updateProductTemplate(existingMapping.odooId, odooProductData);
                  odooProduct = isRecordExisting
                  // Update mapping timestamp
                  await storage.updateEntityMapping(existingMapping.id, {
                    lastSyncedAt: new Date()
                  });
                } else {
                  // Update mapping with correct Odoo ID
                  await storage.updateEntityMapping(existingMapping.id, {
                    odooId: isRecordExisting.id.toString(),
                    lastSyncedAt: new Date()
                  });
                  // Update using the correct Odoo ID
                  odooProduct = await odooService.updateProductTemplate(isRecordExisting.id.toString(), odooProductData);
                  odooProduct = isRecordExisting
                }
              }
            } else {
              // Create or update product in Odoo
              odooProduct = await odooService.createOrUpdateProduct(product);
              // Create new mapping if odooProduct has an ID
              if (odooProduct?.id) {
                await storage.createEntityMapping({
                  entityType: 'products',
                  odooId: odooProduct.id,
                  shopifyId: product.id,
                  lastSyncedAt: new Date()
                });
              }
            }
            //  Create local product
            let localProduct = await storage.getProductByShopifyId(product.id);
            const isValid = odooProduct && typeof odooProduct === 'object' && odooProduct.id;
            if (!localProduct) {
              localProduct = await storage.createProduct({
                shopifyId: product.id,
                odooId: odooProduct!.id,
                title: product.title,
                description: product.body_html,
                productType: product.product_type,
                vendor: product.vendor,
                tags: product.tags,
                handle: product.handle,
                status: product.status,
              });
            }
            if(localProduct?.odooId !== odooProduct?.id){
              await storage.deleteProduct(localProduct!.id)
              localProduct = await storage.createProduct({
                shopifyId: product.id,
                odooId: odooProduct!.id,
                title: product.title,
                description: product.body_html,
                productType: product.product_type,
                vendor: product.vendor,
                tags: product.tags,
                handle: product.handle,
                status: product.status,
              });
            } 
            //  Create product attributes in Odoo if product has variants with options
            // if (isValid && product.variants && product.variants.length > 0) {
            //   await this.createProductAttributesInOdoo(product, odooProduct);
            // }
            
            //  Enhanced sync: Store variants and images in local database
            if (isValid) {
              // 1. Store product variants in local database
              // if (product.variants && product.variants.length > 0) {
              //   for (const variant of product.variants) {
              //     try {
              //       // Check if variant already exists in local database
              //       const existingVariant = await storage.getProductVariantByShopifyId(variant.id);
              //       if (!existingVariant) {
              //         if (!localProduct) {
              //           continue;
              //         }
              //         // Create product variant record in local database
              //         const createdVariant = await storage.createProductVariant({
              //           productId: localProduct.id, // Use local UUID as foreign key
              //           shopifyVariantId: variant.id,
              //           odooVariantId: `temp_${variant.id}`, // Will be updated when synced to Odoo
              //           title: variant.title,
              //           sku: variant.sku || `SHOPIFY_${variant.id}`,
              //           barcode: variant.barcode || null,
              //           price: parseFloat(variant.price || '0').toString(),
              //           compareAtPrice: variant.compare_at_price ? parseFloat(variant.compare_at_price).toString() : null,
              //           weight: variant.weight ? variant.weight.toString() : '0',
              //           weightUnit: variant.weight_unit || 'kg',
              //           inventoryQuantity: variant.inventory_quantity || 0,
              //           inventoryPolicy: variant.inventory_policy || 'deny',
              //           fulfillmentService: variant.fulfillment_service || 'manual',
              //           inventoryManagement: variant.inventory_management || null,
              //           requiresShipping: variant.requires_shipping || true,
              //           taxable: variant.taxable || true,
              //           position: variant.position || 1,
              //         });
              //         // Store variant attributes (color, size, weight)
              //         await this.storeVariantAttributes(variant, createdVariant.id);
              //       }
              //     } catch (error) {
              //       console.error(`Failed to store variant ${variant.id}:`, error);
              //     }
              //   }
              // }

              // 2. Store product images in local database
              // if (product.images && product.images.length > 0) {
              //   for (const image of product.images) {
              //     try {
              //       if (!localProduct) {
              //         continue;
              //       }

              //       // Check if image already exists in local database
              //       const existingImages = await storage.getProductImageByShopifyId(image.id);
              //       const imageExists = !!existingImages;

              //       if (!imageExists) {
              //         // Store image metadata in local database
              //         const localImage = await storage.createProductImage({
              //           productId: localProduct.id,
              //           src: image.src,
              //           shopifyImageId: image.id,
              //           altText: image.alt || product.title,
              //           position: image.position || 1,
              //           width: image.width,
              //           height: image.height,
              //         });

              //         // Process new image for Odoo sync
              //         await this.processNewImage(localImage, odooProduct, image, product);
              //       } else {
              //         // Process existing image for Odoo sync
              //         await this.processExistingImage(localProduct, odooProduct, image, product);
              //       }
              //     } catch (error) {
              //       console.log(`Failed to store image ${image.src}:`, error);
              //     }
              //   }
              // }

              // // 3. Store product categories in local database
              // if (product.product_type) {
              //   try {
              //     // Check if category exists
              //     const existingCategories = await storage.getProductCategories();
              //     let category = existingCategories.find(cat => cat.name === product.product_type);
                  
              //     if (!category) {
              //       // Create new category
              //       category = await storage.createProductCategory({
              //         name: product.product_type,
              //         description: `Category for ${product.product_type}`,
              //       });
              //     }

              //     // Assign product to category using local UUID
              //     if (localProduct) {
              //       const existingAssignments = await storage.getProductCategoryAssignments(localProduct.id);
              //       const assignmentExists = existingAssignments.find(assign => assign.categoryId === category.id);
                    
              //       if (!assignmentExists) {
              //         await storage.createProductCategoryAssignment({
              //           productId: localProduct.id, // Use local UUID as foreign key
              //           categoryId: category.id,
              //         });
              //         console.log(`Assigned product to category: ${product.product_type}`);
              //       }
              //     } else {
              //       console.error(`Local product not found for Shopify ID: ${product.id}`);
              //     }
              //   } catch (error) {
              //     console.error(`Failed to store category for product ${product.id}:`, error);
              //   }
              // }
            }

            await this.createLog(operation.id, 'products', product.id, 'update', 'success', null, product, odooProduct);
            successCount++;

            await this.broadcastUpdate({ 
              type: 'product_synced', 
              productId: product.id, 
              direction: 'shopify_to_odoo',
              operationId: operation.id 
            });

          } catch (error) {
            errorCount++;
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            await this.createLog(operation.id, 'products', product.id, 'update', 'failed', errorMessage, product, null);
          }

          
        }
      }

      const completed = await this.completeOperation(operation.id, totalRecords, successCount, errorCount);
      
      await this.broadcastUpdate({ 
        type: 'sync_completed', 
        entity: 'products', 
        operationId: operation.id,
        stats: { total: totalRecords, success: successCount, errors: errorCount }
      });

      return completed;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return await this.failOperation(operation.id, errorMessage);
    }
  }

  async syncStock(triggeredBy: string): Promise<SyncOperation> {
    const operation = await this.createOperation('stock', 'odoo_to_shopify', triggeredBy);

    try {
      await this.updateOperationStatus(operation.id, 'in_progress');
      await this.broadcastUpdate({ type: 'sync_started', entity: 'stock', operationId: operation.id });

      const stockLevels = await odooService.getStockLevels();

      let successCount = 0;
      let errorCount = 0;

      for (const stock of stockLevels) {
        try {
          await RetryManager.withRetry(async () => {
            return await this.shopifyCircuitBreaker.execute(async () => {
              return await shopifyService.updateInventoryLevel(stock.sku, stock.quantity);
            }, `shopify-update-inventory-${stock.sku}`);
          }, 3, 1000, `shopify-update-inventory-${stock.sku}`);

          await this.createLog(operation.id, 'stock', stock.sku, 'update', 'success', null, stock, null);
          successCount++;

        } catch (error) {
          errorCount++;
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          await this.createLog(operation.id, 'stock', stock.sku, 'update', 'failed', errorMessage, stock, null);
        }
      }

      const completed = await this.completeOperation(operation.id, stockLevels.length, successCount, errorCount);

      await this.broadcastUpdate({
        type: 'sync_completed',
        entity: 'stock',
        operationId: operation.id,
        stats: { total: stockLevels.length, success: successCount, errors: errorCount }
      });

      return completed;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return await this.failOperation(operation.id, errorMessage);
    }
  }

  async syncCustomers(triggeredBy: string): Promise<SyncOperation> {
    const operation = await this.createOperation('customers', 'bidirectional', triggeredBy);

    try {
      await this.updateOperationStatus(operation.id, 'in_progress');
      await this.broadcastUpdate({ type: 'sync_started', entity: 'customers', operationId: operation.id });

      // Get configuration
      const config = await storage.getSyncConfiguration('customers');

      let successCount = 0;
      let errorCount = 0;
      let totalRecords = 0;

      // Sync from Shopify to Odoo
      if (config?.direction === 'shopify_to_odoo' || config?.direction === 'bidirectional') {
        const shopifyCustomers = await RetryManager.withRetry(async () => {
          return await this.shopifyCircuitBreaker.execute(async () => {
            return await shopifyService.getCustomers();
          }, 'shopify-get-customers');
        }, 3, 1000, 'shopify-get-customers');
        totalRecords += shopifyCustomers.length;

        for (const customer of shopifyCustomers) {
          try {
            // Check for existing mapping first
            const existingMapping = await storage.getEntityMappingByShopifyId('customers', customer.id);
            let odooCustomer;

            if (existingMapping) {
              // Update existing customer using mapped Odoo ID
              odooCustomer = await odooService.updateCustomer(existingMapping.odooId, customer);

              // Update mapping timestamp
              await storage.updateEntityMapping(existingMapping.id, {
                lastSyncedAt: new Date()
              });

              await this.createLog(operation.id, 'customers', customer.id, 'update', 'success', null, customer, odooCustomer);
            } else {
              // Check for duplicate by email as fallback
              const existingCustomer = await odooService.findCustomerByEmail(customer.email);

              if (!existingCustomer) {
                // Create new customer
                odooCustomer = await odooService.createCustomer(customer);

                // Create new mapping
                await storage.createEntityMapping({
                  entityType: 'customers',
                  odooId: odooCustomer.id,
                  shopifyId: customer.id,
                  lastSyncedAt: new Date()
                });

                await this.createLog(operation.id, 'customers', customer.id, 'create', 'success', null, customer, odooCustomer);
              } else {
                // Update existing customer and create mapping
                odooCustomer = await odooService.updateCustomer(existingCustomer.id, customer);

                // Create mapping for existing customer
                await storage.createEntityMapping({
                  entityType: 'customers',
                  odooId: existingCustomer.id,
                  shopifyId: customer.id,
                  lastSyncedAt: new Date()
                });

                await this.createLog(operation.id, 'customers', customer.id, 'update', 'success', null, customer, odooCustomer);
              }
            }

            successCount++;

          } catch (error) {
            errorCount++;
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            await this.createLog(operation.id, 'customers', customer.id, 'create', 'failed', errorMessage, customer, null);
          }
        }
      }

      const completed = await this.completeOperation(operation.id, totalRecords, successCount, errorCount);

      await this.broadcastUpdate({
        type: 'sync_completed',
        entity: 'customers',
        operationId: operation.id,
        stats: { total: totalRecords, success: successCount, errors: errorCount }
      });

      return completed;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return await this.failOperation(operation.id, errorMessage);
    }
  }

  async syncPrices(triggeredBy: string): Promise<SyncOperation> {
    const operation = await this.createOperation('prices', 'odoo_to_shopify', triggeredBy);

    try {
      await this.updateOperationStatus(operation.id, 'in_progress');
      await this.broadcastUpdate({ type: 'sync_started', entity: 'prices', operationId: operation.id });

      const prices = await odooService.getPrices();

      let successCount = 0;
      let errorCount = 0;

      for (const price of prices) {
        try {
          await RetryManager.withRetry(async () => {
            return await this.shopifyCircuitBreaker.execute(async () => {
              return await shopifyService.updateProductPrice(price.sku, price.price);
            }, `shopify-update-price-${price.sku}`);
          }, 3, 1000, `shopify-update-price-${price.sku}`);

          await this.createLog(operation.id, 'prices', price.sku, 'update', 'success', null, price, null);
          successCount++;

        } catch (error) {
          errorCount++;
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          await this.createLog(operation.id, 'prices', price.sku, 'update', 'failed', errorMessage, price, null);
        }
      }

      const completed = await this.completeOperation(operation.id, prices.length, successCount, errorCount);

      await this.broadcastUpdate({
        type: 'sync_completed',
        entity: 'prices',
        operationId: operation.id,
        stats: { total: prices.length, success: successCount, errors: errorCount }
      });

      return completed;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return await this.failOperation(operation.id, errorMessage);
    }
  }

  async syncAll(triggeredBy: string): Promise<SyncOperation[]> {
    const operations = await Promise.all([
      this.syncOrders(triggeredBy),
      this.syncProducts(triggeredBy),
      this.syncStock(triggeredBy),
      this.syncCustomers(triggeredBy),
      this.syncPrices(triggeredBy)
    ]);

    await this.broadcastUpdate({
      type: 'sync_all_completed',
      operationIds: operations.map(op => op.id)
    });

    return operations;
  }

  private async createOperation(entityType: string, direction: string, triggeredBy: string): Promise<SyncOperation> {
    const operationData: InsertSyncOperation = {
      entityType: entityType as any,
      direction: direction as any,
      status: 'pending',
      triggeredBy,
      startedAt: new Date()
    };

    return await storage.createSyncOperation(operationData);
  }

  private async updateOperationStatus(id: string, status: string): Promise<SyncOperation> {
    return await storage.updateSyncOperation(id, { status: status as any });
  }

  private async completeOperation(id: string, recordCount: number, successCount: number, errorCount: number): Promise<SyncOperation> {
    const completedAt = new Date();
    const operation = await storage.getSyncOperation(id);
    const duration = operation?.startedAt ? Math.floor((completedAt.getTime() - operation.startedAt.getTime()) / 1000) : 0;

    return await storage.updateSyncOperation(id, {
      status: errorCount > 0 ? 'failed' : 'success',
      recordCount,
      successCount,
      errorCount,
      completedAt,
      duration
    });
  }

  private async failOperation(id: string, errorMessage: string): Promise<SyncOperation> {
    return await storage.updateSyncOperation(id, {
      status: 'failed',
      errorMessage,
      completedAt: new Date()
    });
  }

  private async createLog(operationId: string, entityType: string, entityId: string, action: string, status: string, errorMessage: string | null, sourceData: any, targetData: any): Promise<void> {
    const logData: InsertSyncLog = {
      operationId,
      entityType: entityType as any,
      entityId,
      action,
      status: status as any,
      errorMessage,
      sourceData,
      targetData
    };

    await storage.createSyncLog(logData);
  }

  /**
   * function to get template ID from Odoo product object
   */
  private getTemplateIdFromOdooProduct(odooProduct: any): number {
    if ('product_tmpl_id' in odooProduct) {
      // odooProduct is a variant (product.product)
      return odooProduct.product_tmpl_id;
    } else {
      // odooProduct is a template (product.template)
      return parseInt(odooProduct.id);
    }
  }

  /**
   * Download image from URL and convert to base64
   */
  private async downloadImageToBase64(imageUrl: string): Promise<string> {
    const imageResponse = await fetch(imageUrl);
    if (!imageResponse.ok) {
      throw new Error(`Failed to download image: ${imageResponse.status}`);
    }
    const imageBuffer = await imageResponse.arrayBuffer();
    return Buffer.from(imageBuffer).toString('base64');
  }

  /**
   * Create product.image data object
   */
  private createProductImageData(templateId: number, productTitle: string, image: any): any {
    return {
      product_tmpl_id: templateId,
      name: `${productTitle}_${image.position || 1}`,
      sequence: image.position || 1,
      image_1920: image.imageBase64, // Actual image data for display
      x_shopify_image_id: image.id,
      x_shopify_position: image.position,
      x_shopify_width: image.width,
      x_shopify_height: image.height,
    };
  }

  /**
   * Upload image directly to product template using base64 data
   */
  private async uploadImageToProductTemplate(imageBase64: string, templateId: number): Promise<any> {
    return await odooService.uploadImageToProductTemplate(imageBase64, templateId);
  }

  /**
   * Process new image for sync
   */
  private async processNewImage(localProduct: any, odooProduct: any, image: any, product: any): Promise<void> {
    if (!odooProduct || typeof odooProduct !== 'object' || !odooProduct.id) {
      return;
    }
    const templateId = this.getTemplateIdFromOdooProduct(odooProduct);
    try {
      const existingOdooImage = await odooService.getProductImageByShopifyId(image.id);
      if (!existingOdooImage) {
        try {
          // Download image and create product.image with actual image data
          const imageBase64 = await this.downloadImageToBase64(image.src);
          const imageData = this.createProductImageData(templateId, product.title, { ...image, imageBase64 });

          const createdImage = await odooService.createProductImage(imageData);

          // Update local image record with Odoo image ID
          await storage.updateProductImage(localProduct.id, {
            odooImageId: createdImage.toString()
          });

          // Set first image as main product image using base64
          if (image.position === 1) {
            await this.uploadImageToProductTemplate(imageBase64, templateId);
          }

        } catch (createError) {
          console.error(`Failed to create product.image with image data:`, createError);
        }
      } else {
        // Image already exists in Odoo - create new product.image record for current template
        const currentTemplateId = this.getTemplateIdFromOdooProduct(odooProduct);

        // Check if current product template already has this image
        const templateImages = await odooService.getProductImages(currentTemplateId.toString());
        const hasImage = templateImages?.some(img => img.x_shopify_image_id === image.id);

        if (!hasImage) {
          try {
            // Download image and create new product.image record
            const imageBase64 = await this.downloadImageToBase64(image.src);
            const imageData = this.createProductImageData(currentTemplateId, product.title, { ...image, imageBase64 });

            const newImage = await odooService.createProductImage(imageData);
            // Update local record with new Odoo image ID
            await storage.updateProductImage(localProduct.id, {
              odooImageId: newImage.toString()
            });

            // Set first image as main product image for this template using base64
            if (image.position === 1) {
              await this.uploadImageToProductTemplate(imageBase64, currentTemplateId);
            }

          } catch (createError) {
            console.error(`Failed to create new product.image for template:`, createError);
          }
        } else {
          // Find existing image for this template
          const existingTemplateImage = templateImages?.find(img => img.x_shopify_image_id === image.id);
          if (existingTemplateImage) {
            await storage.updateProductImage(localProduct.id, {
              odooImageId: existingTemplateImage.id.toString()
            });
          }
        }
      }
    } catch (uploadError) {
      console.error(` Failed to upload image to Odoo: ${image.src}`, uploadError);
    }
  }

  /**
   * Process existing image for sync
   */
  private async processExistingImage(localProduct: any, odooProduct: any, image: any, product: any): Promise<void> {
    try {
      const templateId = this.getTemplateIdFromOdooProduct(odooProduct);

      // Download image to base64 first, then upload to product template
      const imageBase64 = await this.downloadImageToBase64(image.src);
      const uploadResult = await this.uploadImageToProductTemplate(imageBase64, templateId);

      if (uploadResult.success) {
        // Update local image record with template ID
        const localImageRecord = await storage.getProductImageByShopifyId(image.id);
        if (localImageRecord) {
          await storage.updateProductImage(localImageRecord.id, {
            odooImageId: templateId.toString()
          });
        }
      } else {
        console.error(`Failed to upload existing image to template: ${uploadResult.message}`);
      }
    } catch (uploadError) {
      console.error(`Failed to upload existing image to Odoo: ${image.src}`, uploadError);
    }
  }

  /**
   * Store variant attributes (color, size, weight) in local database
   */
  private async storeVariantAttributes(variant: any, localVariantId: string): Promise<void> {
    const attributes = [
      { name: 'Color', value: variant.option1 },
      { name: 'Size', value: variant.option2 },
      { name: 'Material', value: variant.option3 },
      { name: 'Weight', value: variant.weight?.toString() },
      { name: 'Barcode', value: variant.barcode },
      { name: 'Inventory Quantity', value: variant.inventory_quantity?.toString() },
      { name: 'Inventory Policy', value: variant.inventory_policy },
      { name: 'Fulfillment Service', value: variant.fulfillment_service },
      { name: 'Inventory Management', value: variant.inventory_management },
      { name: 'Requires Shipping', value: variant.requires_shipping?.toString() },
      { name: 'Taxable', value: variant.taxable?.toString() },
      { name: 'Position', value: variant.position?.toString() },
      { name: 'Created At', value: variant.created_at },
      { name: 'Updated At', value: variant.updated_at },
      { name: 'Compare At Price', value: variant.compare_at_price },
      { name: 'Weight', value: variant.weight?.toString() },
      { name: 'Weight Unit', value: variant.weight_unit },
    ];

    for (const attr of attributes) {
      if (attr.value) {
        try {
          // Check if attribute already exists for this variant
          const existingAttrs = await storage.getProductAttributes(localVariantId);
          const existingAttr = existingAttrs.find(a => a.name === attr.name && a.value === attr.value);

          if (!existingAttr) {
            await storage.createProductAttribute({
              variantId: localVariantId,
              name: attr.name,
              value: attr.value,
              position: 1,
            });
            // Only log for variant-specific attributes (not system attributes)
            if (!['Weight', 'Inventory Quantity', 'Inventory Policy', 'Fulfillment Service', 'Inventory Management', 'Requires Shipping', 'Taxable', 'Position', 'Created At', 'Updated At', 'Weight Unit'].includes(attr.name)) {
              console.log(`Stored attribute: ${attr.name} = ${attr.value} for variant ${localVariantId}`);
            }
          }
        } catch (error) {
          console.error(`Failed to store attribute ${attr.name} for variant ${localVariantId}:`, error);
        }
      }
    }
  }

  /**
   * Create product attributes in Odoo based on Shopify product options
   */
  private async createProductAttributesInOdoo(product: any, odooProduct: any): Promise<void> {
  try {
    // 1. Lấy template ID
    const templateId = Number(odooProduct.product_tmpl_id ?? odooProduct.id);

    // 2. Extract unique, non-empty options
    const optionSets = {
      option1: new Set<string>(),
      option2: new Set<string>(),
      option3: new Set<string>(),
    };

    product.variants.forEach((variant: any) => {
      if (variant.option1?.trim()) optionSets.option1.add(variant.option1.trim());
      if (variant.option2?.trim()) optionSets.option2.add(variant.option2.trim());
      if (variant.option3?.trim()) optionSets.option3.add(variant.option3.trim());
    });

    // 3. Mapping Shopify options -> Odoo
    const optionMappings = [
      { key: 'option1', odooName: 'color', sequence: 1 },
      { key: 'option2', odooName: 'size', sequence: 2 },
      { key: 'option3', odooName: 'material', sequence: 3 },
    ];

    for (const mapping of optionMappings) {
      const values = Array.from(optionSets[mapping.key as keyof typeof optionSets]);
      if (values.length === 0) continue;

      // 4. Get or create attribute
      let attribute = await this.getOrCreateAttribute(mapping.odooName, mapping.sequence);

      // 5. Get or create all attribute values in batch (concurrent)
      const attributeValueIds = await Promise.all(
        values.map((value, idx) => this.getOrCreateAttributeValue(Number(attribute.id), value, idx + 1))
      );

      // 6. Create or update template attribute line
      await this.updateTemplateAttributeLine(templateId, Number(attribute.id), attributeValueIds);
    }
  } catch (error) {
    console.error('Failed to create product attributes in Odoo:', error);
  }
}

// ----------------- Helper functions -----------------

private async getOrCreateAttribute(name: string, sequence: number) {
  let attribute = await odooService.getProductAttributeByName(name);
  if (!attribute) {
    attribute = await odooService.createProductAttribute({
      name,
      create_variant: 'always',
      display_type: 'radio',
      sequence,
    });
    console.log(`Created attribute: ${name} (ID: ${attribute.id})`);
  }
  return attribute;
}

private async getOrCreateAttributeValue(attributeId: number, value: string, sequence: number) {
  let attributeValue = await odooService.getProductAttributeValueByName(Number(attributeId), value);
  if (!attributeValue) {
    attributeValue = await odooService.createProductAttributeValue({
      name: value,
      attribute_id: Number(attributeId),
      sequence,
    });
    console.log(`Created attribute value: ${value} for attribute ID ${attributeId}`);
  }
  return Number(attributeValue.id);
}

private async updateTemplateAttributeLine(templateId: number, attributeId: number, valueIds: number[]) {
  let attributeLine = await odooService.getProductTemplateAttributeLine(templateId, attributeId);
  const uniqueValueIds = Array.from(new Set(valueIds));
  const valueIdsCommand = uniqueValueIds.length > 0 ? [[6, 0, uniqueValueIds]] : [];

  if (!attributeLine) {
    attributeLine = await odooService.createProductTemplateAttributeLine({
      product_tmpl_id: templateId,
      attribute_id: attributeId,
      value_ids: valueIdsCommand,
    });
    console.log(`Created attribute line for template ${templateId}, attribute ${attributeId}`);
  } else {
    await odooService.updateProductTemplateAttributeLine(attributeLine.id, {
      value_ids: valueIdsCommand,
    });
    console.log(
      `Updated attribute line for template ${templateId}, attribute ${attributeId}, total ${uniqueValueIds.length} values`
    );
  }
}

}

export const syncService = new SyncService();
