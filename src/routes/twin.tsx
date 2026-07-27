import { createFileRoute } from "@tanstack/react-router";
import { Panel, PanelHeader, StatusPill, SeverityBadge } from "@/components/relief/primitives";
import { TacticalMap } from "@/components/relief/TacticalMap";
import { useSim, formatSimTime } from "@/store/simulation";
import {
  saveCustomScenarioTemplate,
  getSavedScenarioTemplates,
  deleteScenarioTemplate,
} from "@/lib/server-simulation";
import { Play, Pause, RotateCcw, CloudRain, Wind, Activity, Flame, ShieldAlert, AlertTriangle, MapPin, Clock, List } from "lucide-react";
import { useState, useEffect } from "react";
import { formatDistanceToNow } from "date-fns";
import type { ZoneId } from "@/data/zones";
import type { Severity } from "@/store/simulation";

export const Route = createFileRoute("/twin")({
  head: () => ({
    meta: [
      { title: "Digital Twin & Simulation Console — ReliefCore" },
      { name: "description", content: "Virtual city simulation and disaster scenario lab." },
      { property: "og:title", content: "Digital Twin — ReliefCore" },
      { property: "og:description", content: "Virtual city simulation lab." },
    ],
  }),
  component: TwinPage,
});

const ALL_ZONES: Array<{ id: ZoneId; name: string }> = [
  { id: "Z1", name: "Chennai District" },
  { id: "Z2", name: "Trichy District" },
  { id: "Z3", name: "Coimbatore District" },
  { id: "Z4", name: "Madurai District" },
  { id: "Z5", name: "Cuddalore District" },
  { id: "Z6", name: "Salem District" },
  { id: "Z7", name: "Tirunelveli District" },
  { id: "Z8", name: "Kanyakumari District" },
];

const STEP_DETAILS: Record<string, Array<{ title: string; desc: string }>> = {
  flood: [
    { title: "Torrential Rain Warning", desc: "Heavy downpours initiate in affected sectors. Accumulations rising." },
    { title: "River Level Surge", desc: "Kaveri river flow gauge rises rapidly. Dangerous volumes approaching." },
    { title: "Road Inundation", desc: "Low-lying transport channels waterlogged. Transit status degraded." },
    { title: "Residential SOS Cluster", desc: "First wave of stranded citizen distress requests via SOS app." },
    { title: "Substation Failure", desc: "Power substation submerged. Local grid shuts down for safety." },
    { title: "Hospital ICU Strain", desc: "Coastal hospital admissions spike. Diverting minor ambulance cases." },
    { title: "Relief Camp Saturation", desc: "Evacuation camp reaches maximum limit. Supply replenishment urged." },
    { title: "AI Response Generation", desc: "Explainable dispatch proposals formulated for commander approval." },
    { title: "Bridge Stress Threat", desc: "Riverside Bridge B-14 reporting structural sensor alerts. Closed." },
    { title: "NDRF Staging Stabilized", desc: "NDRF boats fully stage emergency routes. Weather conditions easing." }
  ],
  cyclone: [
    { title: "Storm Warning Active", desc: "Cyclone storm track approaches coast. Gale force winds initiate." },
    { title: "Storm Surge Flooding", desc: "High tide wave surge sweeps saltwater into coastal residential blocks." },
    { title: "Telecom Degrade", desc: "Antennas misaligned by structural vibrations. Comms channel drops." },
    { title: "Arterial Road Block", desc: "NH-48 blocked by fallen poles and debris. Transit lanes disabled." },
    { title: "Coastal Grid Collapse", desc: "Transmission cables snap. Regional blackout in coastal zones." },
    { title: "Mass Evacuation ordered", desc: "Operations order immediate relocation. Inland shelters filling." },
    { title: "CT-11 Mast Collapse", desc: "Coastal communication mast breaks. Radio signal completely lost." },
    { title: "AI Staging Optimization", desc: "AI computes optimal staging spots for clearing units and pumps." },
    { title: "Auxiliary Power Active", desc: "Coastal Medical Centre generator engages. Fuel staging priority." },
    { title: "Eyewall Crosses Coast", desc: "Peak wind speeds recorded. Operations halt until eyewall passes." }
  ],
  earthquake: [
    { title: "Tremor Recorded", desc: "Mag 6.4 seismic activity registers citywide. Tremors shake old city." },
    { title: "Rubble Entrapments", desc: "Dense residential quarters report structural collapses." },
    { title: "Central Ave Fissures", desc: "Ground displacement damages main road. Bridge approach cracked." },
    { title: "Logistics Trauma SOS", desc: "SOS: survivors trapped under concrete slabs in warehouse." },
    { title: "Water Main Rupture", desc: "WT-02 treatment plant conduits break. Regional water pressure drops." },
    { title: "Trauma Saturation", desc: "Hospital trauma unit saturated. Diverting minor casualties." },
    { title: "Secondary Gas Fire", desc: "Gas lines breach in industrial corridor Coimbatore District. Secondary blaze spreads." },
    { title: "AI NDRF Recommendations", desc: "AI generates routing proposals for NDRF heavy excavation forces." },
    { title: "Substation Collapse", desc: "Riverside substation collapses. Massive power outages." },
    { title: "Aftershock Warning", desc: "Mag 4.8 aftershock triggers alerts. Rescue operations warned." }
  ],
  fire: [
    { title: "High-Temp Sensor Alarm", desc: "Industrial park sensors detect thermal surges. Smoke alarms activate." },
    { title: "Warehouse Fire Outbreak", desc: "Chemical storage facility catches fire. Wind spreads flames." },
    { title: "Access Staging Cordon", desc: "Police cordon main roads to allow clear route for fire engines." },
    { title: "Office Trap SOS", desc: "SOS: personnel stranded inside warehousing admin office. Smoke log." },
    { title: "Safety Power Trip", desc: "Melting power line cables trigger safety breakers. Local blackout." },
    { title: "Toxic Plume Alert", desc: "Chemical combustion dispersion plume moving downwind toward Chennai District." },
    { title: "Inland Evacuation", desc: "Downwind central sectors advised to relocate. Safe shelters ready." },
    { title: "Smoke Inhalation Saturation", desc: "Local clinic reports admissions saturation. Supply emergency." },
    { title: "AI Suppression Strategy", desc: "AI generates foam tenders and hazmat suit dispatch recommendation." },
    { title: "WT-02 Pressure Plunge", desc: "Industrial water main loop pressure drops. Specialized foam active." }
  ]
};

function TwinPage() {
  const isCustomActive = useSim((s) => s.isCustomActive);
  const disasterType = useSim((s) => s.disasterType);
  const disasterSeverity = useSim((s) => s.disasterSeverity);
  const affectedZones = useSim((s) => s.affectedZones);
  const progressionStep = useSim((s) => s.progressionStep);

  const env = useSim((s) => s.env);
  const clock = useSim((s) => s.simClock);
  const speed = useSim((s) => s.speed);
  const playing = useSim((s) => s.playing);
  const events = useSim((s) => s.events);

  const play = useSim((s) => s.play);
  const pause = useSim((s) => s.pause);
  const reset = useSim((s) => s.reset);
  const setSpeed = useSim((s) => s.setSpeed);
  const startCustomScenario = useSim((s) => s.startCustomScenario);

  // Local Form state
  const [localType, setLocalType] = useState<"flood" | "cyclone" | "earthquake" | "fire">("flood");
  const [localSeverity, setLocalSeverity] = useState<Severity>("medium");
  const [localZones, setLocalZones] = useState<ZoneId[]>(["Z7"]);
  const [templateName, setTemplateName] = useState("");
  const [savedTemplates, setSavedTemplates] = useState<any[]>([]);

  // Load templates on mount
  useEffect(() => {
    getSavedScenarioTemplates()
      .then((res) => setSavedTemplates(res || []))
      .catch((err) => console.error("Error loading templates:", err));
  }, []);

  const toggleZone = (zid: ZoneId) => {
    setLocalZones((prev) =>
      prev.includes(zid) ? prev.filter((z) => z !== zid) : [...prev, zid]
    );
  };

  const handleLaunch = () => {
    if (localZones.length === 0) return;
    startCustomScenario(localType, localSeverity, localZones).catch((err) =>
      console.error("Error starting scenario:", err)
    );
  };

  const handleReset = () => {
    reset().catch((err) => console.error("Error resetting:", err));
  };

  const handleSaveTemplate = async () => {
    if (!templateName.trim() || localZones.length === 0) return;
    try {
      const res = await saveCustomScenarioTemplate({
        data: {
          name: templateName,
          type: localType,
          severity: localSeverity,
          zones: localZones,
        },
      });
      if (res) {
        setSavedTemplates(res);
        setTemplateName("");
      }
    } catch (err) {
      console.error("Error saving template:", err);
    }
  };

  const handleDeleteTemplate = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation(); // prevent triggering template load selection
    try {
      const res = await deleteScenarioTemplate({ data: { id } });
      if (res) setSavedTemplates(res);
    } catch (err) {
      console.error("Error deleting template:", err);
    }
  };

  const handleSelectTemplate = (tpl: any) => {
    setLocalType(tpl.type);
    setLocalSeverity(tpl.severity);
    setLocalZones(tpl.zones);
  };

  const currentStepInfo = disasterType && progressionStep > 0
    ? STEP_DETAILS[disasterType]?.[progressionStep - 1]
    : null;

  return (
    <div className="grid gap-3 p-3 lg:grid-cols-[340px_1fr]">
      {/* Sidebar controls */}
      <div className="space-y-3">
        {!isCustomActive ? (
          <Panel>
            <PanelHeader title="Simulation Wizard" subtitle="Configure custom scenario" />
            <div className="space-y-4 p-3 text-[12px]">
              {/* Type */}
              <div className="space-y-1.5">
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Disaster Type</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { id: "flood", label: "Flood", icon: CloudRain, color: "text-op-info border-op-info/30 bg-op-info/5 hover:bg-op-info/10" },
                    { id: "cyclone", label: "Cyclone", icon: Wind, color: "text-op-ai border-op-ai/30 bg-op-ai/5 hover:bg-op-ai/10" },
                    { id: "earthquake", label: "Earthquake", icon: Activity, color: "text-op-critical border-op-critical/30 bg-op-critical/5 hover:bg-op-critical/10" },
                    { id: "fire", label: "Urban Fire", icon: Flame, color: "text-op-high border-op-high/30 bg-op-high/5 hover:bg-op-high/10" },
                  ].map((t) => {
                    const Icon = t.icon;
                    const active = localType === t.id;
                    return (
                      <button
                        key={t.id}
                        onClick={() => setLocalType(t.id as any)}
                        className={`flex items-center gap-2 rounded-sm border px-2.5 py-2 font-medium transition-colors ${
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : t.color
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Severity */}
              <div className="space-y-1.5">
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Severity Level</span>
                <div className="flex flex-wrap gap-1.5">
                  {(["low", "medium", "high", "critical"] as Severity[]).map((s) => {
                    const active = localSeverity === s;
                    return (
                      <button
                        key={s}
                        onClick={() => setLocalSeverity(s)}
                        className={`rounded-sm border px-2.5 py-1 font-semibold uppercase tracking-wider text-[10px] transition-colors ${
                          active
                            ? "border-primary bg-primary/20 text-primary"
                            : "border-border bg-panel-elevated text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Zones */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Affected Zones</span>
                  <span className="font-mono text-[10px] text-muted-foreground">{localZones.length} selected</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 max-h-[140px] overflow-y-auto pr-1">
                  {ALL_ZONES.map((z) => {
                    const selected = localZones.includes(z.id);
                    return (
                      <button
                        key={z.id}
                        onClick={() => toggleZone(z.id)}
                        className={`flex items-center gap-1.5 rounded-sm border px-2 py-1.5 text-left text-[11px] transition-colors ${
                          selected
                            ? "border-primary bg-primary/10 text-foreground font-medium"
                            : "border-border bg-panel-elevated text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <MapPin className={`h-3 w-3 shrink-0 ${selected ? "text-primary" : "text-muted-foreground"}`} />
                        <span className="truncate">{z.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Save Configuration as Database Template */}
              <div className="space-y-1.5 pt-2 border-t border-border">
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Save Configuration as Template</span>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="e.g., Cyclone Coastal Z5"
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                    className="flex-1 rounded-sm border border-border bg-panel px-2.5 py-1.5 text-[11px] placeholder:text-muted-foreground focus:outline-none focus:border-primary text-foreground"
                  />
                  <button
                    onClick={handleSaveTemplate}
                    disabled={!templateName.trim() || localZones.length === 0}
                    className="rounded-sm bg-primary/20 px-3 py-1.5 text-[11px] font-bold text-primary hover:bg-primary/30 disabled:opacity-40"
                  >
                    SAVE
                  </button>
                </div>
              </div>

              {/* Saved Scenario Templates */}
              {savedTemplates.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-border">
                  <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Saved Templates</span>
                  <div className="space-y-1.5 max-h-[140px] overflow-y-auto pr-1">
                    {savedTemplates.map((t) => (
                      <div
                        key={t.id}
                        onClick={() => handleSelectTemplate(t)}
                        className="group flex items-center justify-between rounded-sm border border-border bg-panel-elevated p-2 cursor-pointer hover:border-primary/50 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-foreground truncate text-[11.5px]">{t.name}</div>
                          <div className="font-mono text-[9px] text-muted-foreground truncate uppercase mt-0.5">
                            {t.type} · {t.severity} · {t.zones.join(", ")}
                          </div>
                        </div>
                        <button
                          onClick={(e) => handleDeleteTemplate(t.id, e)}
                          className="opacity-0 group-hover:opacity-100 rounded-sm text-op-critical hover:bg-op-critical/15 px-2 py-0.5 text-[10px] transition-opacity"
                        >
                          DELETE
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Launch */}
              <button
                onClick={handleLaunch}
                disabled={localZones.length === 0}
                className="w-full flex justify-center items-center gap-2 rounded-sm bg-primary px-3 py-2.5 font-bold text-primary-foreground hover:opacity-90 disabled:opacity-40"
              >
                <Play className="h-4 w-4 fill-current" />
                Configure & Launch Simulation
              </button>
            </div>
          </Panel>
        ) : (
          <>
            {/* Active scenario metadata */}
            <Panel>
              <PanelHeader title="Active Simulation" subtitle="Configured scenario details" />
              <div className="space-y-3 p-3 text-[12px]">
                <div className="flex items-center justify-between rounded-sm border border-border bg-panel-elevated px-2 py-1.5">
                  <span className="text-muted-foreground">Scenario</span>
                  <span className="font-semibold uppercase tracking-wider text-[11px] text-primary">{disasterType}</span>
                </div>
                <div className="flex items-center justify-between rounded-sm border border-border bg-panel-elevated px-2 py-1.5">
                  <span className="text-muted-foreground">Severity</span>
                  <SeverityBadge severity={disasterSeverity || "medium"} />
                </div>
                <div className="space-y-1">
                  <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">Impacted Zones</span>
                  <div className="flex flex-wrap gap-1">
                    {affectedZones.map((zid) => (
                      <span key={zid} className="rounded-sm border border-border bg-panel-elevated px-2 py-0.5 font-mono text-[10.5px]">
                        {zid}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </Panel>

            {/* Simulation Timeline */}
            <Panel>
              <PanelHeader title="Simulation Timeline" subtitle={`Step ${progressionStep} of 10`} />
              <div className="space-y-3 p-3 text-[12px]">
                {/* Progress bar */}
                <div>
                  <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all duration-300"
                      style={{ width: `${progressionStep * 10}%` }}
                    />
                  </div>
                  <div className="mt-1 flex justify-between font-mono text-[10px] text-muted-foreground">
                    <span>T+00s</span>
                    <span>T+100s</span>
                  </div>
                </div>

                {/* Step detail card */}
                {currentStepInfo ? (
                  <div className="rounded-md border border-primary/20 bg-primary/5 p-2.5">
                    <div className="flex items-start gap-1.5 font-semibold text-foreground text-[12.5px]">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-primary mt-0.5" />
                      {currentStepInfo.title}
                    </div>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
                      {currentStepInfo.desc}
                    </p>
                  </div>
                ) : (
                  <div className="p-2 text-center text-muted-foreground font-mono text-[11px]">
                    Waiting for step progression...
                  </div>
                )}
              </div>
            </Panel>

            {/* Telemetry Metrics */}
            <Panel>
              <PanelHeader title="Telemetry Metrics" subtitle="Dynamic environment sensors" />
              <div className="space-y-2 p-3 text-[12px]">
                {disasterType === "flood" && (
                  <>
                    <ParamMetric label="Rainfall Rate" value={`${env.rainfall.toFixed(0)} mm/h`} icon={CloudRain} />
                    <ParamMetric label="River Flow Gauge" value={`${env.riverLevel.toFixed(2)} m`} icon={Activity} />
                    <ParamMetric label="Optical Visibility" value={`${env.visibility.toFixed(1)} km`} icon={Wind} />
                  </>
                )}
                {disasterType === "cyclone" && (
                  <>
                    <ParamMetric label="Wind Velocity" value={`${env.windSpeed.toFixed(0)} km/h`} icon={Wind} />
                    <ParamMetric label="Rainfall Rate" value={`${env.rainfall.toFixed(0)} mm/h`} icon={CloudRain} />
                    <ParamMetric label="Optical Visibility" value={`${env.visibility.toFixed(1)} km`} icon={Activity} />
                  </>
                )}
                {disasterType === "earthquake" && (
                  <>
                    <ParamMetric label="Tremor Amplitude" value={`${(progressionStep * 0.9 + Math.random() * 0.5).toFixed(1)} Gal`} icon={Activity} />
                    <ParamMetric label="Grid Frequency" value={`${(49.8 + Math.random() * 0.3).toFixed(2)} Hz`} icon={Wind} />
                    <ParamMetric label="Visibility" value={`${env.visibility.toFixed(1)} km`} icon={CloudRain} />
                  </>
                )}
                {disasterType === "fire" && (
                  <>
                    <ParamMetric label="Flame Core Temp" value={`${(env.temperature + progressionStep * 3).toFixed(1)} °C`} icon={Flame} />
                    <ParamMetric label="Visibility" value={`${env.visibility.toFixed(1)} km`} icon={Wind} />
                    <ParamMetric label="Hydrant Pressure" value={`${Math.max(12, 100 - progressionStep * 9.5).toFixed(0)} PSI`} icon={Activity} />
                  </>
                )}
              </div>
            </Panel>

            {/* Playback Controls */}
            <Panel>
              <PanelHeader title="Playback Console" subtitle={`T+${formatSimTime(clock)}`} />
              <div className="flex flex-wrap gap-1.5 p-2">
                <button
                  onClick={playing ? pause : play}
                  className="inline-flex items-center gap-1.5 rounded-sm bg-primary px-3 py-1.5 text-[11px] font-bold text-primary-foreground hover:opacity-90"
                >
                  {playing ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current" />}
                  {playing ? "PAUSE" : "RESUME"}
                </button>
                <button
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-panel-elevated px-3 py-1.5 text-[11px] font-bold hover:bg-accent"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  RESET
                </button>
                <div className="h-7 w-px bg-border my-auto mx-0.5" />
                {[1, 2, 5, 10].map((v) => (
                  <button
                    key={v}
                    onClick={() => setSpeed(v)}
                    className={`rounded-sm border px-2 py-1 font-mono text-[11px] font-semibold transition-colors ${
                      speed === v
                        ? "border-primary bg-primary/20 text-primary"
                        : "border-border bg-panel-elevated text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {v}x
                  </button>
                ))}
              </div>
            </Panel>
          </>
        )}
      </div>

      {/* Main map + event logs */}
      <div className="space-y-3">
        {/* Map Panel */}
        <Panel className="overflow-hidden">
          <PanelHeader
            title="Digital Twin Simulation Overlay"
            subtitle="Cause-and-effect GIS spatial telemetry"
            actions={<StatusPill tone={isCustomActive ? "ai" : "idle"} label={isCustomActive ? "SIMULATION ACTIVE" : "AWAITING CONFIG"} />}
          />
          <div className="h-[460px]">
            <TacticalMap />
          </div>
        </Panel>

        {/* Live event logs */}
        {isCustomActive && (
          <Panel>
            <PanelHeader title="Simulation Log & Timeline Feed" subtitle="Sequence of generated simulation alerts" actions={<List className="h-4 w-4 text-muted-foreground" />} />
            <div className="max-h-[300px] overflow-y-auto divide-y divide-border pr-1">
              {events.length > 0 ? (
                events.map((e) => (
                  <div key={e.id} className="p-3 rc-fade-in flex items-start gap-3">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-sm bg-primary/10 text-primary mt-0.5">
                      <Clock className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-sm border border-primary/30 bg-primary/10 px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-wider text-primary">
                          {e.source}
                        </span>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {formatDistanceToNow(e.timestamp)} ago
                        </span>
                      </div>
                      <p className="mt-1 text-[12px] leading-relaxed text-foreground/90">{e.text}</p>
                      <div className="mt-1.5 flex flex-wrap gap-2 text-[10px] text-muted-foreground font-mono">
                        <span>Zone: {e.zone}</span>
                        <span>•</span>
                        <span>Confidence: {(e.confidence * 100).toFixed(0)}%</span>
                        <span>•</span>
                        <span>Verified</span>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-muted-foreground font-mono text-[12px]">
                  No simulation logs generated yet. Wait for timeline ticks.
                </div>
              )}
            </div>
          </Panel>
        )}
      </div>
    </div>
  );
}

function ParamMetric({ label, value, icon: Icon }: { label: string; value: string; icon: any }) {
  return (
    <div className="flex items-center justify-between rounded-sm border border-border bg-panel-elevated px-2.5 py-2">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="h-3.5 w-3.5 text-primary" />
        <span>{label}</span>
      </div>
      <span className="font-mono font-bold text-foreground">{value}</span>
    </div>
  );
}
