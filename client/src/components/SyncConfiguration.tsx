import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { ShoppingCart, Package, Warehouse, Users, Tag } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

const entityConfigs = [
  {
    type: "orders",
    title: "Orders",
    description: "Shopify → Odoo only (webhook enabled)",
    icon: ShoppingCart,
    iconColor: "text-blue-600",
    bgColor: "bg-blue-100",
    directions: ["shopify_to_odoo"],
    isLocked: true,
  },
  {
    type: "products",
    title: "Products",
    description: "Bidirectional sync with SKU matching",
    icon: Package,
    iconColor: "text-green-600",
    bgColor: "bg-green-100",
    directions: ["odoo_to_shopify", "shopify_to_odoo"],
    isLocked: false,
  },
  {
    type: "stock",
    title: "Stock Levels",
    description: "Inventory synchronization",
    icon: Warehouse,
    iconColor: "text-orange-600",
    bgColor: "bg-orange-100",
    directions: ["odoo_to_shopify", "shopify_to_odoo"],
    isLocked: false,
  },
  {
    type: "customers",
    title: "Customers",
    description: "Email-based deduplication",
    icon: Users,
    iconColor: "text-purple-600",
    bgColor: "bg-purple-100",
    directions: ["odoo_to_shopify", "shopify_to_odoo"],
    isLocked: false,
  },
  {
    type: "prices",
    title: "Prices",
    description: "GraphQL variant updates",
    icon: Tag,
    iconColor: "text-red-600",
    bgColor: "bg-red-100",
    directions: ["odoo_to_shopify", "shopify_to_odoo"],
    isLocked: false,
  },
];

export default function SyncConfiguration() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: configurations, isLoading } = useQuery({
    queryKey: ["/api/sync/configurations"],
  });

  const updateConfigMutation = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: any }) =>
      apiRequest("POST", `/api/sync/configurations/${id}`, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sync/configurations"] });
      toast({
        title: "Configuration Updated",
        description: "Sync configuration has been saved successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Update Failed",
        description: "Failed to update sync configuration.",
        variant: "destructive",
      });
    },
  });

  const getConfigForEntity = (entityType: string) => {
    return Array.isArray(configurations) ? configurations.find((config: any) => config.entityType === entityType) : undefined;
  };

  const isDirectionEnabled = (entityType: string, direction: string) => {
    const config = getConfigForEntity(entityType);
    if (!config) return false;
    
    // Fix: Only return true if the specific direction is enabled
    if (config.direction === 'bidirectional') {
      return true; // Both directions enabled
    }
    
    return config.direction === direction;
  };

  const handleDirectionToggle = (entityType: string, direction: string, enabled: boolean) => {
    const config = getConfigForEntity(entityType);
    if (!config) return;

    let newDirection = config.direction;
    
    if (direction === 'odoo_to_shopify') {
      if (enabled) {
        newDirection = isDirectionEnabled(entityType, 'shopify_to_odoo') ? 'bidirectional' : 'odoo_to_shopify';
      } else {
        newDirection = isDirectionEnabled(entityType, 'shopify_to_odoo') ? 'shopify_to_odoo' : null;
      }
    } else if (direction === 'shopify_to_odoo') {
      if (enabled) {
        newDirection = isDirectionEnabled(entityType, 'odoo_to_shopify') ? 'bidirectional' : 'shopify_to_odoo';
      } else {
        newDirection = isDirectionEnabled(entityType, 'odoo_to_shopify') ? 'odoo_to_shopify' : null;
      }
    }

    if (newDirection) {
      updateConfigMutation.mutate({
        id: config.id,
        updates: { direction: newDirection }
      });
    }
  };

  const getDirectionLabel = (entityType: string) => {
    const config = getConfigForEntity(entityType);
    if (!config) return "Not configured";
    
    switch (config.direction) {
      case 'bidirectional':
        return 'Bidirectional';
      case 'odoo_to_shopify':
        return 'Odoo → Shopify';
      case 'shopify_to_odoo':
        return 'Shopify → Odoo';
      default:
        return 'Not configured';
    }
  };

  const getScheduleBadge = (entityType: string) => {
    const config = getConfigForEntity(entityType);
    if (!config) return "Manual";
    
    if (entityType === 'orders' || entityType === 'customers') {
      return "Live";
    }
    
    if (config.isAutomatic && config.scheduleInterval) {
      return `${config.scheduleInterval}min`;
    }
    
    return "Manual";
  };

  const getBadgeVariant = (schedule: string) => {
    if (schedule === "Live") return "default";
    if (schedule === "Manual") return "secondary";
    return "outline";
  };

  if (isLoading) {
    return (
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Sync Configuration</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center justify-between py-4 border-b border-border last:border-b-0">
                <div className="flex items-center space-x-4">
                  <div className="w-10 h-10 bg-muted rounded-lg" />
                  <div className="space-y-1">
                    <div className="w-24 h-4 bg-muted rounded" />
                    <div className="w-32 h-3 bg-muted rounded" />
                  </div>
                </div>
                <div className="flex items-center space-x-6">
                  <div className="w-20 h-6 bg-muted rounded" />
                  <div className="w-20 h-6 bg-muted rounded" />
                  <div className="w-12 h-6 bg-muted rounded-full" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mb-8">
      <CardHeader>
        <CardTitle>Sync Configuration</CardTitle>
        <p className="text-sm text-muted-foreground">Configure synchronization direction for each entity type</p>
      </CardHeader>
      
      <CardContent>
        <div className="space-y-6">
          {entityConfigs.map((entity) => {
            const Icon = entity.icon;
            const schedule = getScheduleBadge(entity.type);
            
            return (
              <div key={entity.type} className="flex items-center justify-between py-4 border-b border-border last:border-b-0">
                <div className="flex items-center space-x-4">
                  <div className={`w-10 h-10 ${entity.bgColor} rounded-lg flex items-center justify-center`}>
                    <Icon className={`${entity.iconColor} h-5 w-5`} />
                  </div>
                  <div>
                    <h4 className="font-medium text-foreground">{entity.title}</h4>
                    <p className="text-sm text-muted-foreground">{entity.description}</p>
                    <div className="mt-1">
                      <Badge variant="outline" className="text-xs">
                        Current: {getDirectionLabel(entity.type)}
                      </Badge>
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-6">
                  {entity.directions.includes('odoo_to_shopify') && (
                    <div className="flex items-center space-x-2">
                      <span className="text-sm text-muted-foreground">Odoo → Shopify</span>
                      <Switch
                        checked={isDirectionEnabled(entity.type, 'odoo_to_shopify')}
                        onCheckedChange={(checked) => handleDirectionToggle(entity.type, 'odoo_to_shopify', checked)}
                        disabled={entity.isLocked || updateConfigMutation.isPending}
                        data-testid={`switch-${entity.type}-odoo-to-shopify`}
                      />
                    </div>
                  )}
                  {entity.directions.includes('shopify_to_odoo') && (
                    <div className="flex items-center space-x-2">
                      <span className="text-sm text-muted-foreground">Shopify → Odoo</span>
                      <Switch
                        checked={isDirectionEnabled(entity.type, 'shopify_to_odoo')}
                        onCheckedChange={(checked) => handleDirectionToggle(entity.type, 'shopify_to_odoo', checked)}
                        disabled={entity.isLocked || updateConfigMutation.isPending}
                        data-testid={`switch-${entity.type}-shopify-to-odoo`}
                      />
                    </div>
                  )}
                  <Badge variant={getBadgeVariant(schedule)} className="text-xs">
                    {schedule === "Live" && <div className="w-2 h-2 bg-green-500 rounded-full mr-1 animate-pulse" />}
                    {schedule !== "Live" && schedule !== "Manual" && <div className="w-2 h-2 bg-blue-500 rounded-full mr-1" />}
                    {schedule}
                  </Badge>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
