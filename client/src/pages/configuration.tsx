import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Save, ArrowLeftRight, ArrowRight, ArrowLeft } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";

export default function Configuration() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: configurations, isLoading } = useQuery({
    queryKey: ["/api/sync/configurations"],
  });

  const [localConfigs, setLocalConfigs] = useState<Record<string, any>>({});

  useEffect(() => {
    if (configurations) {
      const configMap = configurations.reduce((acc: any, config: any) => {
        acc[config.entityType] = config;
        return acc;
      }, {});
      setLocalConfigs(configMap);
    }
  }, [configurations]);

  const updateConfigMutation = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: any }) =>
      apiRequest("POST", `/api/sync/configurations/${id}`, updates),
    onSuccess: () => {
      toast({
        title: "Configuration Updated",
        description: "Sync configuration has been saved successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/sync/configurations"] });
    },
    onError: () => {
      toast({
        title: "Update Failed",
        description: "Failed to update sync configuration.",
        variant: "destructive",
      });
    },
  });

  const handleConfigUpdate = (entityType: string, field: string, value: any) => {
    setLocalConfigs(prev => ({
      ...prev,
      [entityType]: {
        ...prev[entityType],
        [field]: value
      }
    }));
  };

  const saveConfiguration = (entityType: string) => {
    const config = localConfigs[entityType];
    if (config) {
      updateConfigMutation.mutate({ id: config.id, updates: config });
    }
  };

  const getDirectionIcon = (direction: string) => {
    switch (direction) {
      case 'bidirectional':
        return <ArrowLeftRight className="h-4 w-4" />;
      case 'odoo_to_shopify':
        return <ArrowRight className="h-4 w-4" />;
      case 'shopify_to_odoo':
        return <ArrowLeft className="h-4 w-4" />;
      default:
        return <ArrowLeftRight className="h-4 w-4" />;
    }
  };

  const getDirectionLabel = (direction: string) => {
    switch (direction) {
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

  const entities = [
    {
      key: 'orders',
      title: 'Orders',
      description: 'Synchronize customer orders between systems',
      defaultDirection: 'shopify_to_odoo'
    },
    {
      key: 'products',
      title: 'Products',
      description: 'Sync product catalog and inventory data',
      defaultDirection: 'bidirectional'
    },
    {
      key: 'customers',
      title: 'Customers',
      description: 'Keep customer information synchronized',
      defaultDirection: 'bidirectional'
    },
    {
      key: 'stock',
      title: 'Stock/Inventory',
      description: 'Update inventory levels and stock quantities',
      defaultDirection: 'odoo_to_shopify'
    },
    {
      key: 'prices',
      title: 'Prices',
      description: 'Sync product pricing information',
      defaultDirection: 'odoo_to_shopify'
    }
  ];

  if (isLoading) {
    return (
      <>
        <header className="bg-card border-b border-border px-6 py-4">
          <div>
            <h2 className="text-2xl font-semibold text-foreground">Configuration</h2>
            <p className="text-sm text-muted-foreground">Configure sync settings and API connections</p>
          </div>
        </header>
        <main className="flex-1 p-6 overflow-auto">
          <div className="text-center py-8">Loading configuration...</div>
        </main>
      </>
    );
  }

  return (
    <>
      <header className="bg-card border-b border-border px-6 py-4">
        <div>
          <h2 className="text-2xl font-semibold text-foreground">Configuration</h2>
          <p className="text-sm text-muted-foreground">Configure sync settings and API connections</p>
        </div>
      </header>

      <main className="flex-1 p-6 overflow-auto">
        <div className="max-w-4xl mx-auto space-y-6">

          {/* Global Settings */}
          <Card>
            <CardHeader>
              <CardTitle>Global Sync Settings</CardTitle>
              <p className="text-sm text-muted-foreground">
                Configure general synchronization behavior
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Enable Automatic Sync</Label>
                  <p className="text-sm text-muted-foreground">
                    Enable automatic synchronization based on scheduled intervals
                  </p>
                </div>
                <Switch defaultChecked data-testid="switch-auto-sync" />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Conflict Resolution Strategy</Label>
                  <p className="text-sm text-muted-foreground">
                    How to handle conflicts during bidirectional sync
                  </p>
                </div>
                <Select defaultValue="last_modified">
                  <SelectTrigger className="w-48" data-testid="select-conflict-resolution">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="last_modified">Last Modified Wins</SelectItem>
                    <SelectItem value="manual">Manual Resolution</SelectItem>
                    <SelectItem value="priority">Source Priority</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Entity-Specific Configurations */}
          {entities.map((entity) => {
            const config = localConfigs[entity.key] || {};
            const currentDirection = config.direction || entity.defaultDirection;

            return (
              <Card key={entity.key}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center space-x-2">
                        <span>{entity.title}</span>
                        <Badge variant="outline" className="flex items-center space-x-1">
                          {getDirectionIcon(currentDirection)}
                          <span>{getDirectionLabel(currentDirection)}</span>
                        </Badge>
                      </CardTitle>
                      <p className="text-sm text-muted-foreground mt-1">
                        {entity.description}
                      </p>
                    </div>
                    <Button
                      onClick={() => saveConfiguration(entity.key)}
                      disabled={updateConfigMutation.isPending}
                      size="sm"
                      data-testid={`button-save-${entity.key}`}
                    >
                      <Save className="h-4 w-4 mr-2" />
                      Save
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Sync Direction</Label>
                      <Select
                        value={currentDirection}
                        onValueChange={(value) => handleConfigUpdate(entity.key, 'direction', value)}
                        data-testid={`select-direction-${entity.key}`}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="bidirectional">
                            <div className="flex items-center space-x-2">
                              <ArrowLeftRight className="h-4 w-4" />
                              <span>Bidirectional</span>
                            </div>
                          </SelectItem>
                          <SelectItem value="odoo_to_shopify">
                            <div className="flex items-center space-x-2">
                              <ArrowRight className="h-4 w-4" />
                              <span>Odoo → Shopify</span>
                            </div>
                          </SelectItem>
                          <SelectItem value="shopify_to_odoo">
                            <div className="flex items-center space-x-2">
                              <ArrowLeft className="h-4 w-4" />
                              <span>Shopify → Odoo</span>
                            </div>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Auto Sync Frequency</Label>
                      <Select
                        value={config.frequency || 'hourly'}
                        onValueChange={(value) => handleConfigUpdate(entity.key, 'frequency', value)}
                        data-testid={`select-frequency-${entity.key}`}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="realtime">Real-time</SelectItem>
                          <SelectItem value="5min">Every 5 minutes</SelectItem>
                          <SelectItem value="15min">Every 15 minutes</SelectItem>
                          <SelectItem value="30min">Every 30 minutes</SelectItem>
                          <SelectItem value="hourly">Hourly</SelectItem>
                          <SelectItem value="daily">Daily</SelectItem>
                          <SelectItem value="manual">Manual only</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Enable {entity.title} Sync</Label>
                      <p className="text-sm text-muted-foreground">
                        Enable or disable synchronization for {entity.title.toLowerCase()}
                      </p>
                    </div>
                    <Switch
                      checked={config.enabled !== false}
                      onCheckedChange={(checked) => handleConfigUpdate(entity.key, 'enabled', checked)}
                      data-testid={`switch-enabled-${entity.key}`}
                    />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </main>
    </>
  );
}