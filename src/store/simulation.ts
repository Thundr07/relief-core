import { create } from "zustand";
import { ZONES, type ZoneId } from "@/data/zones";
import { HOSPITALS, SHELTERS, RESOURCES, INFRA, type Resource, type Hospital, type Shelter, type Infra, type InfraStatus, type ResourceStatus } from "@/data/entities";
import {
  getBackendState,
  controlBackendSim,
  startBackendScenario,
  approveBackendReco,
  modifyBackendReco,
  rejectBackendReco,
  dispatchBackendSMS,
  submitBackendFieldUpdate,
  setBackendInfraStatus,
  markBackendAlertsRead,
  verifyBackendEvent,
  setBackendStrategy,
  runBackendOptimization,
} from "@/lib/server-simulation";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────
export type { Resource };

export type EventSource =
  | "call" | "sms" | "whatsapp" | "sos_app" | "hospital"
  | "weather" | "iot" | "drone" | "satellite" | "gov"
  | "social" | "field";

export type Severity = "critical" | "high" | "medium" | "low" | "info";

export interface IntelEvent {
  id: string;
  source: EventSource;
  timestamp: number;
  zone: ZoneId;
  severity: Severity;
  text: string;
  confidence: number; // 0..1
  incidentId?: string;
  verified: boolean;
}

export type IncidentType = "flood" | "structural" | "medical" | "fire" | "power" | "rescue" | "evacuation";
export type IncidentStatus = "active" | "monitoring" | "responding" | "resolved";

export interface Incident {
  id: string;
  type: IncidentType;
  zone: ZoneId;
  title: string;
  severity: Severity;
  createdAt: number;
  updatedAt: number;
  reports: number;
  affected: number;
  vulnerable: number;
  medicalUrgency: number; // 0..20
  infraImpact: number;    // 0..15
  accessibility: number;  // 0..10 (higher = easier)
  weatherRisk: number;    // 0..10
  confidence: number;     // 0..10
  priority: number;       // computed 0..100
  prevPriority: number;
  status: IncidentStatus;
  eventIds: string[];
  reasonLast: string;
}

export interface Mission {
  id: string;
  incidentId: string;
  title: string;
  resourceIds: string[];
  leader: string;
  createdAt: number;
  eta: number;
  progress: number; // 0..1
  status: "awaiting" | "accepted" | "en_route" | "on_scene" | "rescue" | "evacuation" | "returning" | "completed" | "failed";
  route: [number, number][];
  fieldLog: FieldUpdate[];
}

export interface FieldUpdate {
  id: string; missionId: string; timestamp: number;
  kind: "rescue" | "blockage" | "damage" | "request" | "casualty" | "completion";
  text: string;
}

export interface AIRecommendation {
  id: string;
  incidentId: string;
  createdAt: number;
  confidence: number;
  resourceIds: string[];
  reasoning: string;
  factors: { label: string; value: string }[];
  alternatives: { label: string; note: string }[];
  status: "pending" | "approved" | "modified" | "rejected";
  eta: number;
}

export interface Alert {
  id: string; timestamp: number; severity: Severity;
  title: string; body: string; zone?: ZoneId; read: boolean;
}

export interface AuditEntry {
  id: string; timestamp: number; actor: string;
  action: string; entity: string; reason?: string;
}

export interface DisasterEnv {
  rainfall: number;    // mm/hr
  riverLevel: number;  // m
  windSpeed: number;   // km/h
  temperature: number; // °C
  visibility: number;  // km
}

export interface ZoneState {
  id: ZoneId;
  floodDepth: number;  // 0..3 m
  windDamage: number;  // 0..1
  fire: number;        // 0..1
  power: number;       // 1..0 (1 = full power)
  comms: number;       // 1..0
}

// ─────────────────────────────────────────────────────────────────────────────
// Store
// ─────────────────────────────────────────────────────────────────────────────
interface SimState {
  disasterType: "flood" | "cyclone" | "earthquake" | "fire" | null;
  disasterSeverity: Severity;
  affectedZones: ZoneId[];
  isCustomActive: boolean;
  progressionStep: number;

  scenario: string;
  simClock: number;    // ms since scenario start
  speed: number;
  playing: boolean;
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
  pipelineFlow: number; // increments each tick — for animated pipeline

  // actions
  syncWithBackendState: (state: any) => void;
  tick: () => Promise<void>;
  setSpeed: (s: number) => Promise<void>;
  play: () => Promise<void>;
  pause: () => Promise<void>;
  reset: () => Promise<void>;
  approveReco: (id: string, resourceIds?: string[], operator?: string) => Promise<void>;
  modifyReco: (id: string) => Promise<void>;
  rejectReco: (id: string) => Promise<void>;
  dispatchSMS: (recoId: string, message: string, recipients: string[]) => Promise<void>;
  submitFieldUpdate: (missionId: string, kind: FieldUpdate["kind"], text: string) => Promise<void>;
  markAlertsRead: () => Promise<void>;
  setInfraStatus: (id: string, status: InfraStatus, note?: string) => Promise<void>;
  startCustomScenario: (type: "flood" | "cyclone" | "earthquake" | "fire", severity: Severity, zones: ZoneId[]) => Promise<void>;
  verifyEvent: (id: string, action: "sensor" | "drone" | "manual_verify" | "manual_reject") => Promise<void>;
  setStrategy: (strategy: "minimize_eta" | "maximize_crew" | "conserve_reserves") => Promise<void>;
  runOptimization: () => Promise<void>;
}

const initialZones = (): Record<ZoneId, ZoneState> =>
  Object.fromEntries(ZONES.map((z) => [z.id, {
    id: z.id, floodDepth: 0, windDamage: 0, fire: 0, power: 1, comms: 1,
  }])) as Record<ZoneId, ZoneState>;

const initialEnv = (): DisasterEnv => ({
  rainfall: 0, riverLevel: 1.8, windSpeed: 10, temperature: 28, visibility: 10.0
});

export const useSim = create<SimState>((set, get) => ({
  disasterType: null,
  disasterSeverity: "medium",
  affectedZones: [],
  isCustomActive: false,
  progressionStep: 0,

  scenario: "Emergency Operations Baseline",
  simClock: 0,
  speed: 1,
  playing: false,
  mode: "SIMULATION",
  allocationStrategy: "minimize_eta",

  env: initialEnv(),
  zones: initialZones(),
  hospitals: HOSPITALS,
  shelters: SHELTERS,
  resources: RESOURCES,
  infra: INFRA,
  incidents: [],
  events: [],
  missions: [],
  recommendations: [],
  alerts: [],
  audit: [],
  pipelineFlow: 0,

  syncWithBackendState: (backendState) => {
    if (backendState) set({ ...backendState });
  },

  tick: async () => {
    const res = await getBackendState();
    if (res) get().syncWithBackendState(res);
  },

  setSpeed: async (speed) => {
    const res = await controlBackendSim({ data: { action: "speed", value: speed } });
    if (res) get().syncWithBackendState(res);
  },

  play: async () => {
    const res = await controlBackendSim({ data: { action: "play" } });
    if (res) get().syncWithBackendState(res);
  },

  pause: async () => {
    const res = await controlBackendSim({ data: { action: "pause" } });
    if (res) get().syncWithBackendState(res);
  },

  reset: async () => {
    const res = await controlBackendSim({ data: { action: "reset" } });
    if (res) get().syncWithBackendState(res);
  },

  approveReco: async (id, resourceIds, operator = "Cmdr. Arjun Menon") => {
    const res = await approveBackendReco({ data: { id, resourceIds, operator } });
    if (res) get().syncWithBackendState(res);
  },

  modifyReco: async (id) => {
    const res = await modifyBackendReco({ data: { id } });
    if (res) get().syncWithBackendState(res);
  },

  rejectReco: async (id) => {
    const res = await rejectBackendReco({ data: { id } });
    if (res) get().syncWithBackendState(res);
  },

  dispatchSMS: async (recoId, message, recipients) => {
    const res = await dispatchBackendSMS({ data: { recoId, message, recipients } });
    if (res?.state) get().syncWithBackendState(res.state);
  },

  submitFieldUpdate: async (missionId, kind, text) => {
    const res = await submitBackendFieldUpdate({ data: { missionId, kind, text } });
    if (res) get().syncWithBackendState(res);
  },

  markAlertsRead: async () => {
    const res = await markBackendAlertsRead();
    if (res) get().syncWithBackendState(res);
  },

  setInfraStatus: async (id, status, note) => {
    const res = await setBackendInfraStatus({ data: { id, status, note } });
    if (res) get().syncWithBackendState(res);
  },

  startCustomScenario: async (type, severity, zones) => {
    const res = await startBackendScenario({ data: { type, severity, zones } });
    if (res) get().syncWithBackendState(res);
  },

  verifyEvent: async (id, action) => {
    const res = await verifyBackendEvent({ data: { id, action } });
    if (res) get().syncWithBackendState(res);
  },

  setStrategy: async (strategy) => {
    const res = await setBackendStrategy({ data: { strategy } });
    if (res) get().syncWithBackendState(res);
  },

  runOptimization: async () => {
    const res = await runBackendOptimization();
    if (res) get().syncWithBackendState(res);
  },
}));

// ─────────────────────────────────────────────────────────────────────────────
// Selectors / helpers
// ─────────────────────────────────────────────────────────────────────────────
export const formatSimTime = (ms: number) => {
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};
