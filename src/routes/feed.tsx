import { createFileRoute } from "@tanstack/react-router";
import { Panel, PanelHeader, StatusPill, SeverityBadge } from "@/components/relief/primitives";
import { useSim, type EventSource } from "@/store/simulation";
import { ZONES } from "@/data/zones";
import { formatDistanceToNow } from "date-fns";
import { useState } from "react";
import {
  Phone,
  MessageSquare,
  Smartphone,
  Building2,
  CloudRain,
  Cpu,
  Plane,
  Satellite,
  Landmark,
  Hash,
  Radio,
  MessageCircle,
  ShieldAlert,
  Check,
  X,
  Sliders,
  Zap,
  Binoculars,
  Brain,
  AlertTriangle
} from "lucide-react";

export const Route = createFileRoute("/feed")({
  head: () => ({
    meta: [
      { title: "Intelligence Feed — ReliefCore" },
      { name: "description", content: "Multi-source real-time disaster intelligence feed with ingestion pipeline." },
      { property: "og:title", content: "Intelligence Feed — ReliefCore" },
      { property: "og:description", content: "Multi-source real-time disaster intelligence." },
    ],
  }),
  component: FeedPage,
});

const SOURCE_META: Record<EventSource, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  call: { label: "112 Call", icon: Phone },
  sms: { label: "SMS", icon: MessageSquare },
  whatsapp: { label: "WhatsApp", icon: MessageCircle },
  sos_app: { label: "SOS App", icon: Smartphone },
  hospital: { label: "Hospital", icon: Building2 },
  weather: { label: "IMD Weather", icon: CloudRain },
  iot: { label: "IoT Sensor", icon: Cpu },
  drone: { label: "Drone", icon: Plane },
  satellite: { label: "Satellite", icon: Satellite },
  gov: { label: "Gov. Agency", icon: Landmark },
  social: { label: "Social", icon: Hash },
  field: { label: "Field Radio", icon: Radio },
};

function FeedPage() {
  const events = useSim((s) => s.events);
  const verifyEvent = useSim((s) => s.verifyEvent);
  const flow = useSim((s) => s.pipelineFlow);

  const [source, setSource] = useState<EventSource | "all">("all");
  const [severity, setSeverity] = useState<string>("all");
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  
  // Trust Engine configurations
  const [autoVerifyThreshold, setAutoVerifyThreshold] = useState<number>(75);
  const [strictMode, setStrictMode] = useState<boolean>(false);
  const [sourceWeights, setSourceWeights] = useState<Record<EventSource, number>>({
    call: 85,
    sms: 70,
    whatsapp: 60,
    sos_app: 80,
    hospital: 95,
    weather: 90,
    iot: 90,
    drone: 95,
    satellite: 90,
    gov: 99,
    social: 45,
    field: 88,
  });

  // Highlight or select first event if none selected
  const activeEventId = selectedEventId || (events.length > 0 ? events[0].id : null);
  const selectedEvent = events.find((e) => e.id === activeEventId);

  // Filter events based on selections
  const filtered = events.filter((e) => {
    const matchesSource = source === "all" || e.source === source;
    const matchesSeverity = severity === "all" || e.severity === severity;
    const passesStrictMode = !strictMode || e.verified || (e.confidence * 100 >= autoVerifyThreshold);
    return matchesSource && matchesSeverity && passesStrictMode;
  });

  const handleWeightChange = (src: EventSource, val: number) => {
    setSourceWeights((prev) => ({ ...prev, [src]: val }));
  };

  return (
    <div className="grid gap-3 p-3 lg:grid-cols-[1fr_340px]">
      <div className="space-y-3">
        {/* Pipeline */}
        <Panel>
          <PanelHeader
            title="Intelligence Pipeline"
            subtitle="Multi-source inputs → Ingestion → Validation → Normalization → Correlation → Incident → Prioritization → Allocation"
            actions={<StatusPill tone="ai" label="Running" />}
          />
          <div className="overflow-x-auto p-3">
            <PipelineDiagram flow={flow} />
          </div>
        </Panel>

        {/* Filter bar */}
        <Panel>
          <PanelHeader
            title="Live Intelligence Feed"
            subtitle={`${filtered.length} events · updated live`}
            actions={
              <div className="flex items-center gap-1.5">
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value as EventSource | "all")}
                  className="rounded-sm border border-border bg-panel-elevated px-2 py-0.5 text-[11px] text-foreground font-sans outline-none"
                >
                  <option value="all">All sources</option>
                  {Object.entries(SOURCE_META).map(([k, m]) => (
                    <option key={k} value={k}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value)}
                  className="rounded-sm border border-border bg-panel-elevated px-2 py-0.5 text-[11px] text-foreground font-sans outline-none"
                >
                  <option value="all">All severities</option>
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
            }
          />
          <div className="max-h-[calc(100vh-320px)] divide-y divide-border overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground text-[12.5px]">
                No intel events match the current filter criteria.
              </div>
            ) : (
              filtered.map((e) => {
                const meta = SOURCE_META[e.source];
                const Icon = meta.icon;
                const weight = sourceWeights[e.source];
                // Adjust confidence based on weight settings
                const adjustedConfidence = Math.min(1.0, e.confidence * (weight / 100));
                const autoIngestable = adjustedConfidence * 100 >= autoVerifyThreshold;
                const isHighlighted = e.id === activeEventId;

                return (
                  <div
                    key={e.id}
                    onClick={() => setSelectedEventId(e.id)}
                    className={`grid grid-cols-[auto_1fr_auto] items-start gap-3 p-3 cursor-pointer transition-all border-l-2 ${
                      isHighlighted ? "bg-accent/40 border-op-ai" : "border-transparent hover:bg-accent/25"
                    }`}
                  >
                    <div className="grid h-8 w-8 shrink-0 place-items-center rounded-sm border border-border bg-panel-elevated">
                      <Icon className="h-3.5 w-3.5 text-op-info" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <SeverityBadge severity={e.severity} />
                        <span className="font-mono text-[10.5px] uppercase tracking-widest text-muted-foreground">
                          {meta.label}
                        </span>
                        <span className="font-mono text-[10.5px] text-muted-foreground">
                          {ZONES.find(z => z.id === e.zone)?.name || e.zone}
                        </span>
                        {e.incidentId && (
                          <span className="font-mono text-[10.5px] text-op-ai">→ {e.incidentId}</span>
                        )}
                      </div>
                      <div className="mt-1 text-[12.5px] text-foreground leading-normal">{e.text}</div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[10.5px] text-muted-foreground">
                        <span className="font-mono">{e.id}</span>
                        <span>{formatDistanceToNow(e.timestamp)} ago</span>
                        <span
                          className={`font-mono ${
                            e.verified ? "text-op-ok" : autoIngestable ? "text-op-info" : "text-op-warn"
                          }`}
                        >
                          {e.verified ? "verified" : autoIngestable ? "auto-verify" : "unverified"}
                        </span>
                        <span className="font-mono">
                          confidence: {Math.round(adjustedConfidence * 100)}%
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="rounded-sm border border-op-info/40 bg-op-info/10 px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-widest text-op-info">
                        INGEST
                      </span>
                      {adjustedConfidence * 100 < autoVerifyThreshold && !e.verified && (
                        <span className="flex items-center gap-0.5 font-mono text-[9.5px] text-op-warn">
                          <AlertTriangle className="h-2.5 w-2.5 animate-pulse" /> LOW TRUST
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Panel>
      </div>

      <aside className="space-y-3">
        {/* Cross-Validation Inspector */}
        <Panel>
          <PanelHeader title="Trust Inspector" subtitle="Cross-validation console" />
          <div className="p-3">
            {selectedEvent ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-op-ai">{selectedEvent.id}</span>
                  <SeverityBadge severity={selectedEvent.severity} />
                  <span className="font-mono text-[10px] text-muted-foreground font-semibold">
                    {SOURCE_META[selectedEvent.source].label}
                  </span>
                </div>
                <p className="text-[12.5px] leading-relaxed border-b border-border pb-2.5 text-foreground italic">
                  "{selectedEvent.text}"
                </p>

                {selectedEvent.verified ? (
                  <div className="rounded-md border border-op-ok/30 bg-op-ok/5 p-2.5 text-[11px]">
                    <div className="flex items-center gap-1 font-semibold text-op-ok">
                      <Check className="h-4 w-4" /> Telemetry Trust Validated
                    </div>
                    <p className="mt-1 text-muted-foreground leading-relaxed">
                      Cross-validation probes completed. Record marked as fully credible at{" "}
                      <strong>{(selectedEvent.confidence * 100).toFixed(0)}% confidence</strong>.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-md border border-op-warn/30 bg-op-warn/5 p-2.5 text-[11px]">
                    <div className="flex items-center gap-1 font-semibold text-op-warn">
                      <ShieldAlert className="h-4 w-4 shrink-0" /> Pending Verification Probes
                    </div>
                    <p className="mt-1 text-muted-foreground leading-relaxed">
                      Single-report inflow from {SOURCE_META[selectedEvent.source].label}. Trigger validation checks to verify authenticity.
                    </p>
                  </div>
                )}

                <div className="space-y-2 pt-1.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    Validation Actions
                  </div>
                  <div className="grid gap-2">
                    <button
                      onClick={() => verifyEvent(selectedEvent.id, "sensor")}
                      disabled={selectedEvent.verified && selectedEvent.confidence >= 1.0}
                      className="flex items-center justify-between rounded-sm border border-border bg-panel-elevated px-2.5 py-1.5 text-left text-[11.5px] hover:bg-accent/50 disabled:opacity-50 transition-colors"
                    >
                      <span className="flex items-center gap-1.5 text-foreground font-medium">
                        <Cpu className="h-3.5 w-3.5 text-op-info shrink-0" /> Probe IoT Sensors
                      </span>
                      <span className="font-mono text-[10.5px] text-op-ok font-semibold">+15% Trust</span>
                    </button>

                    <button
                      onClick={() => verifyEvent(selectedEvent.id, "drone")}
                      disabled={selectedEvent.verified && selectedEvent.confidence >= 1.0}
                      className="flex items-center justify-between rounded-sm border border-border bg-panel-elevated px-2.5 py-1.5 text-left text-[11.5px] hover:bg-accent/50 disabled:opacity-50 transition-colors"
                    >
                      <span className="flex items-center gap-1.5 text-foreground font-medium">
                        <Plane className="h-3.5 w-3.5 text-op-info shrink-0" /> Request Drone Sweep
                      </span>
                      <span className="font-mono text-[10.5px] text-op-ok font-semibold">+20% Trust</span>
                    </button>

                    <div className="flex gap-2 pt-2 border-t border-border mt-1">
                      <button
                        onClick={() => verifyEvent(selectedEvent.id, "manual_verify")}
                        disabled={selectedEvent.verified}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-sm bg-op-ok px-2.5 py-1.5 text-[11.5px] font-semibold text-op-ok-foreground hover:opacity-90 disabled:opacity-50 transition-all"
                      >
                        <Check className="h-3.5 w-3.5 shrink-0" /> Verify
                      </button>
                      <button
                        onClick={() => verifyEvent(selectedEvent.id, "manual_reject")}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-sm border border-op-critical/40 bg-op-critical/10 px-2.5 py-1.5 text-[11.5px] font-semibold text-op-critical hover:bg-op-critical/20 transition-all"
                      >
                        <X className="h-3.5 w-3.5 shrink-0" /> Reject
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4 text-center text-muted-foreground text-[11.5px]">
                Select a report to open Trust validation tools.
              </div>
            )}
          </div>
        </Panel>

        {/* Sliders & Threshold Configurations */}
        <Panel>
          <PanelHeader title="Trust Configuration" subtitle="Auto-validation thresholds" />
          <div className="p-3 space-y-3 text-[11.5px]">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-medium text-muted-foreground font-sans">Auto-Verify Threshold</span>
                <span className="font-mono font-semibold text-op-ai">{autoVerifyThreshold}%</span>
              </div>
              <input
                type="range"
                min="30"
                max="95"
                value={autoVerifyThreshold}
                onChange={(e) => setAutoVerifyThreshold(Number(e.target.value))}
                className="w-full accent-op-ai cursor-pointer"
              />
              <span className="text-[10px] text-muted-foreground leading-normal block">
                Reports exceeding this confidence are automatically staged for allocation.
              </span>
            </div>

            <div className="flex items-center justify-between border-t border-border pt-2.5">
              <span className="font-medium text-muted-foreground font-sans">Strict Verification Mode</span>
              <button
                onClick={() => setStrictMode(!strictMode)}
                className={`px-2 py-0.5 rounded-sm font-mono text-[10.5px] uppercase tracking-wider transition-colors ${
                  strictMode ? "bg-op-critical/25 text-op-critical border border-op-critical/20" : "bg-panel-elevated text-muted-foreground border border-border"
                }`}
              >
                {strictMode ? "Strict" : "Permissive"}
              </button>
            </div>
            <span className="text-[10px] text-muted-foreground leading-normal block">
              If strict, hide low-trust reports that fall below threshold until validated.
            </span>
          </div>
        </Panel>

        {/* Channel Weight configurations */}
        <Panel>
          <PanelHeader title="Channel Weights" subtitle="Credibility calibration" />
          <div className="max-h-[220px] overflow-y-auto divide-y divide-border p-1">
            {Object.entries(SOURCE_META).map(([k, m]) => {
              const src = k as EventSource;
              const weight = sourceWeights[src];
              const Icon = m.icon;
              return (
                <div key={k} className="p-2 space-y-1 text-[11.5px]">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <Icon className="h-3 w-3 text-op-info shrink-0" /> {m.label}
                    </span>
                    <span className="font-mono text-foreground font-semibold">{weight}%</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="100"
                    value={weight}
                    onChange={(e) => handleWeightChange(src, Number(e.target.value))}
                    className="w-full accent-op-info cursor-pointer"
                  />
                </div>
              );
            })}
          </div>
        </Panel>
      </aside>
    </div>
  );
}

function PipelineDiagram({ flow }: { flow: number }) {
  const stages = [
    "Multi-Source",
    "Ingestion",
    "Validation",
    "Normalization",
    "Correlation",
    "Incident",
    "Prioritization",
    "Allocation",
  ];
  return (
    <div className="flex min-w-[720px] items-center gap-1.5 text-[10.5px]">
      {stages.map((s, i) => (
        <div key={s} className="flex items-center gap-1.5">
          <div className="rounded-sm border border-op-ai/40 bg-op-ai/10 px-2 py-1.5 font-mono uppercase tracking-widest text-op-ai">
            {s}
          </div>
          {i < stages.length - 1 && (
            <svg width="26" height="14" viewBox="0 0 26 14">
              <line
                x1="0"
                y1="7"
                x2="26"
                y2="7"
                stroke="oklch(0.7 0.19 300)"
                strokeWidth="1.5"
                className="rc-flow"
              />
              <polygon points="20,3 26,7 20,11" fill="oklch(0.7 0.19 300)" />
              <circle cx={(flow * 3) % 26} cy="7" r="2" fill="oklch(0.7 0.19 300)" />
            </svg>
          )}
        </div>
      ))}
    </div>
  );
}
