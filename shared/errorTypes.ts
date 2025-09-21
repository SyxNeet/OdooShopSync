// Shared error types for consistent error handling across frontend and backend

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
  timestamp?: string;
  stackId?: string;
}

// Standard API error response format
export interface ApiErrorResponse {
  error: {
    message: string;
    code?: string;
    details?: ErrorDetails;
  };
  success: false;
}

// Standard API success response format
export interface ApiSuccessResponse<T = any> {
  data: T;
  success: true;
}

export type ApiResponse<T = any> = ApiSuccessResponse<T> | ApiErrorResponse;

// Helper function to create error details
export function createErrorDetails(
  type: ErrorType,
  severity: ErrorSeverity,
  code: string,
  message: string,
  userMessage: string,
  options?: {
    context?: Record<string, any>;
    retryable?: boolean;
    retryAfter?: number;
    suggestedAction?: string;
  }
): ErrorDetails {
  return {
    type,
    severity,
    code,
    message,
    userMessage,
    context: options?.context,
    retryable: options?.retryable ?? false,
    retryAfter: options?.retryAfter,
    suggestedAction: options?.suggestedAction,
    timestamp: new Date().toISOString(),
    stackId: Math.random().toString(36).substring(2, 15)
  };
}

// Enhanced Error class that can be used across frontend and backend
export class EnhancedError extends Error {
  public readonly details: ErrorDetails;

  constructor(details: ErrorDetails, originalError?: Error) {
    super(details.message);
    this.name = 'EnhancedError';
    this.details = details;
    
    if (originalError) {
      this.stack = originalError.stack;
      this.cause = originalError;
    }
  }

  // Convert to JSON for API responses
  toJSON() {
    return {
      name: this.name,
      message: this.message,
      details: this.details,
      stack: this.stack
    };
  }

  // Check if error is retryable
  isRetryable(): boolean {
    return this.details.retryable;
  }

  // Get user-friendly message
  getUserMessage(): string {
    return this.details.userMessage;
  }
}

// Type guard to check if an error is an EnhancedError
export function isEnhancedError(error: any): error is EnhancedError {
  return error instanceof EnhancedError || 
         (error && typeof error === 'object' && error.details && error.details.type);
}

// Convert any error to ErrorDetails format
export function normalizeError(error: any): ErrorDetails {
  if (isEnhancedError(error)) {
    return error.details;
  }

  const message = error?.message || 'Unknown error occurred';

  // Network errors
  if (message.includes('ECONNREFUSED') || message.includes('ENOTFOUND') || 
      message.includes('ETIMEDOUT') || message.includes('ECONNRESET')) {
    return createErrorDetails(
      ErrorType.NETWORK,
      ErrorSeverity.HIGH,
      'NETWORK_ERROR',
      message,
      'Network connection failed. Please check your internet connection and try again.',
      { 
        retryable: true, 
        retryAfter: 30,
        suggestedAction: 'Check network connectivity and service availability'
      }
    );
  }

  // Authentication errors
  if (message.includes('Authentication failed') || message.includes('Unauthorized') ||
      message.includes('Invalid credentials') || error?.status === 401) {
    return createErrorDetails(
      ErrorType.AUTHENTICATION,
      ErrorSeverity.HIGH,
      'AUTH_FAILED',
      message,
      'Authentication failed. Please check your credentials and try again.',
      { 
        retryable: false,
        suggestedAction: 'Verify credentials and authentication settings'
      }
    );
  }

  // Validation errors
  if (message.includes('validation') || message.includes('invalid') || error?.status === 400) {
    return createErrorDetails(
      ErrorType.VALIDATION,
      ErrorSeverity.MEDIUM,
      'VALIDATION_ERROR',
      message,
      'Invalid input provided. Please check your data and try again.',
      { 
        retryable: false,
        suggestedAction: 'Review and correct the input data'
      }
    );
  }

  // Rate limit errors
  if (message.includes('rate limit') || message.includes('too many requests') || error?.status === 429) {
    return createErrorDetails(
      ErrorType.RATE_LIMIT,
      ErrorSeverity.MEDIUM,
      'RATE_LIMIT_EXCEEDED',
      message,
      'Too many requests. Please wait a moment and try again.',
      { 
        retryable: true,
        retryAfter: 60,
        suggestedAction: 'Wait before retrying the operation'
      }
    );
  }

  // Timeout errors
  if (message.includes('timeout') || message.includes('timed out')) {
    return createErrorDetails(
      ErrorType.TIMEOUT,
      ErrorSeverity.MEDIUM,
      'TIMEOUT_ERROR',
      message,
      'The operation timed out. Please try again.',
      { 
        retryable: true,
        retryAfter: 30,
        suggestedAction: 'Retry the operation or check service status'
      }
    );
  }

  // External service errors
  if (message.includes('API error') || message.includes('service unavailable') || error?.status >= 500) {
    return createErrorDetails(
      ErrorType.EXTERNAL_SERVICE,
      ErrorSeverity.HIGH,
      'EXTERNAL_SERVICE_ERROR',
      message,
      'External service is currently unavailable. Please try again later.',
      { 
        retryable: true,
        retryAfter: 120,
        suggestedAction: 'Check service status and retry later'
      }
    );
  }

  // Default unknown error
  return createErrorDetails(
    ErrorType.UNKNOWN,
    ErrorSeverity.MEDIUM,
    'UNKNOWN_ERROR',
    message,
    'An unexpected error occurred. Please try again.',
    { 
      retryable: true,
      retryAfter: 30,
      suggestedAction: 'Try again or contact support if the issue persists'
    }
  );
}