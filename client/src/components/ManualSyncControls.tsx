import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShoppingCart, Package, Warehouse, Users, Tag, FolderSync } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import EnhancedErrorDisplay from "@/components/EnhancedErrorDisplay";
import { type ErrorDetails } from "@shared/errorTypes";
import { useState } from "react";

const syncEntities = [
  {
    type: "orders",
    title: "Orders",
    icon: ShoppingCart,
    iconColor: "text-blue-600",
    endpoint: "/api/sync/orders",
  },
  {
    type: "products",
    title: "Products",
    icon: Package,
    iconColor: "text-green-600",
    endpoint: "/api/sync/products",
  },
  {
    type: "stock",
    title: "Stock",
    icon: Warehouse,
    iconColor: "text-orange-600",
    endpoint: "/api/sync/stock",
  },
  {
    type: "customers",
    title: "Customers",
    icon: Users,
    iconColor: "text-purple-600",
    endpoint: "/api/sync/customers",
  },
  {
    type: "prices",
    title: "Prices",
    icon: Tag,
    iconColor: "text-red-600",
    endpoint: "/api/sync/prices",
  },
];

export default function ManualSyncControls() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [syncErrors, setSyncErrors] = useState<Record<string, ErrorDetails | null>>({});

  const parseErrorResponse = (error: any): ErrorDetails | null => {
    // Check if it's already an enhanced error from the backend
    if (error?.response?.data?.errorCode) {
      return {
        type: error.response.data.errorType || 'UNKNOWN',
        severity: error.response.data.errorSeverity || 'MEDIUM',
        code: error.response.data.errorCode,
        message: error.response.data.message || 'Unknown error',
        userMessage: error.response.data.userMessage || 'An error occurred',
        retryable: error.response.data.retryable || false,
        retryAfter: error.response.data.retryAfter,
        suggestedAction: error.response.data.suggestedAction,
        timestamp: new Date().toISOString()
      };
    }
    
    // Parse standard HTTP errors
    const status = error?.status || error?.response?.status;
    const message = error?.message || 'Unknown error occurred';
    
    if (status === 401) {
      return {
        type: 'AUTHENTICATION',
        severity: 'HIGH',
        code: 'AUTH_REQUIRED',
        message: message,
        userMessage: 'Authentication required. Please check your API credentials.',
        retryable: false,
        suggestedAction: 'Check API keys in Settings page',
        timestamp: new Date().toISOString()
      };
    }
    
    if (status === 429) {
      return {
        type: 'RATE_LIMIT',
        severity: 'MEDIUM',
        code: 'RATE_LIMITED',
        message: message,
        userMessage: 'Too many requests. Please wait before trying again.',
        retryable: true,
        retryAfter: 60,
        suggestedAction: 'Wait a moment and try again',
        timestamp: new Date().toISOString()
      };
    }
    
    if (status >= 500) {
      return {
        type: 'EXTERNAL_SERVICE',
        severity: 'HIGH',
        code: 'SERVICE_ERROR',
        message: message,
        userMessage: 'Service temporarily unavailable. Please try again later.',
        retryable: true,
        retryAfter: 30,
        suggestedAction: 'Try again in a few moments',
        timestamp: new Date().toISOString()
      };
    }
    
    return {
      type: 'UNKNOWN',
      severity: 'MEDIUM',
      code: 'SYNC_FAILED',
      message: message,
      userMessage: 'Failed to start synchronization. Please try again.',
      retryable: true,
      retryAfter: 15,
      suggestedAction: 'Check your connection and try again',
      timestamp: new Date().toISOString()
    };
  };

  const createSyncMutation = (endpoint: string, entityTitle: string, entityType: string) =>
    useMutation({
      mutationFn: () => apiRequest("POST", endpoint),
      onSuccess: () => {
        // Clear any previous errors for this entity
        setSyncErrors(prev => ({ ...prev, [entityType]: null }));
        
        toast({
          title: "Sync Started",
          description: `${entityTitle} synchronization has been initiated.`,
        });
        queryClient.invalidateQueries({ queryKey: ["/api/sync/operations"] });
      },
      onError: (error) => {
        const errorDetails = parseErrorResponse(error);
        setSyncErrors(prev => ({ ...prev, [entityType]: errorDetails }));
        
        // Still show toast for immediate feedback
        toast({
          title: `${entityTitle} Sync Failed`,
          description: `Unable to synchronize ${entityTitle.toLowerCase()} data. Please check your connection and try again.`,
          variant: "destructive",
        });
      },
    });

  const syncMutations = syncEntities.reduce((acc, entity) => {
    acc[entity.type] = createSyncMutation(entity.endpoint, entity.title, entity.type);
    return acc;
  }, {} as Record<string, any>);

  const handleSync = (entityType: string) => {
    syncMutations[entityType]?.mutate();
  };

  const getLastSyncTime = (entityType: string) => {
    // This would typically come from the sync operations query
    // For now, return mock data
    const times: Record<string, string> = {
      orders: "2 minutes ago",
      products: "15 minutes ago",
      stock: "30 minutes ago",
      customers: "5 minutes ago",
      prices: "1 hour ago",
    };
    return times[entityType] || "Never";
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Manual FolderSync Controls</CardTitle>
        <p className="text-sm text-muted-foreground">Trigger individual entity synchronization</p>
      </CardHeader>
      
      <CardContent>
        <div className="space-y-4">
          {syncEntities.map((entity) => {
            const Icon = entity.icon;
            const isPending = syncMutations[entity.type]?.isPending;
            
            const entityError = syncErrors[entity.type];
            
            return (
              <div key={entity.type} className="space-y-2">
                <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                  <div className="flex items-center space-x-3">
                    <Icon className={`${entity.iconColor} h-5 w-5`} />
                    <div>
                      <p className="font-medium text-foreground">{entity.title}</p>
                      <p className="text-xs text-muted-foreground">
                        Last: {getLastSyncTime(entity.type)}
                      </p>
                    </div>
                  </div>
                  <Button
                    onClick={() => handleSync(entity.type)}
                    disabled={isPending}
                    className="bg-primary text-primary-foreground hover:bg-primary/90"
                    size="sm"
                    data-testid={`button-sync-${entity.type}`}
                  >
                    <FolderSync className={`mr-2 h-4 w-4 ${isPending ? 'animate-spin' : ''}`} />
                    Sync Now
                  </Button>
                </div>
                
                {entityError && (
                  <EnhancedErrorDisplay
                    error={entityError}
                    title={`${entity.title} Sync Error`}
                    showRetryButton={true}
                    onRetry={() => handleSync(entity.type)}
                    className="mx-4"
                    data-testid={`error-${entity.type}`}
                  />
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
