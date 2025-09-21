import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  AlertCircle, 
  XCircle, 
  Clock, 
  Wifi, 
  Key, 
  RefreshCw, 
  Shield, 
  AlertTriangle,
  Info,
  ExternalLink
} from "lucide-react";
import { useState } from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ErrorDetails } from "../../../shared/errorTypes";

interface EnhancedErrorDisplayProps {
  error: ErrorDetails | string;
  title?: string;
  showDetails?: boolean;
  showRetryButton?: boolean;
  onRetry?: () => void;
  className?: string;
}

const getErrorIcon = (type: string, severity: string) => {
  if (type === 'NETWORK') return <Wifi className="h-4 w-4" />;
  if (type === 'AUTHENTICATION') return <Key className="h-4 w-4" />;
  if (type === 'RATE_LIMIT') return <Clock className="h-4 w-4" />;
  if (type === 'TIMEOUT') return <Clock className="h-4 w-4" />;
  if (type === 'EXTERNAL_SERVICE') return <Shield className="h-4 w-4" />;
  
  if (severity === 'CRITICAL') return <XCircle className="h-4 w-4" />;
  if (severity === 'HIGH') return <AlertCircle className="h-4 w-4" />;
  if (severity === 'MEDIUM') return <AlertTriangle className="h-4 w-4" />;
  
  return <Info className="h-4 w-4" />;
};

const getErrorVariant = (severity: string): "default" | "destructive" => {
  return severity === 'CRITICAL' || severity === 'HIGH' ? 'destructive' : 'default';
};

const getTypeColor = (type: string): string => {
  const colors: Record<string, string> = {
    NETWORK: 'bg-blue-100 text-blue-800',
    AUTHENTICATION: 'bg-red-100 text-red-800', 
    VALIDATION: 'bg-yellow-100 text-yellow-800',
    BUSINESS_LOGIC: 'bg-orange-100 text-orange-800',
    EXTERNAL_SERVICE: 'bg-purple-100 text-purple-800',
    RATE_LIMIT: 'bg-indigo-100 text-indigo-800',
    TIMEOUT: 'bg-gray-100 text-gray-800',
    UNKNOWN: 'bg-gray-100 text-gray-800'
  };
  return colors[type] || colors.UNKNOWN;
};

const formatTimeUntilRetry = (retryAfter?: number): string => {
  if (!retryAfter) return '';
  if (retryAfter < 60) return `${retryAfter}s`;
  if (retryAfter < 3600) return `${Math.ceil(retryAfter / 60)}m`;
  return `${Math.ceil(retryAfter / 3600)}h`;
};

// Generate descriptive title based on error type
const getDefaultTitle = (errorDetails: ErrorDetails): string => {
  const titleMap: Record<string, string> = {
    NETWORK: 'Connection Error',
    AUTHENTICATION: 'Authentication Failed',
    VALIDATION: 'Invalid Data',
    BUSINESS_LOGIC: 'Business Rule Violation',
    EXTERNAL_SERVICE: 'Service Unavailable',
    RATE_LIMIT: 'Too Many Requests',
    TIMEOUT: 'Request Timeout',
    UNKNOWN: 'Unexpected Error'
  };
  return titleMap[errorDetails.type] || 'Error Occurred';
};

export default function EnhancedErrorDisplay({ 
  error, 
  title, 
  showDetails = true, 
  showRetryButton = true,
  onRetry,
  className = ""
}: EnhancedErrorDisplayProps) {
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  
  // Handle simple string errors
  if (typeof error === 'string') {
    const defaultTitle = title || 'System Error';
    return (
      <Alert variant="destructive" className={className} data-testid="error-alert">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle data-testid="error-title">{defaultTitle}</AlertTitle>
        <AlertDescription data-testid="error-message">{error}</AlertDescription>
      </Alert>
    );
  }

  const errorDetails = error as ErrorDetails;
  const icon = getErrorIcon(errorDetails.type, errorDetails.severity);
  const variant = getErrorVariant(errorDetails.severity);
  const typeColor = getTypeColor(errorDetails.type);
  const finalTitle = title || getDefaultTitle(errorDetails);

  return (
    <Alert variant={variant} className={`${className} space-y-3`} data-testid="enhanced-error-alert">
      <div className="flex items-start justify-between">
        <div className="flex items-center space-x-2">
          {icon}
          <AlertTitle className="text-sm font-medium" data-testid="error-title">
            {finalTitle}
          </AlertTitle>
          <Badge variant="outline" className={typeColor} data-testid={`error-type-${errorDetails.type.toLowerCase()}`}>
            {errorDetails.type.replace('_', ' ')}
          </Badge>
          {errorDetails.severity && (
            <Badge 
              variant={errorDetails.severity === 'CRITICAL' ? 'destructive' : 'secondary'}
              data-testid={`error-severity-${errorDetails.severity.toLowerCase()}`}
            >
              {errorDetails.severity}
            </Badge>
          )}
        </div>
      </div>
      
      <AlertDescription className="space-y-2" data-testid="error-description">
        <p className="text-sm" data-testid="error-user-message">{errorDetails.userMessage}</p>
        
        {errorDetails.suggestedAction && (
          <div className="flex items-center space-x-2 text-sm text-muted-foreground">
            <Info className="h-3 w-3" />
            <span data-testid="error-suggested-action">{errorDetails.suggestedAction}</span>
          </div>
        )}
        
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            {errorDetails.retryable && (
              <div className="flex items-center space-x-2">
                <Badge variant="outline" className="bg-green-50 text-green-700" data-testid="error-retryable">
                  <RefreshCw className="h-3 w-3 mr-1" />
                  Retryable
                </Badge>
                {errorDetails.retryAfter && (
                  <span className="text-xs text-muted-foreground" data-testid="error-retry-time">
                    Retry in {formatTimeUntilRetry(errorDetails.retryAfter)}
                  </span>
                )}
              </div>
            )}
            
            {errorDetails.timestamp && (
              <span className="text-xs text-muted-foreground" data-testid="error-timestamp">
                {new Date(errorDetails.timestamp).toLocaleString()}
              </span>
            )}
          </div>
          
          <div className="flex items-center space-x-2">
            {showRetryButton && errorDetails.retryable && onRetry && (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={onRetry}
                data-testid="button-retry"
                className="h-7 text-xs"
              >
                <RefreshCw className="h-3 w-3 mr-1" />
                Retry Now
              </Button>
            )}
            
            {showDetails && (
              <Collapsible open={isDetailsOpen} onOpenChange={setIsDetailsOpen}>
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-7 text-xs" data-testid="button-toggle-details">
                    {isDetailsOpen ? 'Hide' : 'Show'} Details
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className="space-y-2 mt-2">
                  <div className="p-3 bg-muted rounded-lg space-y-2 text-xs">
                    {errorDetails.code && (
                      <div className="flex justify-between">
                        <span className="font-medium">Error Code:</span>
                        <code className="bg-background px-1 rounded" data-testid="error-code">{errorDetails.code}</code>
                      </div>
                    )}
                    
                    {errorDetails.stackId && (
                      <div className="flex justify-between">
                        <span className="font-medium">Stack ID:</span>
                        <code className="bg-background px-1 rounded" data-testid="error-stack-id">{errorDetails.stackId}</code>
                      </div>
                    )}
                    
                    <div className="flex justify-between">
                      <span className="font-medium">Technical Message:</span>
                      <code className="bg-background px-1 rounded text-right max-w-[200px] break-words" data-testid="error-technical-message">
                        {errorDetails.message}
                      </code>
                    </div>
                    
                    {errorDetails.context && Object.keys(errorDetails.context).length > 0 && (
                      <div className="space-y-1">
                        <span className="font-medium">Context:</span>
                        <pre className="bg-background p-2 rounded text-[10px] overflow-x-auto" data-testid="error-context">
                          {JSON.stringify(errorDetails.context, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            )}
          </div>
        </div>
      </AlertDescription>
    </Alert>
  );
}

// Helper component for displaying multiple errors
export function ErrorList({ 
  errors, 
  title = "Multiple Errors Occurred",
  className = "" 
}: { 
  errors: (ErrorDetails | string)[]; 
  title?: string;
  className?: string;
}) {
  if (errors.length === 0) return null;
  
  if (errors.length === 1) {
    return <EnhancedErrorDisplay error={errors[0]} title={title} className={className} />;
  }
  
  return (
    <div className={`space-y-2 ${className}`} data-testid="error-list">
      <h4 className="font-medium text-sm text-destructive" data-testid="error-list-title">
        {title} ({errors.length} errors)
      </h4>
      {errors.map((error, index) => (
        <EnhancedErrorDisplay 
          key={index} 
          error={error} 
          showDetails={false}
          showRetryButton={false}
          className="border-l-4 border-l-destructive ml-2"
          data-testid={`error-item-${index}`}
        />
      ))}
    </div>
  );
}