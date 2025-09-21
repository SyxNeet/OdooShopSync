import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertCircle, Home } from "lucide-react";
import { Link } from "wouter";

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50" data-testid="page-not-found">
      <Card className="w-full max-w-md mx-4" data-testid="card-not-found">
        <CardContent className="pt-6">
          <div className="flex mb-4 gap-2" data-testid="header-not-found">
            <AlertCircle className="h-8 w-8 text-red-500" data-testid="icon-not-found" />
            <h1 className="text-2xl font-bold text-gray-900" data-testid="title-not-found">
              Page Not Found
            </h1>
          </div>

          <p className="mt-4 text-sm text-gray-600 mb-6" data-testid="description-not-found">
            The page you're looking for doesn't exist. It may have been moved or deleted.
          </p>

          <Link href="/" data-testid="link-home">
            <Button className="w-full" data-testid="button-home">
              <Home className="h-4 w-4 mr-2" />
              Go to Dashboard
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
