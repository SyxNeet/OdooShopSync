import { Link, useLocation } from "wouter";
import { BarChart3, Settings, History, FileText, Users, FolderSync } from "lucide-react";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";

const menuItems = [
  { path: "/", label: "Dashboard", icon: BarChart3 },
  { path: "/configuration", label: "Configuration", icon: Settings },
  { path: "/logs", label: "FolderSync History", icon: History },
  { path: "/settings", label: "Settings", icon: Users },
];

export default function Sidebar() {
  const [location] = useLocation();

  const { data: connectionStatus } = useQuery({
    queryKey: ["/api/connections/status"],
    refetchInterval: 30000, // Check every 30 seconds
  });

  const isConnected = (service: string) => {
    return Array.isArray(connectionStatus) ? connectionStatus.find((conn: any) => conn.service === service)?.isConnected || false : false;
  };

  return (
    <div className="w-64 bg-card border-r border-border flex flex-col">
      {/* Logo and Title */}
      <div className="p-6 border-b border-border">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
            <FolderSync className="text-primary-foreground h-4 w-4" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-foreground">Odoo FolderSync</h1>
            <p className="text-xs text-muted-foreground">Shopify Integration</p>
          </div>
        </div>
      </div>
      
      {/* Navigation Menu */}
      <nav className="flex-1 p-4 space-y-2">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = location === item.path;
          
          return (
            <Link
              key={item.path}
              href={item.path}
              className={cn(
                "flex items-center space-x-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              )}
              data-testid={`nav-${item.label.toLowerCase().replace(' ', '-')}`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
      
      {/* Connection Status */}
      <div className="p-4 border-t border-border">
        <div className="flex items-center space-x-2 text-sm">
          <div className={`w-2 h-2 rounded-full ${isConnected('shopify') ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
          <span className="text-muted-foreground">
            {isConnected('shopify') ? 'Connected to Shopify' : 'Shopify Disconnected'}
          </span>
        </div>
        <div className="flex items-center space-x-2 text-sm mt-1">
          <div className={`w-2 h-2 rounded-full ${isConnected('odoo') ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
          <span className="text-muted-foreground">
            {isConnected('odoo') ? 'Connected to Odoo' : 'Odoo Disconnected'}
          </span>
        </div>
      </div>
    </div>
  );
}
