import { createFileRoute } from "@tanstack/react-router";
import { Panel, PanelHeader, PriorityBadge, StatusPill } from "@/components/relief/primitives";
import { useSim } from "@/store/simulation";
import { ZONES } from "@/data/zones";

export const Route = createFileRoute("/priority")({
  head: () => ({
    meta: [
      { title: "Priority Matrix — ReliefCore" },
      { name: "description", content: "Dynamic multi-factor priority scoring for affected zones." },
      { property: "og:title", content: "Priority Matrix — ReliefCore" },
      { property: "og:description", content: "Dynamic multi-factor priority scoring." },
    ],
  }),
  component: PriorityPage,
});

function PriorityPage() {
  const incidents = useSim((s) => s.incidents);
  const zones = useSim((s) => s.zones);
  return (
    <div className="space-y-3 p-3">
      <Panel>
        <PanelHeader title="Dynamic Priority Matrix"
          subtitle="Multi-factor priority scoring · recalculated every simulation tick"
          actions={
            <span className="rounded bg-op-info/15 border border-op-info/30 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-op-info font-bold">
              Data Source: SQLite DB (active_sim_state)
            </span>
          } />
        <div className="grid gap-3 p-3 md:grid-cols-2">
          {[...incidents].sort((a, b) => b.priority - a.priority).map((inc) => {
            const zone = ZONES.find((z) => z.id === inc.zone)!;
            const zs = zones[inc.zone];
            const rows: [string, number, number][] = [
              ["Severity", inc.severity === "critical" ? 24 : inc.severity === "high" ? 20 : 14, 25],
              ["Population Risk", Math.min(20, Math.round((inc.affected / 15000) * 12 + (inc.vulnerable / 8000) * 8)), 20],
              ["Medical Urgency", Math.round(inc.medicalUrgency), 20],
              ["Infrastructure Damage", inc.infraImpact, 15],
              ["Accessibility", inc.accessibility, 10],
              ["Weather Risk", inc.weatherRisk, 10],
              ["Information Confidence", inc.confidence, 10],
            ];
            return (
              <div key={inc.id} className="rounded-md border border-border bg-panel-elevated p-3">
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    <div className="font-mono text-[10.5px] uppercase tracking-widest text-muted-foreground">{zone.name} · {zone.label}</div>
                    <div className="text-[13px] font-semibold">{inc.title}</div>
                  </div>
                  <div className="text-right">
                    <PriorityBadge score={inc.priority} />
                    <div className="mt-1 font-mono text-[10.5px] text-muted-foreground">
                      prev {inc.prevPriority} · <span className={inc.priority >= inc.prevPriority ? "text-op-high" : "text-op-ok"}>Δ{(inc.priority - inc.prevPriority > 0 ? "+" : "")}{inc.priority - inc.prevPriority}</span>
                    </div>
                  </div>
                </div>
                <div className="space-y-1">
                  {rows.map(([label, val, max]) => (
                    <div key={label} className="flex items-center gap-2 text-[11.5px]">
                      <div className="w-40 text-muted-foreground">{label}</div>
                      <div className="h-1.5 flex-1 rounded-full bg-muted">
                        <div className="h-full rounded-full bg-op-info" style={{ width: `${(val / max) * 100}%` }} />
                      </div>
                      <div className="w-14 text-right font-mono">{val}/{max}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-2 rounded-md border border-op-ai/30 bg-op-ai/5 p-2 text-[11.5px]">
                  <span className="font-mono uppercase tracking-widest text-op-ai">Why this score: </span>{inc.reasonLast} Flood depth in {zone.name}: <span className="font-mono">{zs.floodDepth.toFixed(2)}m</span>.
                </div>
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}
