import StatusCards from "@/components/StatusCards";
import SyncConfiguration from "@/components/SyncConfiguration";
import ActivityFeed from "@/components/ActivityFeed";
import ManualSyncControls from "@/components/ManualSyncControls";
import SyncLogsTable from "@/components/SyncLogsTable";
import { Button } from "@/components/ui/button";
import { Download, RefreshCw } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function Dashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const syncAllMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/sync/all"),
    onSuccess: () => {
      toast({
        title: "Sync Started",
        description: "Full synchronization has been initiated across all entities.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/sync/operations"] });
    },
    onError: () => {
      toast({
        title: "Sync Failed",
        description: "Failed to start synchronization. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSyncAll = () => {
    syncAllMutation.mutate();
  };

  const handleExportLogs = () => {
    // TODO: Implement log export functionality
    toast({
      title: "Export Started",
      description: "Log export will be available for download shortly.",
    });
  };

  return (
    <>
      {/* Header */}
      <header className="bg-card border-b border-border px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-semibold text-foreground">Sync Dashboard</h2>
            <p className="text-sm text-muted-foreground">Monitor and manage your Odoo-Shopify synchronization</p>
          </div>
          <div className="flex items-center space-x-3">
            <Button 
              onClick={handleSyncAll}
              disabled={syncAllMutation.isPending}
              className="bg-primary text-primary-foreground hover:bg-primary/90"
              data-testid="button-sync-all"
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${syncAllMutation.isPending ? 'animate-spin' : ''}`} />
              Sync All
            </Button>
            <Button 
              variant="secondary"
              onClick={handleExportLogs}
              data-testid="button-export-logs"
            >
              <Download className="mr-2 h-4 w-4" />
              Export Logs
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-6 overflow-auto">
        {/* Status Cards */}
        <StatusCards />

        {/* Sync Configuration Panel */}
        <SyncConfiguration />

        {/* Real-time Activity and Manual Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ActivityFeed />
          <ManualSyncControls />
        </div>

        {/* Recent Sync Logs */}
        <SyncLogsTable />
      </main>
    </>
  );
}
