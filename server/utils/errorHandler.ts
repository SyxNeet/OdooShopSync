export enum ErrorType {
  NETWORK = 'NETWORK',
  AUTHENTICATION = 'AUTHENTICATION',
  VALIDATION = 'VALIDATION',
  BUSINESS_LOGIC = 'BUSINESS_LOGIC',
  EXTERNAL_SERVICE = 'EXTERNAL_SERVICE',
  RATE_LIMIT = 'RATE_LIMIT',
  TIMEOUT = 'TIMEOUT',
  UNKNOWN = 'UNKNOWN'
}

export enum ErrorSeverity {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL'
}

export interface ErrorDetails {
  type: ErrorType;
  severity: ErrorSeverity;
  code: string;
  message: string;
  userMessage: string;
  context?: Record<string, any>;
  retryable: boolean;
  retryAfter?: number; // seconds
  suggestedAction?: string;
}

export class EnhancedError extends Error {
  public readonly details: ErrorDetails;
  public readonly timestamp: Date;
  public readonly stackId: string;

  constructor(details: ErrorDetails, originalError?: Error) {
    super(details.message);
    this.name = 'EnhancedError';
    this.details = details;
    this.timestamp = new Date();
    this.stackId = Math.random().toString(36).substring(2, 15);
    
    if (originalError) {
      this.stack = originalError.stack;
      this.cause = originalError;
    }
  }
}

// Enhanced error categorization
export function categorizeError(error: any): ErrorDetails {
  const message = error?.message || 'Unknown error occurred';
  
  // Network errors
  if (message.includes('ECONNREFUSED') || message.includes('ENOTFOUND') || 
      message.includes('ETIMEDOUT') || message.includes('ECONNRESET')) {
    return {
      type: ErrorType.NETWORK,
      severity: ErrorSeverity.HIGH,
      code: 'NETWORK_ERROR',
      message,
      userMessage: 'Network connection failed. Please check your internet connection and try again.',
      retryable: true,
      retryAfter: 30,
      suggestedAction: 'Check network connectivity and service availability'
    };
  }

  // Authentication errors
  if (message.includes('Authentication failed') || message.includes('Unauthorized') ||
      message.includes('Invalid credentials') || error?.status === 401) {
    return {
      type: ErrorType.AUTHENTICATION,
      severity: ErrorSeverity.HIGH,
      code: 'AUTH_FAILED',
      message,
      userMessage: 'Authentication failed. Please check your credentials and try again.',
      retryable: false,
      suggestedAction: 'Verify API credentials in settings'
    };
  }

  // Rate limiting
  if (message.includes('rate limit') || message.includes('too many requests') || 
      error?.status === 429) {
    return {
      type: ErrorType.RATE_LIMIT,
      severity: ErrorSeverity.MEDIUM,
      code: 'RATE_LIMITED',
      message,
      userMessage: 'Rate limit exceeded. Please wait before trying again.',
      retryable: true,
      retryAfter: 60,
      suggestedAction: 'Wait and retry, or reduce sync frequency'
    };
  }

  // Timeout errors
  if (message.includes('timeout') || message.includes('ETIMEDOUT')) {
    return {
      type: ErrorType.TIMEOUT,
      severity: ErrorSeverity.MEDIUM,
      code: 'TIMEOUT',
      message,
      userMessage: 'Request timed out. The service may be slow or overloaded.',
      retryable: true,
      retryAfter: 15,
      suggestedAction: 'Retry the operation or check service status'
    };
  }

  // Validation errors
  if (message.includes('validation') || message.includes('invalid') ||
      error?.name === 'ZodError' || error?.status === 400) {
    return {
      type: ErrorType.VALIDATION,
      severity: ErrorSeverity.LOW,
      code: 'VALIDATION_ERROR',
      message,
      userMessage: 'Invalid data provided. Please check your input and try again.',
      retryable: false,
      suggestedAction: 'Review and correct the data before retrying'
    };
  }

  // External service errors
  if (message.includes('Shopify') || message.includes('Odoo') || 
      (error?.status >= 500 && error?.status < 600)) {
    return {
      type: ErrorType.EXTERNAL_SERVICE,
      severity: ErrorSeverity.HIGH,
      code: 'EXTERNAL_SERVICE_ERROR',
      message,
      userMessage: 'External service is experiencing issues. Please try again later.',
      retryable: true,
      retryAfter: 120,
      suggestedAction: 'Check service status and retry later'
    };
  }

  // Business logic errors
  if (message.includes('already exists') || message.includes('not found') ||
      message.includes('duplicate')) {
    return {
      type: ErrorType.BUSINESS_LOGIC,
      severity: ErrorSeverity.LOW,
      code: 'BUSINESS_LOGIC_ERROR',
      message,
      userMessage: 'Operation could not be completed due to business rules.',
      retryable: false,
      suggestedAction: 'Review the data and business requirements'
    };
  }

  // Default to unknown error
  return {
    type: ErrorType.UNKNOWN,
    severity: ErrorSeverity.MEDIUM,
    code: 'UNKNOWN_ERROR',
    message,
    userMessage: 'An unexpected error occurred. Please try again or contact support.',
    retryable: true,
    retryAfter: 30,
    suggestedAction: 'Retry the operation or contact support if the problem persists'
  };
}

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
        const errorDetails = categorizeError(error);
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
          stackId: lastError.stackId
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
      stackId: error.stackId,
      type: error.details.type,
      code: error.details.code,
      message: error.details.message,
      userMessage: error.details.userMessage,
      retryable: error.details.retryable,
      context: error.details.context,
      timestamp: error.timestamp.toISOString(),
      stack: error.stack
    });
  } else {
    const errorDetails = categorizeError(error);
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