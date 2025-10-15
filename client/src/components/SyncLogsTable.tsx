import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ShoppingCart, Package, Warehouse, Users, Tag, CheckCircle, AlertTriangle, ExternalLink } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";

interface SyncLogsTableProps {
  showAll?: boolean;
}

export default function SyncLogsTable({ showAll = false }: SyncLogsTableProps) {
  const { data: operations, isLoading } = useQuery({
    queryKey: ["/api/sync/operations"],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  console.log('operations', operations);
  const getEntityIcon = (entityType: string) => {
    const icons: Record<string, any> = {
      orders: ShoppingCart,
      products: Package,
      stock: Warehouse,
      customers: Users,
      prices: Tag,
    };
    
    const Icon = icons[entityType] || Package;
    const colors: Record<string, string> = {
      orders: "text-blue-600",
      products: "text-green-600",
      stock: "text-orange-600",
      customers: "text-purple-600",
      prices: "text-red-600",
    };
    
    return <Icon className={`h-4 w-4 ${colors[entityType] || "text-gray-600"}`} />;
  };

  const getStatusBadge = (status: string, errorCount?: number) => {
    if (status === 'success' && (!errorCount || errorCount === 0)) {
      return (
        <Badge variant="default" className="bg-green-100 text-green-800 hover:bg-green-100">
          <CheckCircle className="h-3 w-3 mr-1" />
          Success
        </Badge>
      );
    }
    
    if (status === 'failed' || (errorCount && errorCount > 0)) {
      return (
        <Badge variant="destructive" className="bg-red-100 text-red-800 hover:bg-red-100">
          <AlertTriangle className="h-3 w-3 mr-1" />
          Failed
        </Badge>
      );
    }
    
    if (status === 'in_progress') {
      return (
        <Badge variant="outline" className="bg-blue-100 text-blue-800">
          <div className="w-3 h-3 mr-1 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          In Progress
        </Badge>
      );
    }
    
    return (
      <Badge variant="outline">
        {status}
      </Badge>
    );
  };

  const formatDirection = (direction: string) => {
    switch (direction) {
      case 'odoo_to_shopify':
        return 'Odoo → Shopify';
      case 'shopify_to_odoo':
        return 'Shopify → Odoo';
      case 'bidirectional':
        return 'Bidirectional';
      default:
        return direction;
    }
  };

  const formatDuration = (duration?: number) => {
    if (!duration) return '-';
    if (duration < 60) return `${duration}s`;
    return `${Math.floor(duration / 60)}m ${duration % 60}s`;
  };

  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleString();
  };

  if (isLoading) {
    return (
      <Card className={showAll ? "" : "mt-6"}>
        <CardHeader>
          <CardTitle>Recent Sync Operations</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center space-x-4 py-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-6 w-20" />
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-8 w-24" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const displayOperations = showAll ? (Array.isArray(operations) ? operations : []) : (Array.isArray(operations) ? operations.slice(0, 10) : []);

  return (
    <Card className={showAll ? "" : "mt-6"}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Recent Sync Operations</CardTitle>
          {!showAll && (
            <Button variant="link" className="text-primary hover:text-primary/80">
              View All Logs
            </Button>
          )}
        </div>
      </CardHeader>
      
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead>Direction</TableHead>
                <TableHead>Records</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {displayOperations.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    No sync operations found
                  </TableCell>
                </TableRow>
              ) : (
                displayOperations.map((operation: any) => (
                  <TableRow key={operation.id} data-testid={`row-operation-${operation.id}`}>
                    <TableCell className="text-sm" data-testid={`text-timestamp-${operation.id}`}>
                      {formatTimestamp(operation.createdAt)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        {getEntityIcon(operation.entityType)}
                        <span className="text-sm capitalize">{operation.entityType}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">
                      {formatDirection(operation.direction)}
                    </TableCell>
                    <TableCell className="text-sm">
                      {operation.recordCount || 0}
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(operation.status, operation.errorCount)}
                    </TableCell>
                    <TableCell className="text-sm">
                      {formatDuration(operation.duration)}
                    </TableCell>
                    <TableCell>
                      <Button variant="link" size="sm" className="text-primary hover:text-primary/80 p-0">
                        <ExternalLink className="h-3 w-3 mr-1" />
                        {operation.status === 'failed' ? 'View Error' : 'View Details'}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
