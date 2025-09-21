import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle, FolderSync, AlertTriangle } from "lucide-react";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useState, useEffect } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import EnhancedErrorDisplay, { type ErrorDetails } from "@/components/EnhancedErrorDisplay";

interface ActivityItem {
  id: string;
  type: 'success' | 'progress' | 'error';
  message: string;
  direction: string;
  timestamp: Date;
  errorDetails?: ErrorDetails;
}

export default function ActivityFeed() {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const socket = useWebSocket();

  useEffect(() => {
    if (!socket) return;

    const handleMessage = (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data);
        
        // Convert WebSocket messages to activity items
        let activityItem: ActivityItem | null = null;
        
        switch (data.type) {
          case 'order_synced':
            activityItem = {
              id: `${Date.now()}-${Math.random()}`,
              type: 'success',
              message: `Order ${data.orderId} synced successfully`,
              direction: 'Shopify → Odoo',
              timestamp: new Date(),
            };
            break;
          case 'product_synced':
            activityItem = {
              id: `${Date.now()}-${Math.random()}`,
              type: 'success',
              message: `Product synced successfully`,
              direction: data.direction === 'odoo_to_shopify' ? 'Odoo → Shopify' : 'Shopify → Odoo',
              timestamp: new Date(),
            };
            break;
          case 'sync_started':
            activityItem = {
              id: `${Date.now()}-${Math.random()}`,
              type: 'progress',
              message: `${data.entity.charAt(0).toUpperCase() + data.entity.slice(1)} sync started`,
              direction: 'In progress',
              timestamp: new Date(),
            };
            break;
          case 'order_sync_failed':
          case 'sync_failed':
            // Parse enhanced error information from WebSocket data
            const errorDetails: ErrorDetails = {
              type: data.errorCode?.includes('AUTH') ? 'AUTHENTICATION' : 
                    data.errorCode?.includes('RATE') ? 'RATE_LIMIT' :
                    data.errorCode?.includes('NETWORK') ? 'NETWORK' : 'EXTERNAL_SERVICE',
              severity: data.errorCode?.includes('AUTH') ? 'HIGH' : 'MEDIUM',
              code: data.errorCode || 'SYNC_FAILED',
              message: data.error || 'Sync operation failed',
              userMessage: data.error || 'Synchronization failed. Please try again.',
              retryable: data.retryable !== false,
              retryAfter: data.retryAfter || 30,
              suggestedAction: data.errorCode?.includes('AUTH') ? 
                'Check API credentials in Settings' : 
                'Check connection and try again',
              timestamp: new Date().toISOString()
            };
            
            activityItem = {
              id: `${Date.now()}-${Math.random()}`,
              type: 'error',
              message: data.error || 'Sync operation failed',
              direction: 'Error',
              timestamp: new Date(),
              errorDetails
            };
            break;
        }
        
        if (activityItem) {
          setActivities(prev => [activityItem!, ...prev.slice(0, 49)]); // Keep last 50 items
        }
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error);
      }
    };

    socket.addEventListener('message', handleMessage);
    
    return () => {
      socket.removeEventListener('message', handleMessage);
    };
  }, [socket]);

  const getIcon = (type: string) => {
    switch (type) {
      case 'success':
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'progress':
        return <FolderSync className="h-4 w-4 text-blue-600 animate-spin" />;
      case 'error':
        return <AlertTriangle className="h-4 w-4 text-red-600" />;
      default:
        return <CheckCircle className="h-4 w-4 text-gray-600" />;
    }
  };

  const getBackgroundColor = (type: string) => {
    switch (type) {
      case 'success':
        return 'bg-green-100';
      case 'progress':
        return 'bg-blue-100';
      case 'error':
        return 'bg-red-100';
      default:
        return 'bg-gray-100';
    }
  };

  const formatTimestamp = (timestamp: Date) => {
    const now = new Date();
    const diff = now.getTime() - timestamp.getTime();
    const minutes = Math.floor(diff / 60000);
    
    if (minutes < 1) return 'Just now';
    if (minutes === 1) return '1 minute ago';
    if (minutes < 60) return `${minutes} minutes ago`;
    
    const hours = Math.floor(minutes / 60);
    if (hours === 1) return '1 hour ago';
    if (hours < 24) return `${hours} hours ago`;
    
    return timestamp.toLocaleDateString();
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Real-time Activity</CardTitle>
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            <span className="text-xs text-muted-foreground">Live</span>
          </div>
        </div>
      </CardHeader>
      
      <CardContent>
        <ScrollArea className="h-80">
          <div className="space-y-4">
            {activities.length === 0 ? (
              <div className="text-center text-muted-foreground py-8">
                <FolderSync className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No recent activity</p>
                <p className="text-xs">Activity will appear here as syncs occur</p>
              </div>
            ) : (
              activities.map((activity) => (
                <div key={activity.id} className="space-y-2" data-testid={`activity-${activity.type}`}>
                  {activity.type === 'error' && activity.errorDetails ? (
                    <EnhancedErrorDisplay
                      error={activity.errorDetails}
                      title={`${activity.direction} Failed`}
                      showRetryButton={false}
                      className=""
                      data-testid="activity-error"
                    />
                  ) : (
                    <div className="flex items-start space-x-3">
                      <div className={`w-8 h-8 ${getBackgroundColor(activity.type)} rounded-full flex items-center justify-center flex-shrink-0`}>
                        {getIcon(activity.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground">{activity.message}</p>
                        <p className="text-xs text-muted-foreground">
                          {activity.direction} • {formatTimestamp(activity.timestamp)}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
