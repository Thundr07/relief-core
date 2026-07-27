import type { ZoneId } from "./zones";

export interface Hospital {
  id: string; name: string; zone: ZoneId; x: number; y: number;
  beds: number; occupied: number; icu: number; icuOccupied: number;
  doctors: number; ambulances: number;
}

export const HOSPITALS: Hospital[] = [
  { id: "H-01", name: "Chennai General Hospital (RGGGH)", zone: "Z1", x: 470, y: 260, beds: 620, occupied: 402, icu: 48, icuOccupied: 31, doctors: 84, ambulances: 12 },
  { id: "H-02", name: "Cuddalore Government HQ Hospital", zone: "Z5", x: 850, y: 200, beds: 340, occupied: 210, icu: 26, icuOccupied: 14, doctors: 52, ambulances: 8 },
  { id: "H-03", name: "Trichy Mahatma Gandhi Memorial GH", zone: "Z7", x: 240, y: 330, beds: 280, occupied: 254, icu: 22, icuOccupied: 20, doctors: 34, ambulances: 6 },
  { id: "H-04", name: "Madurai Government Rajaji Hospital", zone: "Z6", x: 340, y: 400, beds: 210, occupied: 148, icu: 14, icuOccupied: 8, doctors: 26, ambulances: 4 },
  { id: "H-05", name: "Coimbatore ESIC Hospital", zone: "Z3", x: 680, y: 380, beds: 180, occupied: 96, icu: 10, icuOccupied: 4, doctors: 18, ambulances: 3 },
  { id: "H-06", name: "Salem Govt Mohan Kumaramangalam MC", zone: "Z4", x: 520, y: 160, beds: 420, occupied: 264, icu: 36, icuOccupied: 18, doctors: 58, ambulances: 7 },
];

export interface Shelter {
  id: string; name: string; zone: ZoneId; x: number; y: number;
  capacity: number; occupied: number; food: number; water: number; medical: boolean;
}

export const SHELTERS: Shelter[] = [
  { id: "S-01", name: "Nehru Stadium Shelter, Chennai", zone: "Z1", x: 500, y: 300, capacity: 400, occupied: 120, food: 85, water: 90, medical: true },
  { id: "S-02", name: "Trichy Delta Relief Camp", zone: "Z2", x: 360, y: 260, capacity: 300, occupied: 210, food: 60, water: 70, medical: true },
  { id: "S-03", name: "Tirunelveli High School Shelter", zone: "Z7", x: 200, y: 300, capacity: 500, occupied: 470, food: 40, water: 55, medical: false },
  { id: "S-04", name: "Madurai Mandapam Relief Centre", zone: "Z6", x: 320, y: 420, capacity: 250, occupied: 90, food: 78, water: 82, medical: true },
  { id: "S-05", name: "Cuddalore Coastal Shelter", zone: "Z5", x: 860, y: 240, capacity: 350, occupied: 140, food: 88, water: 92, medical: false },
  { id: "S-06", name: "Salem Municipal Hall Shelter", zone: "Z4", x: 540, y: 130, capacity: 800, occupied: 210, food: 90, water: 94, medical: true },
  { id: "S-07", name: "Kanyakumari Transit Shelter", zone: "Z8", x: 720, y: 480, capacity: 400, occupied: 60, food: 92, water: 95, medical: false },
];

export type ResourceKind = "rescue" | "ambulance" | "boat" | "helicopter" | "medical" | "fire" | "police" | "supplies";
export type ResourceStatus = "available" | "recommended" | "assigned" | "en_route" | "on_scene" | "returning" | "maintenance";

export interface Resource {
  id: string; kind: ResourceKind; label: string;
  zone: ZoneId; x: number; y: number; status: ResourceStatus;
  crew?: number; missionId?: string;
}

export const RESOURCES: Resource[] = [
  { id: "R-08", kind: "rescue", label: "Rescue Team R-08", zone: "Z1", x: 490, y: 280, status: "available", crew: 8 },
  { id: "R-12", kind: "rescue", label: "Rescue Team R-12", zone: "Z6", x: 340, y: 380, status: "available", crew: 10 },
  { id: "R-15", kind: "rescue", label: "Rescue Team R-15 (NDRF)", zone: "Z4", x: 520, y: 170, status: "available", crew: 12 },
  { id: "R-19", kind: "rescue", label: "Rescue Team R-19", zone: "Z5", x: 860, y: 220, status: "available", crew: 8 },
  { id: "A-04", kind: "ambulance", label: "Ambulance A-04", zone: "Z1", x: 470, y: 260, status: "available" },
  { id: "A-07", kind: "ambulance", label: "Ambulance A-07", zone: "Z6", x: 340, y: 400, status: "available" },
  { id: "A-11", kind: "ambulance", label: "Ambulance A-11", zone: "Z4", x: 520, y: 160, status: "available" },
  { id: "A-14", kind: "ambulance", label: "Ambulance A-14", zone: "Z3", x: 680, y: 380, status: "available" },
  { id: "A-18", kind: "ambulance", label: "Ambulance A-18", zone: "Z5", x: 850, y: 200, status: "available" },
  { id: "B-03", kind: "boat", label: "Rescue Boat B-03", zone: "Z2", x: 380, y: 300, status: "available", crew: 4 },
  { id: "B-05", kind: "boat", label: "Rescue Boat B-05", zone: "Z2", x: 400, y: 310, status: "available", crew: 4 },
  { id: "B-09", kind: "boat", label: "Rescue Boat B-09 (Coast Guard)", zone: "Z5", x: 900, y: 260, status: "available", crew: 6 },
  { id: "HC-01", kind: "helicopter", label: "Helicopter HC-01 (IAF)", zone: "Z4", x: 560, y: 120, status: "available", crew: 5 },
  { id: "M-02", kind: "medical", label: "Medical Team M-02", zone: "Z1", x: 470, y: 270, status: "available", crew: 6 },
  { id: "M-05", kind: "medical", label: "Medical Team M-05", zone: "Z6", x: 340, y: 410, status: "available", crew: 4 },
  { id: "F-03", kind: "fire", label: "Fire Unit F-03", zone: "Z3", x: 660, y: 380, status: "available", crew: 8 },
  { id: "F-06", kind: "fire", label: "Fire Unit F-06", zone: "Z1", x: 460, y: 280, status: "available", crew: 6 },
  { id: "P-02", kind: "police", label: "Police Unit P-02", zone: "Z1", x: 500, y: 290, status: "available", crew: 6 },
  { id: "P-05", kind: "police", label: "Police Unit P-05", zone: "Z6", x: 360, y: 400, status: "available", crew: 4 },
  { id: "SU-01", kind: "supplies", label: "Relief Supplies SU-01", zone: "Z1", x: 480, y: 290, status: "available" },
  { id: "SU-02", kind: "supplies", label: "Relief Supplies SU-02", zone: "Z4", x: 540, y: 150, status: "available" },
];

export type InfraKind = "road" | "bridge" | "power" | "water" | "tower" | "dam";
export type InfraStatus = "operational" | "degraded" | "at_risk" | "failed" | "unknown";

export interface Infra {
  id: string; kind: InfraKind; label: string; zone: ZoneId;
  status: InfraStatus; note?: string;
}

export const INFRA: Infra[] = [
  { id: "R-17", kind: "road", label: "Kaveri Delta Highway (R-17)", zone: "Z7", status: "operational" },
  { id: "R-11", kind: "road", label: "East Coast Road (ECR)", zone: "Z2", status: "operational" },
  { id: "R-22", kind: "road", label: "NH-45 GST Road (R-22)", zone: "Z1", status: "operational" },
  { id: "R-04", kind: "road", label: "NH-44 Kanyakumari Hwy (R-04)", zone: "Z8", status: "operational" },
  { id: "B-14", kind: "bridge", label: "Kaveri River Bridge (B-14)", zone: "Z2", status: "operational" },
  { id: "B-07", kind: "bridge", label: "Chennai Bypass Crossing (B-07)", zone: "Z1", status: "operational" },
  { id: "B-21", kind: "bridge", label: "Gadilam River Bridge (B-21)", zone: "Z5", status: "operational" },
  { id: "PW-03", kind: "power", label: "Tirunelveli Power Substation", zone: "Z7", status: "operational" },
  { id: "PW-06", kind: "power", label: "Coimbatore Industrial Grid", zone: "Z3", status: "operational" },
  { id: "CT-04", kind: "tower", label: "Tirunelveli Telecom Tower", zone: "Z7", status: "operational" },
  { id: "CT-11", kind: "tower", label: "Cuddalore Coast Telecom Tower", zone: "Z5", status: "operational" },
  { id: "DM-01", kind: "dam", label: "Mettur Dam (Kaveri)", zone: "Z2", status: "operational" },
  { id: "WT-02", kind: "water", label: "Trichy Water Treatment Plant", zone: "Z2", status: "operational" },
];

export const AGENCIES = [
  "District Emergency Operations Centre",
  "State Disaster Management Authority",
  "National Disaster Response Force",
  "Indian Meteorological Department",
  "Tamil Nadu State Emergency Cell",
  "State Police — Emergency Cell",
  "Fire & Rescue Services",
  "Public Health Department",
  "Red Cross Tamil Nadu Branch",
  "Rashtriya Seva Bharati (NGO)",
];

export const OPERATORS = [
  { id: "OP-1001", name: "Cmdr. Arjun Menon", role: "Emergency Commander" },
  { id: "OP-1002", name: "Priya Ramanathan", role: "Operations Officer" },
  { id: "OP-1003", name: "DC Karthik Iyer", role: "District Administrator" },
  { id: "OP-1004", name: "Dr. Meera Krishnan", role: "Hospital Coordinator" },
  { id: "OP-1005", name: "Insp. Rahul Nair", role: "Field Commander" },
];
