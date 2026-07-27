import { createFileRoute, Link } from "@tanstack/react-router";
import { TacticalMap } from "@/components/relief/TacticalMap";
import { KPI, Panel, PanelHeader, StatusPill, SeverityBadge, PriorityBadge, ConfidenceBar } from "@/components/relief/primitives";
import { useSim } from "@/store/simulation";
import { ZONES } from "@/data/zones";
import { AlertOctagon, Users, LifeBuoy, Ambulance, Building2, TentTree, Route as RouteIcon, Wrench, HeartPulse, Radio, Bell, Brain, Waves, ShieldAlert } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

export const Route = createFileRoute("/command")({
  head: () => ({
    meta: [
      { title: "Command Center — ReliefCore" },
      { name: "description", content: "Emergency operations dashboard with live disaster map, incidents, priorities, and AI recommendations." },
      { property: "og:title", content: "Command Center — ReliefCore" },
      { property: "og:description", content: "Live emergency operations dashboard." },
    ],
  }),
  component: CommandCenter,
});

function CommandCenter() {
  const incidents = useSim((s) => s.incidents);
  const events = useSim((s) => s.events);
  const hospitals = useSim((s) => s.hospitals);
  const shelters = useSim((s) => s.shelters);
  const resources = useSim((s) => s.resources);
  const infra = useSim((s) => s.infra);
  const recos = useSim((s) => s.recommendations);
  const alerts = useSim((s) => s.alerts);
  const missions = useSim((s) => s.missions);
  const env = useSim((s) => s.env);

  const rescueAvail = resources.filter((r) => r.kind === "rescue" && r.status === "available").length;
  const ambulanceAvail = resources.filter((r) => r.kind === "ambulance" && r.status === "available").length;
  const boatsAvail = resources.filter((r) => r.kind === "boat" && r.status === "available").length;
  const hospitalsHot = hospitals.filter((h) => h.occupied / h.beds > 0.85).length;
  const shelterOccPct = Math.round((shelters.reduce((a, s) => a + s.occupied, 0) / shelters.reduce((a, s) => a + s.capacity, 0)) * 100);
  const failedInfra = infra.filter((i) => i.status !== "operational").length;
  const affected = incidents.reduce((a, i) => a + i.affected, 0);
  const sos = events.filter((e) => e.source === "sos_app" || e.source === "call").length;

  const sortedInc = [...incidents].sort((a, b) => b.priority - a.priority);
  const pendingReco = recos.filter((r) => r.status === "pending")[0];

  return (
    <div className="grid gap-3 p-3 xl:grid-cols-[1fr_360px]">
      <div className="space-y-3">
        {/* KPI row */}
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-6">
          <KPI
            label="Active incidents"
            value={incidents.length}
            tone="info"
            icon={<AlertOctagon className="h-3.5 w-3.5" />}
            sub={`${incidents.filter((i) => i.severity === "critical").length} critical`}
            dataSource="Emergency Dispatch (112 Call Center & SOS App Logs)"
            dataBreakdown="Consolidated incident tracker summing active citizen alerts, police reports, and fire incidents."
          />
          <KPI
            label="People affected"
            value={affected.toLocaleString()}
            tone="warn"
            icon={<Users className="h-3.5 w-3.5" />}
            dataSource="GIS Population Density Overlay & Incident Reports"
            dataBreakdown="Estimated volume of residents inside active disaster buffer zones, prioritized by vulnerability ratings."
          />
          <KPI
            label="Active SOS"
            value={sos}
            tone="critical"
            icon={<LifeBuoy className="h-3.5 w-3.5" />}
            delta="+18 in 20m"
            dataSource="ReliefCore Mobile SOS App & GPS Location Pings"
            dataBreakdown="Direct mobile SOS app distress signals flagged with GPS coordinates and high-priority urgency levels."
          />
          <KPI
            label="Rescue teams"
            value={rescueAvail}
            tone="ok"
            icon={<Radio className="h-3.5 w-3.5" />}
            sub="Available"
            dataSource="NDRF Operational Deployment Roster"
            dataBreakdown="Tracked rescue teams equipped with heavy tools currently logged as 'available' in local staging yards."
          />
          <KPI
            label="Ambulances"
            value={ambulanceAvail}
            tone="ok"
            icon={<Ambulance className="h-3.5 w-3.5" />}
            sub="Available"
            dataSource="EMRI Ambulance Dispatch Registry"
            dataBreakdown="Ambulances equipped with advanced life support, currently logged as 'available' inside the EOC."
          />
          <KPI
            label="Rescue boats"
            value={boatsAvail}
            tone="info"
            icon={<Waves className="h-3.5 w-3.5" />}
            sub="Available"
            dataSource="Fisheries Dept & Marine Rescue Roster"
            dataBreakdown="Rescue vessels and inflatable boats suitable for low-lying waterlogged zones currently available."
          />
          <KPI
            label="Hospitals ≥ 85%"
            value={hospitalsHot}
            tone="high"
            icon={<Building2 className="h-3.5 w-3.5" />}
            sub={`of ${hospitals.length} tracked`}
            dataSource="Gov Health Portal API & Local Bed Telemetry Feed"
            dataBreakdown="Tracked medical centers showing bed occupancy above the 85% safety threshold."
          />
          <KPI
            label="Shelter occupancy"
            value={`${shelterOccPct}%`}
            tone={shelterOccPct > 80 ? "high" : "info"}
            icon={<TentTree className="h-3.5 w-3.5" />}
            dataSource="Relief Camp Registry API"
            dataBreakdown="Aggregated occupancy rate across all active shelters (evacuee count / total shelter capacity)."
          />
          <KPI
            label="Infra failures"
            value={failedInfra}
            tone={failedInfra > 0 ? "critical" : "ok"}
            icon={<Wrench className="h-3.5 w-3.5" />}
            dataSource="Municipal IoT Sensors & Utility Reports"
            dataBreakdown="Bridges, electricity substations, water pipelines, and communications towers reporting non-operational status."
          />
          <KPI
            label="Active missions"
            value={missions.length}
            tone="ai"
            icon={<RouteIcon className="h-3.5 w-3.5" />}
            dataSource="EOC Mission Dispatch Registry"
            dataBreakdown="Rescue missions currently accepted, en route, on scene, or returning, excluding completed status."
          />
          <KPI
            label="Rainfall"
            value={`${env.rainfall.toFixed(0)}mm/h`}
            tone="info"
            sub={`River ${env.riverLevel.toFixed(1)}m`}
            dataSource="IMD Meteorological Radars & River Gauge Sensors"
            dataBreakdown="Live rainfall precipitation rate (mm/h) and river level depth tracking sensors."
          />
          <KPI
            label="Wind"
            value={`${env.windSpeed.toFixed(0)}km/h`}
            tone="info"
            sub={`Vis ${env.visibility.toFixed(1)}km`}
            dataSource="Coastal Weather Buoys & Doppler Radars"
            dataBreakdown="Live coastal wind velocity tracking (km/h) and optical visibility gauges."
          />
        </div>

        {/* Map */}
        <Panel className="overflow-hidden">
          <PanelHeader title="Live Disaster Map — Tamil Nadu" subtitle="Interactive tactical overlay"
            actions={<Link to="/map" className="rounded-sm border border-border px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground">Full map ↗</Link>} />
          <div className="h-[440px]"><TacticalMap /></div>
        </Panel>

        {/* Incident priority table + AI reco */}
        <div className="grid gap-3 lg:grid-cols-[1.35fr_1fr]">
          <Panel>
            <PanelHeader title="Prioritized Incidents"
              subtitle={`${incidents.length} active • ranked by dynamic priority score`}
              actions={
                <div className="flex items-center gap-2">
                  <span className="rounded bg-op-info/15 border border-op-info/30 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-op-info font-bold">
                    SQLite DB via Server Fn
                  </span>
                  <Link to="/priority" className="rounded-sm border border-border px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground">View all ↗</Link>
                </div>
              } />
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]">
                <thead className="bg-panel-elevated text-[10.5px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-3 py-1.5 text-left">#</th>
                    <th className="px-2 py-1.5 text-left">Incident</th>
                    <th className="px-2 py-1.5 text-left">Zone</th>
                    <th className="px-2 py-1.5 text-left">Sev</th>
                    <th className="px-2 py-1.5 text-right">Affected</th>
                    <th className="px-2 py-1.5 text-right">Reports</th>
                    <th className="px-2 py-1.5 text-right">Priority</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedInc.map((inc, i) => (
                    <tr key={inc.id} className="border-t border-border hover:bg-accent/50">
                      <td className="px-3 py-1.5 font-mono text-muted-foreground">{i + 1}</td>
                      <td className="px-2 py-1.5">
                        <div className="font-medium">{inc.title}</div>
                        <div className="font-mono text-[10.5px] text-muted-foreground">{inc.id} · {formatDistanceToNow(inc.updatedAt)} ago</div>
                      </td>
                      <td className="px-2 py-1.5 font-mono">{inc.zone}</td>
                      <td className="px-2 py-1.5"><SeverityBadge severity={inc.severity} /></td>
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums">{inc.affected.toLocaleString()}</td>
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums">{inc.reports}</td>
                      <td className="px-2 py-1.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <PriorityBadge score={inc.priority} />
                          {inc.priority > inc.prevPriority && (
                            <span className="font-mono text-[10px] text-op-high">↑{inc.priority - inc.prevPriority}</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="AI Recommendation" subtitle="Explainable • Human-approved dispatch"
              actions={
                <div className="flex items-center gap-2">
                  <span className="rounded bg-op-ai/15 border border-op-ai/30 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-op-ai font-bold">
                    AI Inference Store
                  </span>
                  <StatusPill tone="ai" label="Priority engine" />
                </div>
              } />
            {pendingReco ? (
              <AIRecoInline recoId={pendingReco.id} />
            ) : (
              <div className="p-4 text-[12px] text-muted-foreground">All recent AI recommendations processed.</div>
            )}
          </Panel>
        </div>
      </div>

      {/* Right column: alerts + feed */}
      <aside className="space-y-3">
        <Panel>
          <PanelHeader title="Critical Alerts" subtitle={`${alerts.filter((a) => !a.read).length} unread`}
            actions={
              <div className="flex items-center gap-2">
                <span className="rounded bg-op-info/15 border border-op-info/30 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-op-info font-bold">
                  SQLite DB (Alerts)
                </span>
                <Bell className="h-3.5 w-3.5 text-muted-foreground" />
              </div>
            } />
          <div className="max-h-[260px] overflow-y-auto divide-y divide-border">
            {alerts.slice(0, 8).map((a) => (
              <div key={a.id} className="p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <SeverityBadge severity={a.severity} />
                  <span className="font-mono text-[10px] text-muted-foreground">{formatDistanceToNow(a.timestamp)} ago</span>
                </div>
                <div className="mt-1 text-[12.5px] font-medium">{a.title}</div>
                <div className="text-[11px] text-muted-foreground">{a.body}</div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Live Intelligence Feed" subtitle="Multi-source disaster events"
            actions={
              <div className="flex items-center gap-2">
                <span className="rounded bg-op-info/15 border border-op-info/30 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-op-info font-bold">
                  SQLite DB (Events)
                </span>
                <Link to="/feed" className="text-[11px] text-muted-foreground hover:text-foreground">Feed ↗</Link>
              </div>
            } />
          <div className="max-h-[420px] overflow-y-auto divide-y divide-border">
            {events.slice(0, 20).map((e) => (
              <div key={e.id} className="p-2.5 rc-fade-in">
                <div className="flex items-center justify-between gap-2">
                  <StatusPill tone={e.severity === "critical" ? "critical" : e.severity === "high" ? "high" : "info"} label={e.source} dot={false} />
                  <span className="font-mono text-[10px] text-muted-foreground">{formatDistanceToNow(e.timestamp)} ago</span>
                </div>
                <div className="mt-1 text-[12px]">{e.text}</div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-muted-foreground">{ZONES.find(z => z.id === e.zone)?.name || e.zone} · {e.id}</span>
                  <span className={"font-mono text-[10px] " + (e.verified ? "text-op-ok" : "text-op-warn")}>
                    {e.verified ? "verified" : "unverified"} · conf {(e.confidence * 100).toFixed(0)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </aside>
    </div>
  );
}

export function AIRecoInline({ recoId }: { recoId: string }) {
  const reco = useSim((s) => s.recommendations.find((r) => r.id === recoId))!;
  const inc = useSim((s) => s.incidents.find((i) => i.id === reco.incidentId));
  const resources = useSim((s) => s.resources);
  const approve = useSim((s) => s.approveReco);
  const modify = useSim((s) => s.modifyReco);
  const reject = useSim((s) => s.rejectReco);

  return (
    <div className="space-y-3 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-mono text-[10.5px] uppercase tracking-widest text-op-ai">AI-{reco.id}</div>
          <div className="mt-0.5 truncate text-[13px] font-semibold">{inc?.title ?? "Incident"}</div>
        </div>
        <SeverityBadge severity={inc?.severity ?? "high"} />
      </div>
      <div>
        <div className="mb-1 flex items-center justify-between text-[11px]">
          <span className="font-mono uppercase tracking-widest text-muted-foreground">AI confidence</span>
          <span className="font-mono text-op-ai">{Math.round(reco.confidence * 100)}%</span>
        </div>
        <ConfidenceBar value={reco.confidence} />
      </div>
      <div className="rounded-md border border-op-ai/30 bg-op-ai/5 p-2.5">
        <div className="mb-1 flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-widest text-op-ai">
          <Brain className="h-3 w-3" /> Why this decision?
        </div>
        <p className="text-[12px] leading-relaxed text-foreground/90">{reco.reasoning}</p>
      </div>
      <div>
        <div className="mb-1 font-mono text-[10.5px] uppercase tracking-widest text-muted-foreground">Recommended deployment · ETA {Math.round(reco.eta / 60)}m</div>
        <div className="flex flex-wrap gap-1.5">
          {reco.resourceIds.map((rid) => {
            const r = resources.find((x) => x.id === rid);
            return <span key={rid} className="rounded-sm border border-border bg-panel-elevated px-1.5 py-0.5 font-mono text-[10.5px]">{r?.label ?? rid}</span>;
          })}
        </div>
      </div>
      <div>
        <div className="mb-1 font-mono text-[10.5px] uppercase tracking-widest text-muted-foreground">Contributing factors</div>
        <dl className="grid grid-cols-2 gap-1 text-[11.5px]">
          {reco.factors.map((f) => (
            <div key={f.label} className="flex items-center justify-between rounded-sm border border-border bg-panel-elevated px-2 py-1">
              <dt className="text-muted-foreground">{f.label}</dt>
              <dd className="font-mono">{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {/* Regulatory policy notice */}
      {reco.status === "pending" && (
        <div className="rounded-sm border border-op-ai/30 bg-op-ai/5 p-2 font-sans text-[10.5px] leading-relaxed text-muted-foreground flex gap-1.5">
          <ShieldAlert className="h-4 w-4 text-op-ai shrink-0 mt-0.5" />
          <span>
            <strong>EOC Policy:</strong> AI-recommended deployment holds as recommendation only. Explicit Admin Operator approval is required to dispatch units.
          </span>
        </div>
      )}
      {reco.status === "pending" ? (
        <div className="flex flex-wrap gap-2 pt-1">
          <button onClick={() => approve(reco.id)}
            className="inline-flex items-center gap-1.5 rounded-sm bg-op-ok px-3 py-1.5 text-[12px] font-semibold text-op-ok-foreground hover:opacity-90">
            <HeartPulse className="h-3.5 w-3.5" /> Approve deployment
          </button>
          <button onClick={() => modify(reco.id)}
            className="rounded-sm border border-border bg-panel-elevated px-3 py-1.5 text-[12px] font-semibold hover:bg-accent">
            Modify
          </button>
          <button onClick={() => reject(reco.id)}
            className="rounded-sm border border-op-critical/40 bg-op-critical/10 px-3 py-1.5 text-[12px] font-semibold text-op-critical hover:bg-op-critical/20">
            Reject
          </button>
        </div>
      ) : (
        <div className="pt-1"><StatusPill tone={reco.status === "approved" ? "ok" : reco.status === "rejected" ? "critical" : "warn"} label={reco.status} /></div>
      )}
    </div>
  );
}
