import { 
  ErrorType, 
  ErrorSeverity, 
  ErrorDetails, 
  EnhancedError, 
  createErrorDetails,
  normalizeError,
  isEnhancedError
} from '../../shared/errorTypes';

// Use shared normalizeError function instead of duplicating logic here

// Retry mechanism
export class RetryManager {
  static async withRetry<T>(
    operation: () => Promise<T>,
    maxAttempts: number = 3,
    baseDelay: number = 1000,
    context?: string
  ): Promise<T> {
    let lastError: EnhancedError;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await operation();
      } catch (error) {
        const errorDetails = normalizeError(error);
        lastError = new EnhancedError({
          ...errorDetails,
          context: { ...errorDetails.context, attempt, maxAttempts, operation: context }
        }, error instanceof Error ? error : undefined);

        // Don't retry if error is not retryable
        if (!errorDetails.retryable || attempt === maxAttempts) {
          break;
        }

        // Calculate delay with exponential backoff
        const delay = errorDetails.retryAfter 
          ? errorDetails.retryAfter * 1000 
          : baseDelay * Math.pow(2, attempt - 1);
        
        console.warn(`Attempt ${attempt}/${maxAttempts} failed for ${context}. Retrying in ${delay}ms...`, {
          error: errorDetails,
          stackId: lastError.details.stackId
        });

        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    throw lastError!;
  }
}

// Error logging utility
export function logError(error: EnhancedError | Error, context?: string): void {
  if (error instanceof EnhancedError) {
    console.error(`[${error.details.severity}] ${context || 'Error'}:`, {
      stackId: error.details.stackId,
      type: error.details.type,
      code: error.details.code,
      message: error.details.message,
      userMessage: error.details.userMessage,
      retryable: error.details.retryable,
      context: error.details.context,
      timestamp: error.details.timestamp,
      stack: error.stack
    });
  } else {
    const errorDetails = normalizeError(error);
    console.error(`[${errorDetails.severity}] ${context || 'Error'}:`, {
      type: errorDetails.type,
      code: errorDetails.code,
      message: errorDetails.message,
      userMessage: errorDetails.userMessage,
      retryable: errorDetails.retryable,
      originalError: error,
      timestamp: new Date().toISOString()
    });
  }
}

// Circuit breaker for failing services
export class CircuitBreaker {
  private failureCount = 0;
  private lastFailureTime = 0;
  private state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED';

  constructor(
    private readonly failureThreshold: number = 5,
    private readonly resetTimeout: number = 60000 // 1 minute
  ) {}

  async execute<T>(operation: () => Promise<T>, context?: string): Promise<T> {
    if (this.state === 'OPEN') {
      if (Date.now() - this.lastFailureTime >= this.resetTimeout) {
        this.state = 'HALF_OPEN';
        console.log(`Circuit breaker ${context} transitioning to HALF_OPEN`);
      } else {
        throw new EnhancedError({
          type: ErrorType.EXTERNAL_SERVICE,
          severity: ErrorSeverity.HIGH,
          code: 'CIRCUIT_BREAKER_OPEN',
          message: 'Service is temporarily unavailable',
          userMessage: 'Service is temporarily unavailable due to repeated failures. Please try again later.',
          retryable: true,
          retryAfter: Math.ceil((this.resetTimeout - (Date.now() - this.lastFailureTime)) / 1000),
          context: { circuitBreakerState: this.state, failureCount: this.failureCount }
        });
      }
    }

    try {
      const result = await operation();
      
      if (this.state === 'HALF_OPEN') {
        this.reset();
        console.log(`Circuit breaker ${context} reset to CLOSED`);
      }
      
      return result;
    } catch (error) {
      this.recordFailure();
      
      if (this.state === 'HALF_OPEN' || this.failureCount >= this.failureThreshold) {
        this.state = 'OPEN';
        this.lastFailureTime = Date.now();
        console.warn(`Circuit breaker ${context} opened due to failures`);
      }
      
      throw error;
    }
  }

  private recordFailure(): void {
    this.failureCount++;
  }

  private reset(): void {
    this.failureCount = 0;
    this.state = 'CLOSED';
  }

  getState(): string {
    return this.state;
  }
}