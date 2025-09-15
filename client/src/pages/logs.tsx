import SyncLogsTable from "@/components/SyncLogsTable";

export default function Logs() {
  return (
    <>
      <header className="bg-card border-b border-border px-6 py-4">
        <div>
          <h2 className="text-2xl font-semibold text-foreground">Sync Logs</h2>
          <p className="text-sm text-muted-foreground">Detailed sync operation logs and history</p>
        </div>
      </header>

      <main className="flex-1 p-6 overflow-auto">
        <SyncLogsTable showAll={true} />
      </main>
    </>
  );
}
