import { ZONES, type ZoneId } from "@/data/zones";
import { HOSPITALS, SHELTERS, RESOURCES, INFRA, type Resource, type Hospital, type Shelter, type Infra, type InfraStatus, type ResourceStatus } from "@/data/entities";
import type { EventSource, Severity, IntelEvent, IncidentType, IncidentStatus, Incident, Mission, FieldUpdate, AIRecommendation, Alert, AuditEntry, DisasterEnv, ZoneState } from "@/store/simulation";
import { createServerFn } from "@tanstack/react-start";
import {
  saveAuditToDb,
  getAuditsFromDb,
  saveScenarioToDb,
  getScenariosFromDb,
  deleteScenarioFromDb,
  saveSimSnapshot,
  loadSimSnapshot,
  clearSimSnapshot,
  getContactsByRole,
} from "./db";

// Unique ID generator helper
const uid = (p: string) => `${p}-${Math.floor(Math.random() * 1e6).toString(36).toUpperCase()}`;

// Interface representing the full simulation state
export interface BackendSimState {
  disasterType: "flood" | "cyclone" | "earthquake" | "fire" | null;
  disasterSeverity: Severity;
  affectedZones: ZoneId[];
  isCustomActive: boolean;
  progressionStep: number;
  lastStepTime: number;

  scenario: string;
  simClock: number;
  playing: boolean;
  speed: number;
  mode: "SIMULATION" | "LIVE";
  allocationStrategy: "minimize_eta" | "maximize_crew" | "conserve_reserves";

  env: DisasterEnv;
  zones: Record<ZoneId, ZoneState>;
  hospitals: Hospital[];
  shelters: Shelter[];
  resources: Resource[];
  infra: Infra[];
  incidents: Incident[];
  events: IntelEvent[];
  missions: Mission[];
  recommendations: AIRecommendation[];
  alerts: Alert[];
  audit: AuditEntry[];
  pipelineFlow: number;
}

// Global baseline variables
const baselineEnv = (): DisasterEnv => ({
  rainfall: 0,
  riverLevel: 1.8,
  windSpeed: 10,
  temperature: 28,
  visibility: 10.0,
});

const baselineZones = (): Record<ZoneId, ZoneState> =>
  Object.fromEntries(ZONES.map((z) => [z.id, {
    id: z.id, floodDepth: 0, windDamage: 0, fire: 0, power: 1.0, comms: 1.0,
  }])) as Record<ZoneId, ZoneState>;

// Helper to compute dynamic priority score
function computePriority(inc: Incident, zoneState: ZoneState, env: DisasterEnv): number {
  const severity = inc.severity === "critical" ? 25 : inc.severity === "high" ? 20 : inc.severity === "medium" ? 14 : 8;
  const popRisk = Math.min(20, Math.round((inc.affected / 15000) * 12 + (inc.vulnerable / 8000) * 8));
  const med = Math.min(20, inc.medicalUrgency);
  const infra = Math.min(15, inc.infraImpact);
  const acc = Math.min(10, inc.accessibility);
  const weather = Math.min(10, inc.weatherRisk + (env.rainfall > 40 ? 2 : 0));
  const conf = Math.min(10, inc.confidence);
  const flood = Math.round(zoneState.floodDepth * 4);
  return Math.max(0, Math.min(100, severity + popRisk + med + infra + acc + weather + conf + flood));
}

// Helper to add audit logs locally and persist to SQLite (fire-and-forget)
function addAuditEntry(s: BackendSimState, actor: string, action: string, entity: string, reason?: string) {
  const log = { id: uid("AU"), timestamp: Date.now(), actor, action, entity, reason };
  s.audit.unshift({ ...log, reason: reason || undefined });
  saveAuditToDb(log).catch(err => console.error("Async DB audit error:", err));
}

// In-Memory Global Simulation State Wrapper
const globalForSim = globalThis as unknown as {
  backendSimState?: BackendSimState;
  backendSimInterval?: NodeJS.Timeout;
  backendSimLoading?: Promise<void>;
};

// Async helper to guarantee state is loaded from SQLite database
export async function ensureBackendStateLoaded(): Promise<BackendSimState> {
  if (globalForSim.backendSimState) return globalForSim.backendSimState;

  if (globalForSim.backendSimLoading) {
    await globalForSim.backendSimLoading;
    return globalForSim.backendSimState!;
  }

  let resolveLoad: () => void;
  globalForSim.backendSimLoading = new Promise((resolve) => {
    resolveLoad = resolve;
  });

  try {
    const savedState = await loadSimSnapshot();
    if (savedState) {
      const dbAudits = await getAuditsFromDb();
      savedState.audit = dbAudits.map((a) => ({
        id: a.id,
        timestamp: a.timestamp,
        actor: a.actor,
        action: a.action,
        entity: a.entity,
        reason: a.reason || undefined,
      }));
      globalForSim.backendSimState = savedState;
    } else {
      globalForSim.backendSimState = {
        disasterType: null,
        disasterSeverity: "medium",
        affectedZones: [],
        isCustomActive: false,
        progressionStep: 0,
        lastStepTime: 0,

        scenario: "Emergency Operations Baseline",
        simClock: 0,
        playing: false,
        speed: 1,
        mode: "SIMULATION",
        allocationStrategy: "minimize_eta",

        env: baselineEnv(),
        zones: baselineZones(),
        hospitals: [...HOSPITALS],
        shelters: [...SHELTERS],
        resources: [...RESOURCES],
        infra: [...INFRA],
        incidents: [],
        events: [],
        missions: [],
        recommendations: [],
        alerts: [],
        audit: [],
        pipelineFlow: 0,
      };
      addAuditEntry(globalForSim.backendSimState, "System", "Operations Console Initialized", "SYSTEM");
    }
  } catch (err) {
    console.error("Error loading simulation state from SQLite database:", err);
  } finally {
    resolveLoad!();
  }

  return globalForSim.backendSimState!;
}

// Progression Step definition interface
interface ProgressionStep {
  title: string;
  body: string;
  source: EventSource;
  severity: Severity;
  action: (state: BackendSimState) => void;
}

// Progression templates
const floodProgression = (zones: ZoneId[]): ProgressionStep[] => [
  {
    title: "Heavy Rainfall Advisory Issued",
    body: `IMD issues Red Warning for Tamil Nadu. Torrential rain starting in ${zones.map(z => ZONES.find(x => x.id === z)?.name || z).join(", ")}.`,
    source: "weather",
    severity: "medium",
    action: (s) => {
      s.env.rainfall = 55;
      s.env.visibility = 6.0;
      zones.forEach(zid => {
        if (s.zones[zid]) s.zones[zid].floodDepth = 0.2;
      });
    }
  },
  {
    title: "River Level Rising Fast",
    body: "Water sensors tracking Kaveri river at 4.8m (approaching 5.0m danger levels).",
    source: "iot",
    severity: "high",
    action: (s) => {
      s.env.riverLevel = 4.9;
      zones.forEach(zid => {
        if (s.zones[zid]) s.zones[zid].floodDepth = 0.6;
      });
    }
  },
  {
    title: "Arterial Road Waterlogging",
    body: `Major traffic waterlogging in low-lying corridors of ${zones.map(z => ZONES.find(x => x.id === z)?.name || z).join(", ")}. Roads degraded.`,
    source: "field",
    severity: "high",
    action: (s) => {
      s.infra = s.infra.map(i => 
        i.kind === "road" && zones.includes(i.zone) ? { ...i, status: "degraded", note: "Flooded surface" } : i
      );
    }
  },
  {
    title: "Stranded Citizens - SOS Alert",
    body: `SOS App: 24 people stranded on rooftops near residential blocks of ${ZONES.find(z => z.id === (zones[0] || "Z7"))?.name || "Target Zone"}.`,
    source: "sos_app",
    severity: "critical",
    action: (s) => {
      const targetZone = zones[0] || "Z7";
      const affectedPop = s.disasterSeverity === "critical" ? 8200 : 4200;
      const incident: Incident = {
        id: "INC-SIM-001",
        type: "flood",
        zone: targetZone,
        title: `Stranded Residents - Low Lying Area ${ZONES.find(z => z.id === targetZone)?.name || targetZone}`,
        severity: "critical",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        reports: 14,
        affected: affectedPop,
        vulnerable: Math.round(affectedPop * 0.35),
        medicalUrgency: 16,
        infraImpact: 12,
        accessibility: 3,
        weatherRisk: 9,
        confidence: 9,
        priority: 78,
        prevPriority: 78,
        status: "active",
        eventIds: [],
        reasonLast: "Critical SOS reports and flood depth crossing evacuation threshold."
      };
      s.incidents.push(incident);
      s.alerts.push({
        id: uid("AL"),
        timestamp: Date.now(),
        severity: "critical",
        title: "Stranded Residents SOS cluster",
        body: `Immediate boat rescue requested in ${ZONES.find(z => z.id === targetZone)?.name || targetZone}.`,
        zone: targetZone,
        read: false
      });
    }
  },
  {
    title: "Electrical Grid Outage",
    body: `Zone Substation flooded. Safety trip triggered power shutdown in ${zones.map(z => ZONES.find(x => x.id === z)?.name || z).join(", ")}.`,
    source: "iot",
    severity: "critical",
    action: (s) => {
      zones.forEach(zid => {
        if (s.zones[zid]) s.zones[zid].power = 0.0;
      });
      s.infra = s.infra.map(i =>
        i.kind === "power" && zones.includes(i.zone) ? { ...i, status: "failed", note: "Substation submerged" } : i
      );
    }
  },
  {
    title: "Hospital H-03 Overloaded",
    body: "Admissions surge at Riverside District Hospital. Transfer requests incoming.",
    source: "hospital",
    severity: "high",
    action: (s) => {
      s.hospitals = s.hospitals.map(h =>
        h.id === "H-03" ? { ...h, occupied: Math.round(h.beds * 0.94), icuOccupied: h.icu - 1 } : h
      );
      s.alerts.push({
        id: uid("AL"),
        timestamp: Date.now(),
        severity: "high",
        title: "Hospital H-03 ICU capacity warning",
        body: "ICU occupancy crossed 94%. Diverting incoming medical services.",
        zone: "Z7",
        read: false
      });
    }
  },
  {
    title: "Shelter S-03 Reaches 90%",
    body: "Local evacuations filling Zone 7 Relief Camp rapidly. Supply emergency flagged.",
    source: "gov",
    severity: "high",
    action: (s) => {
      s.shelters = s.shelters.map(sh =>
        sh.id === "S-03" ? { ...sh, occupied: Math.round(sh.capacity * 0.95), food: 15, water: 22 } : sh
      );
    }
  },
  {
    title: "AI Response Recommendation Generated",
    body: "Priority engine generates rescue team assignment to secure trapped group.",
    source: "gov",
    severity: "medium",
    action: (s) => {
      const reco: AIRecommendation = {
        id: uid("AI"),
        incidentId: "INC-SIM-001",
        createdAt: Date.now(),
        confidence: 0.94,
        resourceIds: ["R-08", "R-12", "B-03", "A-04", "A-07"],
        reasoning: `Zone flood depth is ${s.zones[zones[0] || "Z7"].floodDepth.toFixed(1)}m. Road transit failed. Recommended combination of Rescue Teams R-08, R-12, Rescue Boat B-03, and two Ambulances.`,
        factors: [
          { label: "Water Depth", value: `${s.zones[zones[0] || "Z7"].floodDepth.toFixed(1)}m` },
          { label: "Active Reports", value: "14" },
          { label: "Hospital capacity Z7", value: "94%" },
        ],
        alternatives: [
          { label: "IAF Helicopter extraction", note: "High speed but high wind limits safety. Reserve for deep storm waves." }
        ],
        status: "pending",
        eta: 12 * 60
      };
      s.recommendations.push(reco);
      s.alerts.push({
        id: uid("AL"),
        timestamp: Date.now(),
        severity: "info",
        title: "AI recommended rescue route ready",
        body: "Approve dispatch proposal AI-" + reco.id + " inside EOC console.",
        read: false
      });
    }
  },
  {
    title: "Bridge B-14 Stress Alert",
    body: "IoT stress sensors on Kaveri River Bridge register high velocity flow impacts. At risk.",
    source: "iot",
    severity: "critical",
    action: (s) => {
      s.infra = s.infra.map(i =>
        i.id === "B-14" ? { ...i, status: "at_risk", note: "Extreme river velocity loading" } : i
      );
    }
  },
  {
    title: "Stabilization - NDRF Control Active",
    body: "NDRF field coordinators report boat evacuation routes fully stabilized. Wave surge easing.",
    source: "field",
    severity: "info",
    action: (s) => {
      s.env.rainfall = 15;
      s.incidents = s.incidents.map(i =>
        i.id === "INC-SIM-001" ? { ...i, status: "responding", priority: 54 } : i
      );
    }
  }
];

const cycloneProgression = (zones: ZoneId[]): ProgressionStep[] => [
  {
    title: "Cyclone Warning Issued",
    body: `IMD upgrades cyclone warning. Heavy winds approaching coastal zones ${zones.map(z => ZONES.find(x => x.id === z)?.name || z).join(", ")}.`,
    source: "weather",
    severity: "medium",
    action: (s) => {
      s.env.windSpeed = 65;
      s.env.visibility = 5.0;
    }
  },
  {
    title: "Storm Surge Flooding",
    body: `Coastal storm surge drives saltwater inundation in zones ${zones.map(z => ZONES.find(x => x.id === z)?.name || z).join(", ")}.`,
    source: "iot",
    severity: "high",
    action: (s) => {
      s.env.riverLevel = 3.5;
      zones.forEach(zid => {
        if (s.zones[zid]) s.zones[zid].floodDepth = 0.5;
      });
    }
  },
  {
    title: "Structural Degrade - Comms Plunge",
    body: "High wind speeds causing antennas and telephone masts misalignment. Comms dropping.",
    source: "iot",
    severity: "high",
    action: (s) => {
      zones.forEach(zid => {
        if (s.zones[zid]) s.zones[zid].comms = 0.5;
      });
    }
  },
  {
    title: "Arterial Blockage - Debris",
    body: `SOS App: NH-48 blocked by multiple fallen trees and light poles near zone ${ZONES.find(z => z.id === (zones[0] || "Z5"))?.name || "Target Zone"}.`,
    source: "sos_app",
    severity: "high",
    action: (s) => {
      const targetZone = zones[0] || "Z5";
      s.infra = s.infra.map(i =>
        i.id === "R-04" ? { ...i, status: "degraded", note: "Fallen trees" } : i
      );
      s.incidents.push({
        id: "INC-SIM-002",
        type: "structural",
        zone: targetZone,
        title: "Evacuation route blocked - NH-48 debris",
        severity: "high",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        reports: 8,
        affected: 3400,
        vulnerable: 920,
        medicalUrgency: 4,
        infraImpact: 13,
        accessibility: 2,
        weatherRisk: 8,
        confidence: 9,
        priority: 72,
        prevPriority: 72,
        status: "active",
        eventIds: [],
        reasonLast: "Critical evacuation highway blocked by structural debris."
      });
    }
  },
  {
    title: "Widespread Power Outage",
    body: `Snapped high-tension lines. Substation grids down in ${zones.map(z => ZONES.find(x => x.id === z)?.name || z).join(", ")}. Blackout.`,
    source: "iot",
    severity: "critical",
    action: (s) => {
      zones.forEach(zid => {
        if (s.zones[zid]) s.zones[zid].power = 0.0;
      });
    }
  },
  {
    title: "Mass Evacuation ordered",
    body: "EOC issues mandatory evacuation order for coastal belts. High occupancy shelter surges.",
    source: "gov",
    severity: "high",
    action: (s) => {
      s.shelters = s.shelters.map(sh =>
        sh.id === "S-05" || sh.id === "S-06" ? { ...sh, occupied: Math.round(sh.capacity * 0.90) } : sh
      );
    }
  },
  {
    title: "Tower CT-11 Collapse",
    body: "Comm Tower CT-11 structural failure. Total communications loss in coastal belt Cuddalore District.",
    source: "iot",
    severity: "critical",
    action: (s) => {
      s.infra = s.infra.map(i =>
        i.id === "CT-11" ? { ...i, status: "failed", note: "Tower blown down" } : i
      );
      if (s.zones["Z5"]) s.zones["Z5"].comms = 0.1;
    }
  },
  {
    title: "AI Clearing Recommendation",
    body: "AI decision generator recommends fire units and police mobilization to clear routes.",
    source: "gov",
    severity: "medium",
    action: (s) => {
      const reco: AIRecommendation = {
        id: uid("AI"),
        incidentId: "INC-SIM-002",
        createdAt: Date.now(),
        confidence: 0.89,
        resourceIds: ["F-03", "P-02", "SU-01"],
        reasoning: "Evacuation corridor blocked. Clearing crews required. Recommending Fire Unit F-03, Police P-02, and Supply truck SU-01.",
        factors: [
          { label: "Wind speed", value: `${s.env.windSpeed} km/h` },
          { label: "People delayed", value: "3,400" },
        ],
        alternatives: [
          { label: "Wait for storm passing", note: "Evacuees are exposed to storm surge. Delay high risk." }
        ],
        status: "pending",
        eta: 15 * 60
      };
      s.recommendations.push(reco);
    }
  },
  {
    title: "Hospital H-02 Generator Stress",
    body: "Coastal Medical Centre running on auxiliary power. Fuel delivery delayed due to NH-48 block.",
    source: "hospital",
    severity: "high",
    action: (s) => {
      s.hospitals = s.hospitals.map(h =>
        h.id === "H-02" ? { ...h, occupied: Math.round(h.beds * 0.88) } : h
      );
    }
  },
  {
    title: "Cyclone Eyewall Passing",
    body: "Peak winds recorded. Storm trajectory shifting inland. Maximum vigilance ordered.",
    source: "weather",
    severity: "critical",
    action: (s) => {
      s.env.windSpeed = 120;
    }
  }
];

const earthquakeProgression = (zones: ZoneId[]): ProgressionStep[] => [
  {
    title: "Seismic Event Detected",
    body: "Magnitude 6.4 seismic shock epicentered 12km off Tamil Nadu coast. Tremors felt statewide.",
    source: "weather",
    severity: "critical",
    action: (s) => {
      s.env.visibility = 7.0;
    }
  },
  {
    title: "Building Collapse - Salem District Old City",
    body: `Commercial/residential block collapse reported in Old City ${ZONES.find(z => z.id === (zones[0] || "Z6"))?.name || "Target Zone"}.`,
    source: "sos_app",
    severity: "critical",
    action: (s) => {
      const targetZone = zones[0] || "Z6";
      const affectedPop = s.disasterSeverity === "critical" ? 15000 : 7000;
      s.incidents.push({
        id: "INC-SIM-003",
        type: "structural",
        zone: targetZone,
        title: "Multi-story Structural Collapse - Old City",
        severity: "critical",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        reports: 28,
        affected: affectedPop,
        vulnerable: Math.round(affectedPop * 0.40),
        medicalUrgency: 19,
        infraImpact: 14,
        accessibility: 3,
        weatherRisk: 4,
        confidence: 9,
        priority: 88,
        prevPriority: 88,
        status: "active",
        eventIds: [],
        reasonLast: "Mass structural failure in dense urban zone. Severe casualties feared."
      });
      s.alerts.push({
        id: uid("AL"),
        timestamp: Date.now(),
        severity: "critical",
        title: "Major Structural Collapse",
        body: `Heavy rubble entrapment reported in zone ${ZONES.find(z => z.id === targetZone)?.name || targetZone}.`,
        zone: targetZone,
        read: false
      });
    }
  },
  {
    title: "Bridge Approach Failure",
    body: "Rupture fissures detected at bridge B-07. Bridge closed to heavy vehicles.",
    source: "iot",
    severity: "high",
    action: (s) => {
      s.infra = s.infra.map(i =>
        i.id === "B-07" ? { ...i, status: "failed", note: "Rubble/cracking at approach" } : i
      );
    }
  },
  {
    title: "Trauma Admissions Alert",
    body: "General Hospital reports massive influx of trauma cases. Capacity alert.",
    source: "hospital",
    severity: "critical",
    action: (s) => {
      s.hospitals = s.hospitals.map(h =>
        h.id === "H-01" ? { ...h, occupied: Math.round(h.beds * 0.96), icuOccupied: h.icu } : h
      );
      s.alerts.push({
        id: uid("AL"),
        timestamp: Date.now(),
        severity: "critical",
        title: "General Hospital trauma saturation",
        body: "Redirecting minor injuries to ESIC Hospital H-05.",
        zone: "Z1",
        read: false
      });
    }
  },
  {
    title: "Water Pipeline Rupture",
    body: "Water treatment plant WT-02 main pipeline cracked. Flooding in local treatment bays.",
    source: "iot",
    severity: "high",
    action: (s) => {
      s.infra = s.infra.map(i =>
        i.id === "WT-02" ? { ...i, status: "failed", note: "Main conduit rupture" } : i
      );
    }
  },
  {
    title: "Industrial Fire Outbreak",
    body: "Gas main rupture in industrial corridor Coimbatore District sparks secondary fire. Chemical warehouse threatened.",
    source: "drone",
    severity: "high",
    action: (s) => {
      s.incidents.push({
        id: "INC-SIM-004",
        type: "fire",
        zone: "Z3",
        title: "Secondary Industrial Fire - Z3",
        severity: "high",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        reports: 11,
        affected: 1200,
        vulnerable: 100,
        medicalUrgency: 12,
        infraImpact: 13,
        accessibility: 6,
        weatherRisk: 4,
        confidence: 8,
        priority: 71,
        prevPriority: 71,
        status: "active",
        eventIds: [],
        reasonLast: "Gas line breach fueled fire spreading near chemical drums."
      });
    }
  },
  {
    title: "Grid Substation Collapse",
    body: "Substation Tirunelveli District transformer frames collapsed. Regional blackout in Riverside sectors Tirunelveli District/Z2.",
    source: "iot",
    severity: "critical",
    action: (s) => {
      s.infra = s.infra.map(i =>
        i.id === "PW-03" ? { ...i, status: "failed", note: "Substation structural collapse" } : i
      );
      if (s.zones["Z7"]) s.zones["Z7"].power = 0.0;
      if (s.zones["Z2"]) s.zones["Z2"].power = 0.1;
    }
  },
  {
    title: "AI Rescue Dispatch Recommended",
    body: "Decision engine computes route and resources for heavy collapse rescue NDRF R-15.",
    source: "gov",
    severity: "medium",
    action: (s) => {
      const reco: AIRecommendation = {
        id: uid("AI"),
        incidentId: "INC-SIM-003",
        createdAt: Date.now(),
        confidence: 0.95,
        resourceIds: ["R-15", "R-12", "A-11", "A-07", "M-05"],
        reasoning: "Rubble extraction operations. Recommending NDRF R-15 (specialized heavy tools), Rescue Team R-12, Medical Team M-05, and two Ambulances.",
        factors: [
          { label: "Entrapment count", value: "Est. 30+" },
          { label: "Rubble weight", value: "Concrete/Slab" },
          { label: "Hospital H-01 load", value: "96%" },
        ],
        alternatives: [
          { label: "Civil volunteers", note: "High risk of secondary collapse. Only NDRF/trained forces recommended." }
        ],
        status: "pending",
        eta: 10 * 60
      };
      s.recommendations.push(reco);
    }
  },
  {
    title: "Telecom Mast Damaged",
    body: "Comm tower CT-04 structural legs cracked. Comms degraded to 20% in Riverside sector Tirunelveli District.",
    source: "iot",
    severity: "high",
    action: (s) => {
      s.infra = s.infra.map(i =>
        i.id === "CT-04" ? { ...i, status: "degraded", note: "Structural stress cracked legs" } : i
      );
      if (s.zones["Z7"]) s.zones["Z7"].comms = 0.2;
    }
  },
  {
    title: "Aftershock Warning Issued",
    body: "Mag 4.8 aftershock recorded. Minor structural shifts. Rescue teams operating with caution.",
    source: "weather",
    severity: "high",
    action: (s) => {
      s.alerts.push({
        id: uid("AL"),
        timestamp: Date.now(),
        severity: "high",
        title: "Aftershock advisory",
        body: "Clear unsafe structures. Secondary collapses possible.",
        read: false
      });
    }
  }
];

const fireProgression = (zones: ZoneId[]): ProgressionStep[] => [
  {
    title: "Smoke Sensor Alert",
    body: `Industrial zone Coimbatore District warehousing sector reports high heat signature anomalies.`,
    source: "iot",
    severity: "medium",
    action: (s) => {
      s.env.temperature = 34.0;
    }
  },
  {
    title: "Commercial Warehouse Fire",
    body: `Massive fire breaks out in Coimbatore District chemicals store. Winds pushing fire toward logistics park Coimbatore District.`,
    source: "drone",
    severity: "high",
    action: (s) => {
      const affectedPop = s.disasterSeverity === "critical" ? 3000 : 1200;
      s.incidents.push({
        id: "INC-SIM-005",
        type: "fire",
        zone: "Z3",
        title: "Chemical Warehouse Blaze - Industrial Corridor",
        severity: "critical",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        reports: 16,
        affected: affectedPop,
        vulnerable: 50,
        medicalUrgency: 14,
        infraImpact: 11,
        accessibility: 5,
        weatherRisk: 3,
        confidence: 9,
        priority: 79,
        prevPriority: 79,
        status: "active",
        eventIds: [],
        reasonLast: "High heat output and hazardous chemical combustion vectors."
      });
      s.alerts.push({
        id: uid("AL"),
        timestamp: Date.now(),
        severity: "high",
        title: "Warehouse Fire Outbreak",
        body: "Industrial Fire Unit F-03 dispatched.",
        zone: "Z3",
        read: false
      });
      if (s.zones["Z3"]) s.zones["Z3"].fire = 0.4;
    }
  },
  {
    title: "Road staging blocks",
    body: "Local traffic units cordon off main arterial roads in Coimbatore District to allow free flow for fire tenders.",
    source: "field",
    severity: "medium",
    action: (s) => {
      s.infra = s.infra.map(i =>
        i.kind === "road" && i.zone === "Z3" ? { ...i, status: "degraded", note: "Cordoned for emergency staging" } : i
      );
    }
  },
  {
    title: "SOS Trapped Personnel",
    body: "SOS App: 8 logistics staff trapped inside admin block first floor. Heavy black smoke.",
    source: "sos_app",
    severity: "critical",
    action: (s) => {
      s.alerts.push({
        id: uid("AL"),
        timestamp: Date.now(),
        severity: "critical",
        title: "Logistics office entrapment",
        body: "Immediate breathing apparatus rescue requested in Zone 3.",
        zone: "Z3",
        read: false
      });
    }
  },
  {
    title: "Substation Safety Trip",
    body: "Melting power line cables. Substation tripped safety switch. Sector blackout Coimbatore District.",
    source: "iot",
    severity: "high",
    action: (s) => {
      s.infra = s.infra.map(i =>
        i.id === "PW-06" ? { ...i, status: "failed", note: "Safety line trips" } : i
      );
      if (s.zones["Z3"]) s.zones["Z3"].power = 0.0;
    }
  },
  {
    title: "Toxic Plume Dispersion",
    body: "Chemical plume detected. Wind pushing toxic gas toward residential sector Chennai District. Visibility drops.",
    source: "satellite",
    severity: "high",
    action: (s) => {
      s.env.visibility = 2.0;
      s.alerts.push({
        id: uid("AL"),
        timestamp: Date.now(),
        severity: "high",
        title: "Chemical smoke dispersion",
        body: "Plume moving toward Chennai District Central District. Indoor shelters advised.",
        zone: "Z1",
        read: false
      });
    }
  },
  {
    title: "Relief Evacuation Alert",
    body: "City municipality opens stadium shelter S-06 for downwind evacuations. Transit active.",
    source: "gov",
    severity: "high",
    action: (s) => {
      s.shelters = s.shelters.map(sh =>
        sh.id === "S-06" ? { ...sh, occupied: Math.round(sh.capacity * 0.40) } : sh
      );
    }
  },
  {
    title: "AI Mutual Aid Fire Recommendation",
    body: "Decision engine proposes dispatching fire unit F-06 and NDRF team with specialized hazmat suits.",
    source: "gov",
    severity: "medium",
    action: (s) => {
      const reco: AIRecommendation = {
        id: uid("AI"),
        incidentId: "INC-SIM-005",
        createdAt: Date.now(),
        confidence: 0.91,
        resourceIds: ["F-06", "R-15", "A-14", "SU-02"],
        reasoning: "Chemical warehousing fire suppression. Recommending Fire Unit F-06, NDRF R-15 (hazmat division), Ambulance A-14, and Supply truck SU-02.",
        factors: [
          { label: "Plume direction", value: "Z1 Central" },
          { label: "Chemical class", value: "Class B Flammables" },
        ],
        alternatives: [
          { label: "Water drop helicopter", note: "Chemical reaction risk with water. Direct foam suppression required." }
        ],
        status: "pending",
        eta: 8 * 60
      };
      s.recommendations.push(reco);
    }
  },
  {
    title: "Industrial Clinic Saturation",
    body: "ESIC Hospital reports 18 cases of respiratory distress and smoke inhalation.",
    source: "hospital",
    severity: "high",
    action: (s) => {
      s.hospitals = s.hospitals.map(h =>
        h.id === "H-05" ? { ...h, occupied: Math.round(h.beds * 0.85) } : h
      );
    }
  },
  {
    title: "Hydrant Pressure Plunge",
    body: "Industrial water main loop WT-02 shows water supply strain. Main hydrant pressure drops. Foam trucks deployed.",
    source: "iot",
    severity: "high",
    action: (s) => {
      if (s.zones["Z3"]) s.zones["Z3"].fire = 0.1;
    }
  }
];

// Tick interval runner
export function startServerSimInterval() {
  if (globalForSim.backendSimInterval) return;

  // Trigger state load from SQLite immediately
  ensureBackendStateLoaded().catch(console.error);

  globalForSim.backendSimInterval = setInterval(async () => {
    const s = await ensureBackendStateLoaded();
    if (!s || !s.playing) return;

    const dt = 1000 * s.speed;
    s.simClock += dt;
    s.pipelineFlow += 1;

    // Environmental fluctuation
    if (s.disasterType === "flood") {
      s.env.rainfall = Math.max(20, s.env.rainfall + (Math.random() - 0.45) * 1.5);
      s.env.riverLevel = +(s.env.riverLevel + (Math.random() - 0.38) * 0.04).toFixed(2);
      s.affectedZones.forEach((zid) => {
        if (s.zones[zid]) {
          s.zones[zid].floodDepth = Math.min(3.0, s.zones[zid].floodDepth + (s.env.rainfall / 6000) + 0.003 * s.speed);
        }
      });
    } else if (s.disasterType === "cyclone") {
      s.env.windSpeed = Math.max(50, s.env.windSpeed + (Math.random() - 0.4) * 2.0);
      s.env.visibility = Math.max(1.0, +(s.env.visibility - 0.02 * s.speed).toFixed(1));
      s.affectedZones.forEach((zid) => {
        if (s.zones[zid]) {
          s.zones[zid].windDamage = Math.min(1.0, s.zones[zid].windDamage + 0.002 * s.speed);
          s.zones[zid].floodDepth = Math.min(2.0, s.zones[zid].floodDepth + 0.001 * s.speed);
        }
      });
    } else if (s.disasterType === "fire") {
      s.env.temperature = Math.min(45, +(s.env.temperature + (Math.random() - 0.4) * 0.2).toFixed(1));
      s.affectedZones.forEach((zid) => {
        if (s.zones[zid]) {
          s.zones[zid].fire = Math.min(1.0, s.zones[zid].fire + 0.004 * s.speed);
          s.zones[zid].power = Math.max(0.0, s.zones[zid].power - 0.002 * s.speed);
        }
      });
    }

    // 10-second mark logical progression step trigger
    if (s.isCustomActive && s.progressionStep < 10) {
      const timeSinceLastStep = s.simClock - s.lastStepTime;
      if (timeSinceLastStep >= 10000) {
        s.progressionStep += 1;
        s.lastStepTime = s.simClock;

        let step: ProgressionStep | undefined;
        if (s.disasterType === "flood") step = floodProgression(s.affectedZones)[s.progressionStep - 1];
        else if (s.disasterType === "cyclone") step = cycloneProgression(s.affectedZones)[s.progressionStep - 1];
        else if (s.disasterType === "earthquake") step = earthquakeProgression(s.affectedZones)[s.progressionStep - 1];
        else if (s.disasterType === "fire") step = fireProgression(s.affectedZones)[s.progressionStep - 1];

        if (step) {
          step.action(s);

          const ev: IntelEvent = {
            id: uid("EV"),
            source: step.source,
            timestamp: Date.now(),
            zone: s.affectedZones[0] || "Z1",
            severity: step.severity,
            text: step.body,
            confidence: 0.90 + Math.random() * 0.09,
            verified: true
          };
          s.events.unshift(ev);
          addAuditEntry(s, "Simulation Engine", `Triggered Step ${s.progressionStep}: ${step.title}`, s.disasterType?.toUpperCase() || "SIM");
        }
      }
    }

    s.incidents = s.incidents.map(inc => {
      const zs = s.zones[inc.zone];
      const p = computePriority(inc, zs, s.env);
      return { ...inc, prevPriority: inc.priority, priority: p };
    });

    s.missions = s.missions.map((m): Mission => {
      if (m.status === "completed" || m.status === "failed") return m;
      let progress = Math.min(1.0, m.progress + 0.008 * s.speed);
      let status: Mission["status"] = m.status;
      if (progress > 0.15 && status === "awaiting") status = "accepted";
      if (progress > 0.25 && status === "accepted") status = "en_route";
      if (progress > 0.55 && status === "en_route") status = "on_scene";
      if (progress > 0.7 && status === "on_scene") status = "rescue";
      if (progress > 0.9 && status === "rescue") status = "returning";
      if (progress >= 1.0) { status = "completed"; progress = 1.0; }

      if (status === "completed") {
        s.resources = s.resources.map(r =>
          m.resourceIds.includes(r.id) ? { ...r, status: "available" as ResourceStatus, missionId: undefined } : r
        );
        addAuditEntry(s, "System", `Mission ${m.id} completed`, m.id);
      }
      return { ...m, progress, status };
    });

    // Persist to SQLite
    saveSimSnapshot(s).catch(err => console.error("Async state save error:", err));
  }, 1000);
}

startServerSimInterval();

// ─────────────────────────────────────────────────────────────────────────────
// Server Functions Exposed via createServerFn
// ─────────────────────────────────────────────────────────────────────────────

export const getBackendState = createServerFn({ method: "GET" })
  .handler(async () => {
    return await ensureBackendStateLoaded();
  });

export const controlBackendSim = createServerFn({ method: "POST" })
  .validator((d: { action: "play" | "pause" | "reset" | "speed"; value?: number }) => d)
  .handler(async ({ data }) => {
    const s = await ensureBackendStateLoaded();

    if (data.action === "play") s.playing = true;
    else if (data.action === "pause") s.playing = false;
    else if (data.action === "speed" && data.value) s.speed = data.value;
    else if (data.action === "reset") {
      s.simClock = 0;
      s.playing = false;
      s.progressionStep = 0;
      s.lastStepTime = 0;
      s.isCustomActive = false;
      s.disasterType = null;
      s.affectedZones = [];
      s.env = baselineEnv();
      s.zones = baselineZones();
      s.hospitals = [...HOSPITALS];
      s.shelters = [...SHELTERS];
      s.resources = [...RESOURCES];
      s.infra = [...INFRA];
      s.incidents = [];
      s.events = [];
      s.missions = [];
      s.recommendations = [];
      s.alerts = [];
      s.audit = [];
      addAuditEntry(s, "System", "Simulation Reset Complete", "SYSTEM");
      await clearSimSnapshot();
    }

    if (data.action !== "reset") {
      await saveSimSnapshot(s);
    }
    return s;
  });

export const startBackendScenario = createServerFn({ method: "POST" })
  .validator((d: { type: "flood" | "cyclone" | "earthquake" | "fire"; severity: Severity; zones: ZoneId[] }) => d)
  .handler(async ({ data }) => {
    const s = await ensureBackendStateLoaded();

    s.simClock = 0;
    s.playing = true;
    s.progressionStep = 0;
    s.lastStepTime = 0;
    s.isCustomActive = true;
    s.disasterType = data.type;
    s.disasterSeverity = data.severity;
    s.affectedZones = data.zones;

    s.env = baselineEnv();
    s.zones = baselineZones();
    s.hospitals = [...HOSPITALS];
    s.shelters = [...SHELTERS];
    s.resources = [...RESOURCES];
    s.infra = [...INFRA];
    s.incidents = [];
    s.events = [];
    s.missions = [];
    s.recommendations = [];
    s.alerts = [];
    s.audit = [];

    s.scenario = `${data.severity.toUpperCase()} Severity ${data.type.toUpperCase()} - Tamil Nadu`;

    addAuditEntry(s, "Operator", `Launched Custom Simulation: ${s.scenario}`, "SIMULATOR");

    s.progressionStep = 1;
    s.lastStepTime = 0;

    let step: ProgressionStep | undefined;
    if (data.type === "flood") step = floodProgression(data.zones)[0];
    else if (data.type === "cyclone") step = cycloneProgression(data.zones)[0];
    else if (data.type === "earthquake") step = earthquakeProgression(data.zones)[0];
    else if (data.type === "fire") step = fireProgression(data.zones)[0];

    if (step) {
      step.action(s);
      s.events.unshift({
        id: uid("EV"),
        source: step.source,
        timestamp: Date.now(),
        zone: data.zones[0] || "Z1",
        severity: step.severity,
        text: step.body,
        confidence: 0.98,
        verified: true
      });
      addAuditEntry(s, "Simulation Engine", `Triggered Step 1: ${step.title}`, data.type.toUpperCase());
    }

    await saveSimSnapshot(s);
    return s;
  });

export const approveBackendReco = createServerFn({ method: "POST" })
  .validator((d: { id: string; resourceIds?: string[]; operator: string }) => d)
  .handler(async ({ data }) => {
    const s = await ensureBackendStateLoaded();

    const reco = s.recommendations.find(r => r.id === data.id);
    if (!reco) return s;

    // Use customizable resource IDs if provided, otherwise fall back to original recommendation
    const finalResourceIds = data.resourceIds || reco.resourceIds;
    if (finalResourceIds.length === 0) return s; // Do not approve empty dispatches

    const inc = s.incidents.find(i => i.id === reco.incidentId);
    const zoneName = ZONES.find(z => z.id === inc?.zone)?.name || "Target Zone";
    const zoneId = inc?.zone || "Z1";

    const msn: Mission = {
      id: uid("MSN"),
      incidentId: reco.incidentId,
      title: `${zoneName} Rescue — ${finalResourceIds.length} units`,
      resourceIds: finalResourceIds,
      leader: "Insp. Rahul Nair",
      createdAt: Date.now(),
      eta: reco.eta,
      progress: 0.02,
      status: "awaiting",
      route: [[500, 500], ZONES.find(z => z.id === zoneId)?.center || [500, 500]],
      fieldLog: []
    };

    s.recommendations = s.recommendations.map(r => r.id === data.id ? { ...r, status: "approved", resourceIds: finalResourceIds } : r);
    s.missions.unshift(msn);
    s.resources = s.resources.map(r =>
      finalResourceIds.includes(r.id) ? { ...r, status: "assigned" as ResourceStatus, missionId: msn.id } : r
    );

    addAuditEntry(s, data.operator, `Approved AI recommendation ${reco.id} with custom assets: ${finalResourceIds.join(", ")}`, reco.incidentId, `Confidence ${(reco.confidence * 100).toFixed(0)}%`);
    addAuditEntry(s, "System", `Mission ${msn.id} created`, msn.id, `Resources: ${finalResourceIds.join(", ")}`);

    s.alerts.unshift({
      id: uid("AL"),
      timestamp: Date.now(),
      severity: "info",
      title: `Mission ${msn.id} dispatched`,
      body: `${reco.resourceIds.length} units en route to ${zoneName}.`,
      zone: zoneId,
      read: false
    });

    await saveSimSnapshot(s);
    return s;
  });

export const modifyBackendReco = createServerFn({ method: "POST" })
  .validator((d: { id: string }) => d)
  .handler(async ({ data }) => {
    const s = await ensureBackendStateLoaded();
    s.recommendations = s.recommendations.map(r => r.id === data.id ? { ...r, status: "modified" } : r);
    addAuditEntry(s, "Operator", `Modified recommendation ${data.id}`, data.id);
    await saveSimSnapshot(s);
    return s;
  });

export const rejectBackendReco = createServerFn({ method: "POST" })
  .validator((d: { id: string }) => d)
  .handler(async ({ data }) => {
    const s = await ensureBackendStateLoaded();
    s.recommendations = s.recommendations.map(r => r.id === data.id ? { ...r, status: "rejected" } : r);
    addAuditEntry(s, "Operator", `Rejected recommendation ${data.id}`, data.id, "Operator override");
    await saveSimSnapshot(s);
    return s;
  });

export const dispatchBackendSMS = createServerFn({ method: "POST" })
  .validator((d: { recoId: string; message: string; recipients: string[] }) => d)
  .handler(async ({ data }) => {
    const s = await ensureBackendStateLoaded();

    // Fetch all allocator contacts from the database
    const dbContacts = await getContactsByRole("allocator");

    // Merge DB contacts with any UI-specified custom recipients
    const dbPhones = dbContacts.map(c => c.phone);
    const allPhones = [...new Set([...dbPhones, ...data.recipients])];

    const sentTo: string[] = [];
    const failedTo: string[] = [];

    // Use Twilio to send real SMS if credentials are configured
    const accountSid = process.env["TWILIO_ACCOUNT_SID"];
    const authToken = process.env["TWILIO_AUTH_TOKEN"];
    const fromNumber = process.env["TWILIO_PHONE_NUMBER"];

    if (accountSid && authToken && fromNumber &&
        accountSid !== "your_account_sid_here" &&
        authToken !== "your_auth_token_here") {
      try {
        const twilio = (await import("twilio")).default;
        const client = twilio(accountSid, authToken);
        for (const phone of allPhones) {
          try {
            await client.messages.create({
              body: data.message,
              from: fromNumber,
              to: phone,
            });
            sentTo.push(phone);
          } catch (smsErr: any) {
            console.error(`SMS failed for ${phone}:`, smsErr.message);
            failedTo.push(phone);
          }
        }
      } catch (err) {
        console.error("Twilio init failed:", err);
      }
    } else {
      // Twilio not configured — log as simulated send
      sentTo.push(...allPhones);
      console.log(`[SMS-SIM] Would have sent to ${allPhones.join(", ")}: "${data.message}"`);
    }

    const contactNames = dbContacts.map(c => `${c.name} (${c.phone})`).join(", ");
    addAuditEntry(
      s,
      "Operator",
      `SMS Dispatched to ${sentTo.length} allocator(s): "${data.message}"${failedTo.length > 0 ? ` [FAILED: ${failedTo.join(", ")}]` : ""}`,
      "COMMUNICATIONS"
    );

    s.alerts.unshift({
      id: uid("AL"),
      timestamp: Date.now(),
      severity: failedTo.length > 0 ? "high" : "info",
      title: failedTo.length > 0 ? `SMS Partial Failure` : "SMS Dispatched",
      body: `Sent to: ${contactNames || allPhones.join(", ")}${failedTo.length > 0 ? ` | Failed: ${failedTo.join(", ")}` : ""}`,
      read: false
    });

    await saveSimSnapshot(s);
    return { state: s, sentTo, failedTo };
  });

export const submitBackendFieldUpdate = createServerFn({ method: "POST" })
  .validator((d: { missionId: string; kind: FieldUpdate["kind"]; text: string }) => d)
  .handler(async ({ data }) => {
    const s = await ensureBackendStateLoaded();

    const mission = s.missions.find(m => m.id === data.missionId);
    const fu: FieldUpdate = { id: uid("FU"), missionId: data.missionId, timestamp: Date.now(), kind: data.kind, text: data.text };

    s.missions = s.missions.map(m => m.id === data.missionId ? { ...m, fieldLog: [fu, ...m.fieldLog] } : m);
    addAuditEntry(s, mission?.leader || "Field", `Field update: ${data.kind}`, data.missionId, data.text);

    if (data.kind === "blockage") {
      s.infra = s.infra.map(i => i.id === "B-14" ? { ...i, status: "at_risk", note: "Field-reported structural risk" } : i);
      s.alerts.unshift({
        id: uid("AL"),
        timestamp: Date.now(),
        severity: "high",
        title: "Bridge B-14 flagged at-risk",
        body: "Field report from mission indicates access blockage. Rerouting recommended.",
        zone: "Z2",
        read: false
      });

      const inc = s.incidents.find(i => i.id === mission?.incidentId);
      if (inc) {
        s.recommendations.unshift({
          id: uid("AI"),
          incidentId: inc.id,
          createdAt: Date.now(),
          confidence: 0.88,
          resourceIds: ["HC-01", "R-15", "B-05"],
          reasoning: "Bridge B-14 flagged at-risk by field team. Rerouting adds 11 minutes via B-07. Recommending helicopter HC-01 for time-critical extractions, plus NDRF R-15 and Boat B-05 as ground/river support.",
          factors: [
            { label: "Bridge B-14", value: "AT-RISK (field-verified)" },
            { label: "New ETA via B-07", value: "+11 min" },
            { label: "Awaiting rescue", value: "22 (drone-observed)" },
          ],
          alternatives: [
            { label: "Redirect through R-04 Ring Rd", note: "Adds 18 min; road under water at km 12." }
          ],
          status: "pending",
          eta: 9 * 60
        });
      }
    }
    await saveSimSnapshot(s);
    return s;
  });

export const setBackendInfraStatus = createServerFn({ method: "POST" })
  .validator((d: { id: string; status: InfraStatus; note?: string }) => d)
  .handler(async ({ data }) => {
    const s = await ensureBackendStateLoaded();
    s.infra = s.infra.map(i => i.id === data.id ? { ...i, status: data.status, note: data.note } : i);
    addAuditEntry(s, "Operator", `Infrastructure ${data.id} → ${data.status}`, data.id, data.note);
    await saveSimSnapshot(s);
    return s;
  });

export const markBackendAlertsRead = createServerFn({ method: "POST" })
  .handler(async () => {
    const s = await ensureBackendStateLoaded();
    s.alerts = s.alerts.map(a => ({ ...a, read: true }));
    await saveSimSnapshot(s);
    return s;
  });

export const verifyBackendEvent = createServerFn({ method: "POST" })
  .validator((d: { id: string; action: "sensor" | "drone" | "manual_verify" | "manual_reject" }) => d)
  .handler(async ({ data }) => {
    const s = await ensureBackendStateLoaded();
    const ev = s.events.find(e => e.id === data.id);
    if (ev) {
      if (data.action === "manual_verify") {
        ev.verified = true;
        ev.confidence = 1.0;
        addAuditEntry(s, "Operator", `Manually verified Intel Event ${ev.id}`, ev.id);
      } else if (data.action === "manual_reject") {
        s.events = s.events.filter(e => e.id !== data.id);
        addAuditEntry(s, "Operator", `Rejected and deleted Intel Event ${data.id}`, data.id);
      } else if (data.action === "sensor") {
        ev.verified = true;
        ev.confidence = Math.min(1.0, ev.confidence + 0.15);
        addAuditEntry(s, "System", `Cross-validated Event ${ev.id} with nearby IoT telemetry (+15% confidence)`, ev.id);
      } else if (data.action === "drone") {
        ev.verified = true;
        ev.confidence = Math.min(1.0, ev.confidence + 0.20);
        addAuditEntry(s, "System", `Drone sweep verified Event ${ev.id} (+20% confidence)`, ev.id);
      }
    }
    await saveSimSnapshot(s);
    return s;
  });

export const setBackendStrategy = createServerFn({ method: "POST" })
  .validator((d: { strategy: "minimize_eta" | "maximize_crew" | "conserve_reserves" }) => d)
  .handler(async ({ data }) => {
    const s = await ensureBackendStateLoaded();
    s.allocationStrategy = data.strategy;
    addAuditEntry(s, "Operator", `Changed allocation strategy to: ${data.strategy.replace("_", " ").toUpperCase()}`, "OPTIMIZER");
    await saveSimSnapshot(s);
    return s;
  });

export const runBackendOptimization = createServerFn({ method: "POST" })
  .handler(async () => {
    const s = await ensureBackendStateLoaded();

    // 1. Clear any pending AI recommendations
    s.recommendations = s.recommendations.filter(r => r.status !== "pending");

    // 2. Identify active incidents that need recommendations (no active or approved recommendation)
    const activeIncidents = s.incidents.filter(inc => 
      (inc.status === "active" || inc.status === "responding") && 
      !s.recommendations.some(r => r.incidentId === inc.id && r.status === "approved")
    );

    // Sort incidents by priority (highest priority solved first)
    activeIncidents.sort((a, b) => b.priority - a.priority);

    // 3. Keep track of available resources
    let availableResources = s.resources.filter(res => res.status === "available");

    let recommendationsAdded = 0;

    // 4. Run greedy matching solver
    activeIncidents.forEach((inc) => {
      if (availableResources.length === 0) return;

      const scoredResources = availableResources.map((res) => {
        const zoneObj = ZONES.find(z => z.id === inc.zone);
        const zCenter = zoneObj ? zoneObj.center : [500, 300];
        const dx = res.x - zCenter[0];
        const dy = res.y - zCenter[1];
        const dist = Math.sqrt(dx*dx + dy*dy);
        
        // Proximity factor
        const sameZone = res.zone === inc.zone;
        const proximityScore = sameZone ? 92 : Math.max(15, 92 - dist / 5);

        // Capability fit multiplier
        let capFactor = 0.5;
        if (inc.type === "flood") {
          if (res.kind === "boat") capFactor = 1.0;
          else if (res.kind === "helicopter" || res.kind === "rescue") capFactor = 0.8;
          else capFactor = 0.2;
        } else if (inc.type === "fire") {
          if (res.kind === "fire") capFactor = 1.0;
          else if (res.kind === "police" || res.kind === "ambulance") capFactor = 0.5;
          else capFactor = 0.1;
        } else if (inc.type === "medical") {
          if (res.kind === "ambulance" || res.kind === "medical") capFactor = 1.0;
          else capFactor = 0.2;
        } else if (inc.type === "structural" || inc.type === "evacuation" || inc.type === "rescue") {
          if (res.kind === "rescue") capFactor = 1.0;
          else if (res.kind === "police" || res.kind === "supplies" || res.kind === "boat") capFactor = 0.7;
          else capFactor = 0.3;
        } else if (inc.type === "power") {
          if (res.kind === "supplies" || res.kind === "rescue") capFactor = 0.8;
          else capFactor = 0.2;
        }

        let score = Math.round(proximityScore * (0.3 + 0.7 * capFactor));

        // Strategy policy tuning
        if (s.allocationStrategy === "minimize_eta") {
          if (!sameZone) score = Math.max(10, score - 15);
        } else if (s.allocationStrategy === "maximize_crew") {
          const crewCount = res.crew || 0;
          score = Math.min(100, Math.round(score * 0.5 + crewCount * 4.5));
        } else if (s.allocationStrategy === "conserve_reserves") {
          const isHighTier = res.kind === "helicopter" || res.kind === "boat" || res.label.includes("NDRF");
          const isCritical = inc.severity === "critical" || inc.severity === "high";
          if (isHighTier && !isCritical) {
            score = Math.max(5, score - 45);
          }
        }

        return { resource: res, score, dist };
      });

      // Filter for valid matches (score >= 35) and sort by score descending
      const validMatches = scoredResources
        .filter(m => m.score >= 35)
        .sort((a, b) => b.score - a.score);

      if (validMatches.length > 0) {
        // Recommend the best matched resource (and optionally a secondary one if needed)
        const bestMatch = validMatches[0];
        const recommendedIds = [bestMatch.resource.id];
        
        // If there's another high-quality match of a different kind, we can pair them (e.g., Rescue + Ambulance)
        if (validMatches.length > 1 && validMatches[1].score >= 50 && validMatches[1].resource.kind !== bestMatch.resource.kind) {
          recommendedIds.push(validMatches[1].resource.id);
        }

        // Remove these resources from available list so they aren't double-committed
        availableResources = availableResources.filter(r => !recommendedIds.includes(r.id));

        const etaMins = Math.round(bestMatch.dist * 0.05); // 0.05 mins per coordinate unit
        const confidenceVal = bestMatch.score / 100;

        // Dynamic explainable reasoning narration
        const labels = recommendedIds.map(rid => s.resources.find(r => r.id === rid)?.label).join(" and ");
        const strategyLabel = s.allocationStrategy.replace("_", " ").toUpperCase();
        
        const reasoning = `Recommended deployment of ${labels} under ${strategyLabel} policy. Proximity matrix estimates arrival in ${etaMins}m (distance index: ${Math.round(bestMatch.dist)} units). Resource capability profile matches active incident requirements (${inc.type}) at ${bestMatch.score}% optimization score.`;

        s.recommendations.push({
          id: uid("AI"),
          incidentId: inc.id,
          createdAt: Date.now(),
          confidence: confidenceVal,
          resourceIds: recommendedIds,
          reasoning,
          factors: [
            { label: "Strategy Profile", value: strategyLabel },
            { label: "Resource Match", value: `${bestMatch.score}% score` },
            { label: "Est. Transit ETA", value: `${etaMins} mins` }
          ],
          alternatives: [
            { label: "Manual Override", note: "Override dispatch via individual entity control matrix." }
          ],
          status: "pending",
          eta: etaMins * 60 * 1000
        });

        recommendationsAdded++;
      }
    });

    addAuditEntry(
      s, 
      "AI Optimization Engine", 
      `Run Resource Allocation Solver. Generated ${recommendationsAdded} dispatch matches under ${s.allocationStrategy.replace("_", " ").toUpperCase()} strategy.`, 
      "OPTIMIZER"
    );

    await saveSimSnapshot(s);
    return s;
  });

// ─────────────────────────────────────────────────────────────────────────────
// Saved Scenario Templates Functions
// ─────────────────────────────────────────────────────────────────────────────

export const saveCustomScenarioTemplate = createServerFn({ method: "POST" })
  .validator((d: { name: string; type: "flood" | "cyclone" | "earthquake" | "fire"; severity: Severity; zones: ZoneId[] }) => d)
  .handler(async ({ data }) => {
    const id = uid("SCN");
    await saveScenarioToDb(id, data.name, data.type, data.severity, data.zones);
    return await getScenariosFromDb();
  });

export const getSavedScenarioTemplates = createServerFn({ method: "GET" })
  .handler(async () => {
    return await getScenariosFromDb();
  });

export const deleteScenarioTemplate = createServerFn({ method: "POST" })
  .validator((d: { id: string }) => d)
  .handler(async ({ data }) => {
    await deleteScenarioFromDb(data.id);
    return await getScenariosFromDb();
  });
