import { storage } from '../storage';
import { syncService } from './syncService';
import { RetryManager } from '../utils/errorHandler';
import { WebhookDelivery } from '@shared/schema';
import * as cron from 'node-cron';

export class WebhookService {
  private retryJob?: cron.ScheduledTask;
  private readonly MAX_RETRY_ATTEMPTS = 5;
  private readonly RETRY_BACKOFF_MULTIPLIER = 2; // exponential backoff
  private readonly BASE_RETRY_DELAY_MS = 5000; // 5 seconds

  constructor() {
    this.setupRetryScheduler();
  }

  /**
   * Process incoming webhook with asynchronous processing and idempotency
   */
  async processWebhook(
    source: string, 
    webhookId: string, 
    entityType: string,
    entityId: string,
    eventType: string,
    payload: any,
    headers?: any
  ): Promise<{ success: boolean; webhookDeliveryId: string; message: string }> {
    try {
      // Check if webhook was already processed (idempotency)
      const existingDelivery = await storage.getWebhookDelivery(source, webhookId);
      
      if (existingDelivery && existingDelivery.status === 'success') {
        return {
          success: true,
          webhookDeliveryId: existingDelivery.id,
          message: 'Webhook already processed successfully'
        };
      }

      // Create or update webhook delivery record
      let webhookDelivery: WebhookDelivery;
      
      if (existingDelivery) {
        webhookDelivery = await storage.updateWebhookDelivery(existingDelivery.id, {
          status: 'received',
          payload,
          headers
        });
      } else {
        webhookDelivery = await storage.createWebhookDelivery({
          webhookId,
          source,
          entityType: entityType as any,
          entityId,
          eventType,
          payload,
          headers,
          status: 'received'
        });
      }

      // Process webhook asynchronously (fire and forget)
      this.processWebhookAsync(webhookDelivery.id, entityType, entityId, eventType, payload);

      return {
        success: true,
        webhookDeliveryId: webhookDelivery.id,
        message: 'Webhook received and queued for processing'
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`Webhook reception error for ${source}/${webhookId}:`, errorMessage);
      
      return {
        success: false,
        webhookDeliveryId: '',
        message: `Webhook reception error: ${errorMessage}`
      };
    }
  }

  /**
   * Process webhook asynchronously in background
   */
  private async processWebhookAsync(
    webhookDeliveryId: string,
    entityType: string,
    entityId: string,
    eventType: string,
    payload: any
  ): Promise<void> {
    try {
      // Update status to processing
      await storage.updateWebhookDelivery(webhookDeliveryId, {
        status: 'processing'
      });

      // Process webhook with targeted entity sync
      const result = await this.executeWebhookSync(entityType, entityId, eventType, payload);
      
      if (result.success) {
        // Mark webhook as successful
        await storage.updateWebhookDelivery(webhookDeliveryId, {
          status: 'success',
          operationId: result.operationId
        });
        
        console.log(`Webhook processed successfully: ${webhookDeliveryId}`);
      } else {
        // Schedule for retry
        const nextRetryAt = this.calculateNextRetry(1);
        
        await storage.updateWebhookAttempt(webhookDeliveryId, 1, result.error, nextRetryAt);
        await storage.updateWebhookDelivery(webhookDeliveryId, {
          status: 'retry_scheduled'
        });
        
        console.warn(`Webhook processing failed, scheduled for retry: ${webhookDeliveryId}`);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`Async webhook processing error for ${webhookDeliveryId}:`, errorMessage);
      
      // Schedule for retry
      const nextRetryAt = this.calculateNextRetry(1);
      await storage.updateWebhookAttempt(webhookDeliveryId, 1, errorMessage, nextRetryAt);
      await storage.updateWebhookDelivery(webhookDeliveryId, { status: 'retry_scheduled' });
    }
  }

  /**
   * Execute targeted sync operation for specific entity
   */
  private async executeWebhookSync(
    entityType: string, 
    entityId: string, 
    eventType: string, 
    payload: any
  ): Promise<{ success: boolean; operationId?: string; error?: string }> {
    try {
      let operation;
      
      // Trigger appropriate sync based on entity type
      switch (entityType) {
        case 'orders':
          operation = await syncService.syncOrders('webhook');
          break;
        case 'products':
          operation = await syncService.syncProducts('webhook');
          break;
        case 'customers':
          operation = await syncService.syncCustomers('webhook');
          break;
        default:
          throw new Error(`Unsupported entity type: ${entityType}`);
      }

      if (operation.status === 'success') {
        return { success: true, operationId: operation.id };
      } else {
        return { 
          success: false, 
          operationId: operation.id, 
          error: operation.errorMessage || 'Sync operation failed' 
        };
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Calculate exponential backoff for retry scheduling
   */
  private calculateNextRetry(attemptCount: number): Date {
    const delayMs = this.BASE_RETRY_DELAY_MS * Math.pow(this.RETRY_BACKOFF_MULTIPLIER, attemptCount - 1);
    return new Date(Date.now() + delayMs);
  }

  /**
   * Setup scheduled job to process webhook retries
   */
  private setupRetryScheduler(): void {
    // Run every 2 minutes to check for webhooks that need retry
    this.retryJob = cron.schedule('*/2 * * * *', async () => {
      console.log('Processing webhook retries...');
      await this.processRetries();
    });
    
    // Stop immediately after creation - will be started explicitly
    this.retryJob.stop();
  }

  /**
   * Start the retry scheduler
   */
  public startRetryScheduler(): void {
    if (this.retryJob) {
      this.retryJob.start();
      console.log('Webhook retry scheduler started');
    }
  }

  /**
   * Stop the retry scheduler
   */
  public stopRetryScheduler(): void {
    if (this.retryJob) {
      this.retryJob.stop();
      console.log('Webhook retry scheduler stopped');
    }
  }

  /**
   * Process webhooks that are scheduled for retry
   */
  private async processRetries(): Promise<void> {
    try {
      const webhooksToRetry = await storage.getWebhooksForRetry(10);
      
      if (webhooksToRetry.length === 0) {
        return;
      }

      console.log(`Processing ${webhooksToRetry.length} webhook retries`);

      for (const webhook of webhooksToRetry) {
        await this.retryWebhook(webhook);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('Webhook retry processing error:', errorMessage);
    }
  }

  /**
   * Retry a specific webhook
   */
  private async retryWebhook(webhook: WebhookDelivery): Promise<void> {
    try {
      // Update to processing status
      await storage.updateWebhookDelivery(webhook.id, {
        status: 'processing'
      });

      // Execute the sync operation
      const result = await this.executeWebhookSync(
        webhook.entityType, 
        webhook.entityId, 
        webhook.eventType, 
        webhook.payload
      );

      const attemptCount = webhook.attemptCount + 1;

      if (result.success) {
        // Retry successful
        await storage.updateWebhookDelivery(webhook.id, {
          status: 'success',
          operationId: result.operationId
        });
        
        await storage.updateWebhookAttempt(webhook.id, attemptCount);
        
        console.log(`Webhook retry successful: ${webhook.source}/${webhook.webhookId}`);
      } else {
        // Retry failed
        const shouldRetryAgain = attemptCount < this.MAX_RETRY_ATTEMPTS;
        
        if (shouldRetryAgain) {
          const nextRetryAt = this.calculateNextRetry(attemptCount);
          
          await storage.updateWebhookAttempt(
            webhook.id, 
            attemptCount, 
            result.error, 
            nextRetryAt
          );
          
          await storage.updateWebhookDelivery(webhook.id, {
            status: 'retry_scheduled'
          });
        } else {
          // Max retries exceeded
          await storage.updateWebhookAttempt(
            webhook.id, 
            attemptCount, 
            result.error
          );
          
          await storage.updateWebhookDelivery(webhook.id, {
            status: 'failed'
          });
          
          console.error(`Webhook retry failed permanently: ${webhook.source}/${webhook.webhookId}`);
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`Webhook retry error for ${webhook.source}/${webhook.webhookId}:`, errorMessage);
      
      // Update attempt count and error
      const attemptCount = webhook.attemptCount + 1;
      await storage.updateWebhookAttempt(webhook.id, attemptCount, errorMessage);
      
      if (attemptCount >= this.MAX_RETRY_ATTEMPTS) {
        await storage.updateWebhookDelivery(webhook.id, { status: 'failed' });
      } else {
        const nextRetryAt = this.calculateNextRetry(attemptCount);
        await storage.updateWebhookAttempt(webhook.id, attemptCount, errorMessage, nextRetryAt);
        await storage.updateWebhookDelivery(webhook.id, { status: 'retry_scheduled' });
      }
    }
  }

  /**
   * Get webhook delivery statistics
   */
  async getWebhookStats(): Promise<{
    total: number;
    successful: number;
    failed: number;
    pending: number;
    retrying: number;
  }> {
    try {
      const [successful, failed, pending, retrying] = await Promise.all([
        storage.getWebhookDeliveries(1000, 'success'),
        storage.getWebhookDeliveries(1000, 'failed'),
        storage.getWebhookDeliveries(1000, 'received'),
        storage.getWebhookDeliveries(1000, 'retry_scheduled')
      ]);

      const total = successful.length + failed.length + pending.length + retrying.length;

      return {
        total,
        successful: successful.length,
        failed: failed.length,
        pending: pending.length,
        retrying: retrying.length
      };
    } catch (error) {
      console.error('Error getting webhook stats:', error);
      return {
        total: 0,
        successful: 0,
        failed: 0,
        pending: 0,
        retrying: 0
      };
    }
  }
}

// Export singleton instance
export const webhookService = new WebhookService();