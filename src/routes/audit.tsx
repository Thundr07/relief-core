import { createFileRoute } from "@tanstack/react-router";
import { Panel, PanelHeader } from "@/components/relief/primitives";
import { useSim } from "@/store/simulation";
import { format } from "date-fns";

export const Route = createFileRoute("/audit")({
  head: () => ({
    meta: [
      { title: "Audit Log — ReliefCore" },
      { name: "description", content: "Immutable audit trail of all operational actions." },
      { property: "og:title", content: "Audit Log — ReliefCore" },
      { property: "og:description", content: "Immutable audit trail." },
    ],
  }),
  component: AuditPage,
});

function AuditPage() {
  const audit = useSim((s) => s.audit);
  return (
    <div className="p-3">
      <Panel>
        <PanelHeader title="Audit Log" subtitle={`${audit.length} immutable entries`} />
        <div className="max-h-[calc(100vh-160px)] overflow-y-auto">
          <table className="w-full text-[11.5px]">
            <thead className="sticky top-0 bg-panel-elevated text-[10px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left">Timestamp</th>
                <th className="px-2 py-2 text-left">Actor</th>
                <th className="px-2 py-2 text-left">Action</th>
                <th className="px-2 py-2 text-left">Entity</th>
                <th className="px-2 py-2 text-left">Reason</th>
              </tr>
            </thead>
            <tbody>
              {audit.map((a) => (
                <tr key={a.id} className="border-t border-border">
                  <td className="px-3 py-1 font-mono text-muted-foreground">{format(a.timestamp, "HH:mm:ss")}</td>
                  <td className="px-2 py-1 font-mono">{a.actor}</td>
                  <td className="px-2 py-1">{a.action}</td>
                  <td className="px-2 py-1 font-mono text-op-ai">{a.entity}</td>
                  <td className="px-2 py-1 text-muted-foreground">{a.reason ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
