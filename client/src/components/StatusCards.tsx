import { Card, CardContent } from "@/components/ui/card";
import { ShoppingCart, Package, Users, Clock, TrendingUp } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";

export default function StatusCards() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ["/api/stats"],
    refetchInterval: 60000, // Refresh every minute
  });

  const cards = [
    {
      title: "Orders Synced",
      value: (stats as any)?.ordersSynced || 0,
      change: "+23 today",
      icon: ShoppingCart,
      bgColor: "bg-blue-100",
      iconColor: "text-blue-600",
    },
    {
      title: "Products Synced",
      value: (stats as any)?.productsSynced || 0,
      change: "+5 today",
      icon: Package,
      bgColor: "bg-green-100",
      iconColor: "text-green-600",
    },
    {
      title: "Customers Synced",
      value: (stats as any)?.customersSynced || 0,
      change: "+18 today",
      icon: Users,
      bgColor: "bg-purple-100",
      iconColor: "text-purple-600",
    },
    {
      title: "Last Sync",
      value: "2m ago",
      change: "Successful",
      icon: Clock,
      bgColor: "bg-yellow-100",
      iconColor: "text-yellow-600",
      changeIcon: "check-circle",
    },
  ];

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {[...Array(4)].map((_, i) => (
          <Card key={i}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-8 w-16" />
                  <Skeleton className="h-3 w-20" />
                </div>
                <Skeleton className="h-12 w-12 rounded-lg" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      {cards.map((card, index) => {
        const Icon = card.icon;
        return (
          <Card key={index} className="border border-border">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground" data-testid={`text-${card.title.toLowerCase().replace(/\s+/g, '-')}`}>
                    {card.title}
                  </p>
                  <p className="text-2xl font-bold text-foreground" data-testid={`value-${card.title.toLowerCase().replace(/\s+/g, '-')}`}>
                    {typeof card.value === 'number' ? card.value.toLocaleString() : card.value}
                  </p>
                  <p className="text-xs text-green-600 mt-1 flex items-center">
                    <TrendingUp className="h-3 w-3 mr-1" />
                    {card.change}
                  </p>
                </div>
                <div className={`w-12 h-12 ${card.bgColor} rounded-lg flex items-center justify-center`}>
                  <Icon className={`${card.iconColor} h-6 w-6`} />
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
