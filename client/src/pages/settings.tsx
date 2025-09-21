import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Save, TestTube, RefreshCw, AlertCircle, CheckCircle } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

export default function Settings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // Form state for API credentials
  const [odooConfig, setOdooConfig] = useState({
    url: '',
    database: '',
    username: '',
    password: ''
  });
  
  const [shopifyConfig, setShopifyConfig] = useState({
    shopUrl: '',
    accessToken: '',
    apiVersion: '2023-10'
  });

  const { data: connectionStatus } = useQuery({
    queryKey: ["/api/connections/status"],
    refetchInterval: 30000,
  });

  const saveConfigMutation = useMutation({
    mutationFn: ({ service, config }: { service: string; config: any }) =>
      apiRequest("POST", `/api/settings/${service}`, config),
    onSuccess: (data, variables) => {
      toast({
        title: `${variables.service} Settings Saved`,
        description: `Your ${variables.service} configuration has been updated and saved successfully.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/connections/status"] });
    },
    onError: () => {
      toast({
        title: "Save Failed",
        description: "Failed to save configuration. Please try again.",
        variant: "destructive",
      });
    },
  });

  const testConnectionMutation = useMutation({
    mutationFn: async (service: string) => {
      const response = await apiRequest("POST", `/api/connections/test/${service}`);
      return response.json() as Promise<{ success: boolean; message?: string }>;
    },
    onSuccess: (data, service) => {
      toast({
        title: `${service.charAt(0).toUpperCase() + service.slice(1)} Connection Test`,
        description: `${service.charAt(0).toUpperCase() + service.slice(1)} connection ${data.success ? 'established successfully' : 'test failed - please check your credentials'}.`,
        variant: data.success ? "default" : "destructive",
      });
    },
    onError: (error, service) => {
      toast({
        title: `${service.charAt(0).toUpperCase() + service.slice(1)} Test Failed`,
        description: `Unable to test ${service} connection. Please verify your settings and network connectivity.`,
        variant: "destructive",
      });
    },
  });

  const handleSaveOdooConfig = () => {
    saveConfigMutation.mutate({ service: 'odoo', config: odooConfig });
  };

  const handleSaveShopifyConfig = () => {
    saveConfigMutation.mutate({ service: 'shopify', config: shopifyConfig });
  };

  const handleTestConnection = (service: string) => {
    testConnectionMutation.mutate(service);
  };

  const getConnectionStatus = (service: string) => {
    const status = Array.isArray(connectionStatus) 
      ? connectionStatus.find((conn: any) => conn.service === service)
      : null;
    return status?.isConnected || false;
  };

  const getConnectionBadge = (service: string) => {
    const isConnected = getConnectionStatus(service);
    return isConnected ? (
      <Badge variant="default" className="bg-green-100 text-green-800">
        <CheckCircle className="h-3 w-3 mr-1" />
        Connected
      </Badge>
    ) : (
      <Badge variant="destructive" className="bg-red-100 text-red-800">
        <AlertCircle className="h-3 w-3 mr-1" />
        Disconnected
      </Badge>
    );
  };

  return (
    <>
      {/* Header */}
      <header className="bg-card border-b border-border px-6 py-4">
        <div>
          <h2 className="text-2xl font-semibold text-foreground">Settings</h2>
          <p className="text-sm text-muted-foreground">Configure API connections and system settings</p>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-6 overflow-auto">
        <div className="max-w-4xl mx-auto space-y-6">
          
          <Tabs defaultValue="connections" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="connections" data-testid="tab-connections">API Connections</TabsTrigger>
              <TabsTrigger value="sync" data-testid="tab-sync">Sync Settings</TabsTrigger>
              <TabsTrigger value="system" data-testid="tab-system">System</TabsTrigger>
            </TabsList>

            {/* API Connections Tab */}
            <TabsContent value="connections" className="space-y-6">
              
              {/* Odoo Configuration */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center space-x-2">
                        <span>Odoo ERP Configuration</span>
                        {getConnectionBadge('odoo')}
                      </CardTitle>
                      <p className="text-sm text-muted-foreground mt-1">
                        Configure your Odoo server connection settings
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleTestConnection('odoo')}
                      disabled={testConnectionMutation.isPending}
                      data-testid="button-test-odoo"
                    >
                      <TestTube className={`h-4 w-4 mr-2 ${testConnectionMutation.isPending ? 'animate-spin' : ''}`} />
                      Test Connection
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="odoo-url">Server URL</Label>
                      <Input
                        id="odoo-url"
                        placeholder="https://your-odoo.com"
                        value={odooConfig.url}
                        onChange={(e) => setOdooConfig(prev => ({ ...prev, url: e.target.value }))}
                        data-testid="input-odoo-url"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="odoo-database">Database Name</Label>
                      <Input
                        id="odoo-database"
                        placeholder="your-database"
                        value={odooConfig.database}
                        onChange={(e) => setOdooConfig(prev => ({ ...prev, database: e.target.value }))}
                        data-testid="input-odoo-database"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="odoo-username">Username</Label>
                      <Input
                        id="odoo-username"
                        placeholder="admin"
                        value={odooConfig.username}
                        onChange={(e) => setOdooConfig(prev => ({ ...prev, username: e.target.value }))}
                        data-testid="input-odoo-username"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="odoo-password">Password</Label>
                      <Input
                        id="odoo-password"
                        type="password"
                        placeholder="••••••••"
                        value={odooConfig.password}
                        onChange={(e) => setOdooConfig(prev => ({ ...prev, password: e.target.value }))}
                        data-testid="input-odoo-password"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button 
                      onClick={handleSaveOdooConfig}
                      disabled={saveConfigMutation.isPending}
                      data-testid="button-save-odoo"
                    >
                      <Save className="h-4 w-4 mr-2" />
                      Save Odoo Configuration
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Shopify Configuration */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center space-x-2">
                        <span>Shopify Store Configuration</span>
                        {getConnectionBadge('shopify')}
                      </CardTitle>
                      <p className="text-sm text-muted-foreground mt-1">
                        Configure your Shopify store API connection
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleTestConnection('shopify')}
                      disabled={testConnectionMutation.isPending}
                      data-testid="button-test-shopify"
                    >
                      <TestTube className={`h-4 w-4 mr-2 ${testConnectionMutation.isPending ? 'animate-spin' : ''}`} />
                      Test Connection
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="shopify-url">Shop URL</Label>
                      <Input
                        id="shopify-url"
                        placeholder="your-shop.myshopify.com"
                        value={shopifyConfig.shopUrl}
                        onChange={(e) => setShopifyConfig(prev => ({ ...prev, shopUrl: e.target.value }))}
                        data-testid="input-shopify-url"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="shopify-version">API Version</Label>
                      <Input
                        id="shopify-version"
                        placeholder="2023-10"
                        value={shopifyConfig.apiVersion}
                        onChange={(e) => setShopifyConfig(prev => ({ ...prev, apiVersion: e.target.value }))}
                        data-testid="input-shopify-version"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="shopify-token">Access Token</Label>
                    <Input
                      id="shopify-token"
                      type="password"
                      placeholder="shpat_••••••••••••••••••••••••••••••••"
                      value={shopifyConfig.accessToken}
                      onChange={(e) => setShopifyConfig(prev => ({ ...prev, accessToken: e.target.value }))}
                      data-testid="input-shopify-token"
                    />
                    <p className="text-xs text-muted-foreground">
                      Generate a private app access token in your Shopify admin
                    </p>
                  </div>
                  <div className="flex justify-end">
                    <Button 
                      onClick={handleSaveShopifyConfig}
                      disabled={saveConfigMutation.isPending}
                      data-testid="button-save-shopify"
                    >
                      <Save className="h-4 w-4 mr-2" />
                      Save Shopify Configuration
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Sync Settings Tab */}
            <TabsContent value="sync" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>General Sync Settings</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Configure global synchronization behavior
                  </p>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Auto-retry Failed Syncs</Label>
                      <p className="text-sm text-muted-foreground">
                        Automatically retry failed sync operations
                      </p>
                    </div>
                    <Switch data-testid="switch-auto-retry" />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Real-time Webhooks</Label>
                      <p className="text-sm text-muted-foreground">
                        Enable real-time sync via webhooks
                      </p>
                    </div>
                    <Switch defaultChecked data-testid="switch-webhooks" />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Conflict Resolution</Label>
                      <p className="text-sm text-muted-foreground">
                        How to handle data conflicts in bi-directional sync
                      </p>
                    </div>
                    <Badge variant="outline">Last Modified Wins</Badge>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* System Tab */}
            <TabsContent value="system" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>System Information</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <Label className="text-muted-foreground">Application Version</Label>
                      <p className="font-medium">v1.0.0</p>
                    </div>
                    <div>
                      <Label className="text-muted-foreground">Database Status</Label>
                      <p className="font-medium text-green-600">Connected</p>
                    </div>
                    <div>
                      <Label className="text-muted-foreground">WebSocket Status</Label>
                      <p className="font-medium text-green-600">Active</p>
                    </div>
                    <div>
                      <Label className="text-muted-foreground">Last Backup</Label>
                      <p className="font-medium">Never</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader>
                  <CardTitle>Maintenance</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Clear Sync Logs</Label>
                      <p className="text-sm text-muted-foreground">Remove old sync operation logs</p>
                    </div>
                    <Button variant="outline" data-testid="button-clear-logs">
                      Clear Logs
                    </Button>
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Reset Sync Statistics</Label>
                      <p className="text-sm text-muted-foreground">Reset all sync counters to zero</p>
                    </div>
                    <Button variant="outline" data-testid="button-reset-stats">
                      Reset Stats
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </>
  );
}