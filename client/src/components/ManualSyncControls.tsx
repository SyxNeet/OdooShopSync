import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShoppingCart, Package, Warehouse, Users, Tag, FolderSync } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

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

  const createSyncMutation = (endpoint: string, entityTitle: string) =>
    useMutation({
      mutationFn: () => apiRequest("POST", endpoint),
      onSuccess: () => {
        toast({
          title: "FolderSync Started",
          description: `${entityTitle} synchronization has been initiated.`,
        });
        queryClient.invalidateQueries({ queryKey: ["/api/sync/operations"] });
      },
      onError: () => {
        toast({
          title: "FolderSync Failed",
          description: `Failed to start ${entityTitle.toLowerCase()} synchronization.`,
          variant: "destructive",
        });
      },
    });

  const syncMutations = syncEntities.reduce((acc, entity) => {
    acc[entity.type] = createSyncMutation(entity.endpoint, entity.title);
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
            
            return (
              <div key={entity.type} className="flex items-center justify-between p-4 bg-muted rounded-lg">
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
                  FolderSync Now
                </Button>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
