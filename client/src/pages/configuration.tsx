import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function Configuration() {
  return (
    <>
      <header className="bg-card border-b border-border px-6 py-4">
        <div>
          <h2 className="text-2xl font-semibold text-foreground">Configuration</h2>
          <p className="text-sm text-muted-foreground">Configure sync settings and API connections</p>
        </div>
      </header>

      <main className="flex-1 p-6 overflow-auto">
        <Card>
          <CardHeader>
            <CardTitle>Configuration Settings</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">Configuration page coming soon...</p>
          </CardContent>
        </Card>
      </main>
    </>
  );
}
