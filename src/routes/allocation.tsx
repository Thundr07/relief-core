import { createFileRoute } from "@tanstack/react-router";
import { Panel, PanelHeader, StatusPill, SeverityBadge } from "@/components/relief/primitives";
import { useSim } from "@/store/simulation";
import { useState } from "react";
import {
  ShieldAlert,
  Zap,
  TrendingUp,
  Clock,
  Users,
  CheckCircle,
  AlertCircle,
  ArrowRight,
  Brain,
  Sliders,
  MessageSquare
} from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/allocation")({
  head: () => ({
    meta: [
      { title: "Resource Allocation — ReliefCore" },
      { name: "description", content: "AI-recommended resource deployment across incidents." },
      { property: "og:title", content: "Resource Allocation — ReliefCore" },
      { property: "og:description", content: "AI-recommended resource deployment." },
    ],
  }),
  component: AllocationPage,
});

type Strategy = "minimize_eta" | "maximize_crew" | "conserve_reserves";

function AllocationPage() {
  const resources = useSim((s) => s.resources);
  const incidents = useSim((s) => s.incidents);
  const recos = useSim((s) => s.recommendations);
  const approveReco = useSim((s) => s.approveReco);
  const rejectReco = useSim((s) => s.rejectReco);
  const dispatchSMS = useSim((s) => s.dispatchSMS);

  const strategy = useSim((s) => s.allocationStrategy);
  const setStrategy = useSim((s) => s.setStrategy);
  const runOptimization = useSim((s) => s.runOptimization);
  const [optimizing, setOptimizing] = useState(false);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [editingRecoId, setEditingRecoId] = useState<string | null>(null);
  const [customResourceIds, setCustomResourceIds] = useState<string[]>([]);
  const [smsRecoId, setSmsRecoId] = useState<string | null>(null);
  const [smsMessage, setSmsMessage] = useState("");

  // Active incidents to allocate resources to
  const activeIncidents = incidents.filter(
    (i) => i.status === "active" || i.status === "responding"
  );

  const activeIncidentId = selectedIncidentId || (activeIncidents.length > 0 ? activeIncidents[0].id : null);
  const selectedIncident = activeIncidents.find((i) => i.id === activeIncidentId);

  // Helper tone mapping for resource status
  const toneOf = (s: string): React.ComponentProps<typeof StatusPill>["tone"] =>
    s === "available"
      ? "ok"
      : s === "assigned"
      ? "info"
      : s === "en_route"
      ? "ai"
      : s === "on_scene"
      ? "high"
      : s === "maintenance"
      ? "idle"
      : "warn";

  // Calculate allocation matrix recommendations dynamically based on strategy
  const getDynamicSuitability = (res: typeof resources[0], inc: typeof incidents[0]) => {
    if (res.status !== "available") return { score: 0, reason: "Unavailable" };

    // Proximity factor based on zone matching
    const sameZone = res.zone === inc.zone;
    const baseScore = sameZone ? 85 : 45;

    if (strategy === "minimize_eta") {
      // Proximity & speed matter most
      const etaPenalty = sameZone ? 0 : 25;
      const speedBonus = res.kind === "helicopter" ? 15 : res.kind === "ambulance" ? 5 : 0;
      const score = Math.max(10, baseScore + speedBonus - etaPenalty);
      return {
        score,
        reason: sameZone ? "Local zone alignment (ETA ~4m)" : "Cross-zone transit required (ETA ~18m)",
      };
    } else if (strategy === "maximize_crew") {
      // Crew volume matters most
      const crewCount = res.crew || 0;
      const crewBonus = crewCount * 3.5;
      const score = Math.min(100, Math.round(baseScore * 0.6 + crewBonus));
      return {
        score,
        reason: crewCount > 0 ? `High crew strength (${crewCount} staff)` : "Standard support staff",
      };
    } else if (strategy === "conserve_reserves") {
      // Helicopters/NDRF held back unless severity is critical
      const isHighTier = res.kind === "helicopter" || res.label.includes("NDRF") || res.kind === "boat";
      const isCriticalIncident = inc.severity === "critical" || inc.severity === "high";
      
      let penalty = 0;
      if (isHighTier && !isCriticalIncident) {
        penalty = 50; // Heavily penalize high-tier resources for minor tasks
      }

      const score = Math.max(5, baseScore - penalty);
      return {
        score,
        reason: isHighTier && !isCriticalIncident 
          ? "Reserve alert: Hold high-tier asset for critical tasks" 
          : "Appropriate tier deployment matched",
      };
    }

    return { score: 50, reason: "Standard match" };
  };

  return (
    <div className="space-y-3 p-3">
      {/* Policy Notice */}
      <div className="rounded-md border border-op-ai/30 bg-op-ai/5 p-3.5 text-[12px] flex items-start gap-3">
        <ShieldAlert className="h-5 w-5 text-op-ai shrink-0 mt-0.5" />
        <div>
          <div className="font-semibold text-foreground">Human Approval Enforced for Resource Allocations</div>
          <p className="mt-1 leading-relaxed text-muted-foreground">
            Operational mandates prevent any automatic dispatch of ambulances, NDRF teams, police, or boat fleets. 
            AI suggestions remain as dispatch recommendations only, waiting for manual approval inside the EOC.
          </p>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1fr_360px]">
        <div className="space-y-3">
          {/* Strategy Selector Panel */}
          <Panel>
            <PanelHeader title="Allocation Strategy Optimizer" subtitle="Configure matching profiles" />
            <div className="grid gap-2.5 p-3 md:grid-cols-3">
              <button
                onClick={() => setStrategy("minimize_eta")}
                className={`flex flex-col items-start rounded-md border p-3 text-left transition-all ${
                  strategy === "minimize_eta"
                    ? "border-op-ai bg-op-ai/5"
                    : "border-border bg-panel-elevated hover:bg-accent/40"
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold text-[12.5px] text-foreground">
                  <Clock className="h-4 w-4 text-op-info shrink-0" /> Minimize ETA
                </div>
                <p className="mt-1 text-[10.5px] text-muted-foreground leading-normal">
                  Prioritize dispatch speed and shortest path mapping. Fits rapid flash flood situations.
                </p>
              </button>

              <button
                onClick={() => setStrategy("maximize_crew")}
                className={`flex flex-col items-start rounded-md border p-3 text-left transition-all ${
                  strategy === "maximize_crew"
                    ? "border-op-ai bg-op-ai/5"
                    : "border-border bg-panel-elevated hover:bg-accent/40"
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold text-[12.5px] text-foreground">
                  <Users className="h-4 w-4 text-op-info shrink-0" /> Maximize Crew
                </div>
                <p className="mt-1 text-[10.5px] text-muted-foreground leading-normal">
                  Prioritize dispatching high crew volume units (NDRF/Coast Guard) for mass search and rescue operations.
                </p>
              </button>

              <button
                onClick={() => setStrategy("conserve_reserves")}
                className={`flex flex-col items-start rounded-md border p-3 text-left transition-all ${
                  strategy === "conserve_reserves"
                    ? "border-op-ai bg-op-ai/5"
                    : "border-border bg-panel-elevated hover:bg-accent/40"
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold text-[12.5px] text-foreground">
                  <Sliders className="h-4 w-4 text-op-info shrink-0" /> Conserve Reserves
                </div>
                <p className="mt-1 text-[10.5px] text-muted-foreground leading-normal">
                  Hold back critical high-tier units (Helicopters, Large Boats) unless severe incidents are flagged.
                </p>
              </button>
            </div>
          </Panel>

          {/* Allocation Matrix Table */}
          <Panel>
            <PanelHeader title="Resource Allocation Matrix"
              subtitle={`${resources.length} tracked emergency assets · Source: SQLite DB`}
              actions={
                <button
                  onClick={() => {
                    setOptimizing(true);
                    runOptimization().finally(() => setOptimizing(false));
                  }}
                  disabled={optimizing}
                  className="rounded-sm bg-op-ai px-2.5 py-1 text-[11px] font-semibold text-op-ai-foreground hover:opacity-90 disabled:opacity-50 flex items-center gap-1 transition-opacity outline-none font-sans"
                >
                  <Brain className={`h-3.5 w-3.5 ${optimizing ? 'animate-pulse' : ''}`} />
                  {optimizing ? "Solving..." : "Run AI Allocation Solver"}
                </button>
              } />
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px]">
                <thead className="bg-panel-elevated text-[10.5px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-left">ID</th>
                    <th className="px-2 py-2 text-left">Resource</th>
                    <th className="px-2 py-2 text-left">Kind</th>
                    <th className="px-2 py-2 text-left">Zone</th>
                    <th className="px-2 py-2 text-right">Crew</th>
                    <th className="px-2 py-2 text-left">Status</th>
                    {selectedIncident && <th className="px-2 py-2 text-right">Suitability Fit</th>}
                  </tr>
                </thead>
                <tbody>
                  {resources.map((r) => {
                    const match = selectedIncident ? getDynamicSuitability(r, selectedIncident) : null;
                    return (
                      <tr key={r.id} className="border-t border-border hover:bg-accent/50">
                        <td className="px-3 py-1.5 font-mono">{r.id}</td>
                        <td className="px-2 py-1.5">{r.label}</td>
                        <td className="px-2 py-1.5 font-mono uppercase text-muted-foreground text-[11px]">{r.kind}</td>
                        <td className="px-2 py-1.5 font-mono">{r.zone}</td>
                        <td className="px-2 py-1.5 text-right font-mono tabular-nums">{r.crew ?? "—"}</td>
                        <td className="px-2 py-1.5">
                          <StatusPill tone={toneOf(r.status)} label={r.status.replace("_", " ")} />
                        </td>
                        {selectedIncident && (
                          <td className="px-2 py-1.5 text-right font-mono font-semibold">
                            {match && match.score > 0 ? (
                              <span
                                className={
                                  match.score > 75
                                    ? "text-op-ok"
                                    : match.score > 40
                                    ? "text-op-info"
                                    : "text-op-warn"
                                }
                                title={match.reason}
                              >
                                {match.score}%
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        {/* Sidebar Recommendation Dispatcher */}
        <aside className="space-y-3">
          {/* Active AI Recommendation Queue */}
          <Panel>
            <PanelHeader title="AI Recommended Dispatch" subtitle="Explainable dispatch matching" />
            <div className="divide-y divide-border p-1">
              {recos.filter((r) => r.status === "pending").length === 0 ? (
                <div className="p-6 text-center text-muted-foreground text-[11.5px] space-y-1">
                  <CheckCircle className="h-6 w-6 text-op-ok mx-auto opacity-75" />
                  <p>All active AI recommendations resolved.</p>
                </div>
              ) : (
                recos
                  .filter((r) => r.status === "pending")
                  .map((r) => {
                    const inc = incidents.find((i) => i.id === r.incidentId);
                    return (
                      <div key={r.id} className="p-3 space-y-2.5">
                        <div className="flex items-start justify-between gap-1.5">
                          <div className="min-w-0">
                            <span className="font-mono text-[10px] text-op-ai uppercase tracking-wider block">
                              AI-{r.id}
                            </span>
                            <span className="font-semibold text-[12px] truncate block text-foreground">
                              {inc?.title || `Incident ${r.incidentId}`}
                            </span>
                          </div>
                          <SeverityBadge severity={inc?.severity || "medium"} />
                        </div>

                        <div className="rounded-sm border border-op-ai/30 bg-op-ai/5 p-2 text-[11.5px] leading-relaxed text-foreground">
                          <strong>Reasoning:</strong> {r.reasoning}
                        </div>

                        {editingRecoId === r.id ? (
                          <div className="space-y-1.5 text-[11.5px]">
                            <span className="text-muted-foreground font-medium block">Custom Allocation Checklist:</span>
                            <div className="grid grid-cols-2 gap-1.5 max-h-[150px] overflow-y-auto pr-1">
                              {resources
                                .filter((res) => res.status === "available" || r.resourceIds.includes(res.id))
                                .map((res) => {
                                  const checked = customResourceIds.includes(res.id);
                                  return (
                                    <label key={res.id} className="flex items-center gap-1.5 text-[11px] font-mono cursor-pointer bg-panel p-1 rounded-sm border border-border hover:bg-accent/40 select-none">
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={(e) => {
                                          if (e.target.checked) {
                                            setCustomResourceIds((prev) => [...prev, res.id]);
                                          } else {
                                            setCustomResourceIds((prev) => prev.filter((id) => id !== res.id));
                                          }
                                        }}
                                        className="rounded border-border text-primary focus:ring-0"
                                      />
                                      <span className="truncate">{res.label}</span>
                                    </label>
                                  );
                                })}
                            </div>
                            {customResourceIds.length === 0 && (
                              <p className="text-[10px] text-op-critical">Please select at least one resource to approve.</p>
                            )}

                            <div className="flex gap-2 pt-1.5">
                              <button
                                onClick={() => {
                                  approveReco(r.id, customResourceIds);
                                  setEditingRecoId(null);
                                }}
                                disabled={customResourceIds.length === 0}
                                className="flex-1 inline-flex items-center justify-center gap-1 rounded-sm bg-op-ok px-2.5 py-1.5 text-[11.5px] font-semibold text-op-ok-foreground hover:opacity-90 disabled:opacity-50 transition-opacity"
                              >
                                Confirm & Approve
                              </button>
                              <button
                                onClick={() => setEditingRecoId(null)}
                                className="inline-flex items-center justify-center rounded-sm border border-border bg-panel px-2.5 py-1.5 text-[11.5px] font-semibold text-foreground hover:bg-accent transition-colors"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="space-y-1 text-[11.5px]">
                              <span className="text-muted-foreground font-medium block">Allocated Assets:</span>
                              <div className="flex flex-wrap gap-1">
                                {r.resourceIds.map((rid) => {
                                  const resObj = resources.find((res) => res.id === rid);
                                  return (
                                    <span
                                      key={rid}
                                      className="rounded-sm border border-border bg-panel-elevated px-1.5 py-0.5 font-mono text-[10px] text-foreground"
                                    >
                                      {resObj?.label || rid}
                                    </span>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground border-t border-border pt-2 mt-1">
                              <span>Confidence: {Math.round(r.confidence * 100)}%</span>
                              <span>ETA: {Math.round(r.eta / 60)}m</span>
                            </div>

                            <div className="flex gap-1.5 pt-1">
                              <button
                                onClick={() => approveReco(r.id)}
                                className="flex-1 inline-flex items-center justify-center gap-1 rounded-sm bg-op-ok px-2 py-1 text-[11.5px] font-semibold text-op-ok-foreground hover:opacity-90 transition-opacity"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => {
                                  setEditingRecoId(r.id);
                                  setCustomResourceIds([...r.resourceIds]);
                                }}
                                className="inline-flex items-center justify-center rounded-sm border border-border bg-panel px-2 py-1 text-[11.5px] font-semibold text-foreground hover:bg-accent transition-colors"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => {
                                  setSmsRecoId(r.id);
                                  setSmsMessage(`URGENT: Proceed with dispatch of ${r.resourceIds.length} units to ${inc?.title || 'the incident'}.`);
                                }}
                                className="inline-flex items-center justify-center rounded-sm border border-border bg-panel px-2 py-1 text-[11.5px] font-semibold text-foreground hover:bg-accent transition-colors"
                              >
                                <MessageSquare className="h-3.5 w-3.5 mr-1" /> SMS
                              </button>
                              <button
                                onClick={() => rejectReco(r.id)}
                                className="inline-flex items-center justify-center rounded-sm border border-op-critical/40 bg-op-critical/10 px-2 py-1 text-[11.5px] font-semibold text-op-critical hover:bg-op-critical/20 transition-colors"
                              >
                                Reject
                              </button>
                            </div>
                          </>
                        )}

                        {smsRecoId === r.id && (
                          <div className="mt-2 space-y-2 rounded-sm border border-border bg-panel p-2">
                            <span className="text-muted-foreground font-medium text-[11.5px] block">Compose SMS to Allocators</span>
                            <textarea
                              value={smsMessage}
                              onChange={(e) => setSmsMessage(e.target.value)}
                              className="w-full rounded-sm border border-border bg-panel-elevated p-1.5 text-[11px] text-foreground outline-none resize-none min-h-[50px] font-mono"
                            />
                            <div className="flex gap-2">
                              <button
                                onClick={() => {
                                  dispatchSMS(r.id, smsMessage, ["+91 98765 43210 (NDRF Cmdr)", "+91 91234 56789 (Local Dispatch)"]);
                                  setSmsRecoId(null);
                                  toast.success("SMS dispatch sent to allocators.");
                                }}
                                disabled={!smsMessage.trim()}
                                className="flex-1 inline-flex items-center justify-center gap-1 rounded-sm bg-op-info px-2.5 py-1 text-[11px] font-semibold text-op-info-foreground hover:opacity-90 disabled:opacity-50 transition-opacity"
                              >
                                Send SMS
                              </button>
                              <button
                                onClick={() => setSmsRecoId(null)}
                                className="inline-flex items-center justify-center rounded-sm border border-border bg-panel px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-accent transition-colors"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
              )}
            </div>
          </Panel>

          {/* Incident suitability selector */}
          <Panel>
            <PanelHeader title="Suitability Check" subtitle="Assess matches by incident" />
            <div className="p-3 space-y-3">
              <div className="space-y-1">
                <span className="text-muted-foreground text-[11.5px] block">Select Target Incident:</span>
                <select
                  value={activeIncidentId || ""}
                  onChange={(e) => setSelectedIncidentId(e.target.value)}
                  className="w-full rounded-sm border border-border bg-panel-elevated p-1.5 text-[12px] text-foreground outline-none font-sans"
                >
                  {activeIncidents.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.id}: {i.title} ({i.severity.toUpperCase()})
                    </option>
                  ))}
                </select>
              </div>

              {selectedIncident ? (
                <div className="space-y-2 border-t border-border pt-2.5">
                  <div className="flex justify-between items-center text-[11.5px]">
                    <span className="font-semibold text-foreground">Zone: {selectedIncident.zone}</span>
                    <SeverityBadge severity={selectedIncident.severity} />
                  </div>
                  <p className="text-[11.5px] text-muted-foreground leading-normal">
                    Select a resource in the table to evaluate matches under the <strong>{strategy.replace("_", " ")}</strong> policy.
                  </p>
                  
                  <div className="rounded-sm bg-panel-elevated p-2 border border-border text-[11px] leading-relaxed">
                    <div className="flex items-center gap-1 font-mono text-op-ai text-[10px] uppercase tracking-wider mb-1">
                      <Brain className="h-3 w-3" /> Optimizer Policy
                    </div>
                    {strategy === "minimize_eta" && (
                      <p className="text-muted-foreground">Evaluating proximity matrices. Priority goes to vehicles with faster speed classes located in or adjacent to Delta/Chennai grids.</p>
                    )}
                    {strategy === "maximize_crew" && (
                      <p className="text-muted-foreground">Prioritizing personnel sizes. High priority dispatches map resources with crew size &gt;= 8 to mitigate risk variables.</p>
                    )}
                    {strategy === "conserve_reserves" && (
                      <p className="text-muted-foreground">Conserving high-tier resources. Helicopters and specialized NDRF crews are kept operational in backup zones unless priority severity flags as high/critical.</p>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-[11.5px] text-muted-foreground text-center">No active incidents available to validate.</p>
              )}
            </div>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
