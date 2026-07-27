import { createFileRoute } from "@tanstack/react-router";
import { Panel, PanelHeader, StatusPill } from "@/components/relief/primitives";
import { AIRecoInline } from "./command";
import { useSim } from "@/store/simulation";
import { formatDistanceToNow } from "date-fns";
import { ShieldAlert } from "lucide-react";

export const Route = createFileRoute("/ai")({
  head: () => ({
    meta: [
      { title: "AI Decision Center — ReliefCore" },
      { name: "description", content: "Explainable AI recommendations and decision history." },
      { property: "og:title", content: "AI Decision Center — ReliefCore" },
      { property: "og:description", content: "Explainable AI recommendations." },
    ],
  }),
  component: AIPage,
});

function AIPage() {
  const recos = useSim((s) => s.recommendations);
  const audit = useSim((s) => s.audit);
  return (
    <div className="grid gap-3 p-3 lg:grid-cols-[1fr_360px]">
      <div className="space-y-3">
        {/* EOC locked policy banner */}
        <div className="rounded-md border border-op-ai/30 bg-op-ai/5 p-3.5 text-[12px] flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 text-op-ai shrink-0 mt-0.5 animate-pulse" />
          <div>
            <div className="font-semibold text-foreground">Human-in-the-Loop Dispatch Governance Active</div>
            <p className="mt-1 leading-relaxed text-muted-foreground">
              Pursuant to EOC safety directive EOC-REG-01, automated AI vehicle dispatches are permanently disabled. 
              The Emergency Commander must manually review and authorize each recommendation block before routes are staged.
            </p>
          </div>
        </div>

        {recos.map((r) => (
          <Panel key={r.id}>
            <PanelHeader title={r.id} subtitle={`Incident ${r.incidentId} · ${formatDistanceToNow(r.createdAt)} ago`}
              actions={<StatusPill tone={r.status === "approved" ? "ok" : r.status === "rejected" ? "critical" : "ai"} label={r.status} />} />
            <AIRecoInline recoId={r.id} />
          </Panel>
        ))}
      </div>
      <Panel className="sticky top-3 max-h-[calc(100vh-24px)] overflow-y-auto">
        <PanelHeader title="AI Decision Timeline" subtitle="Continuous reassessment log" />
        <div className="divide-y divide-border">
          {audit.slice(0, 60).map((a) => (
            <div key={a.id} className="p-2 text-[11.5px]">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] text-muted-foreground">{new Date(a.timestamp).toLocaleTimeString()}</span>
                <span className="font-mono text-[10px] text-op-ai">{a.entity}</span>
              </div>
              <div className="mt-0.5 font-medium">{a.action}</div>
              {a.reason && <div className="text-muted-foreground">{a.reason}</div>}
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
