// GIS zones for the state of Tamil Nadu, India
// Coordinates are in a 1000x600 SVG viewBox mapped to Tamil Nadu bounds in TacticalMap.

export type ZoneId = "Z1" | "Z2" | "Z3" | "Z4" | "Z5" | "Z6" | "Z7" | "Z8";

export interface Zone {
  id: ZoneId;
  name: string;
  label: string;
  population: number;
  vulnerable: number; // children + elderly + disabled
  polygon: string; // svg points
  center: [number, number];
}

export const ZONES: Zone[] = [
  { id: "Z1", name: "Chennai District", label: "Capital Metropolitan District",
    polygon: "420,220 560,220 560,320 420,320", center: [490, 270],
    population: 184320, vulnerable: 22400 },
  { id: "Z2", name: "Trichy District", label: "Kaveri Delta Region",
    polygon: "280,180 420,180 420,320 280,320", center: [350, 250],
    population: 96540, vulnerable: 18100 },
  { id: "Z3", name: "Coimbatore District", label: "Western Industrial Belt",
    polygon: "560,320 780,320 780,440 560,440", center: [670, 380],
    population: 42210, vulnerable: 3800 },
  { id: "Z4", name: "Madurai District", label: "Southern Cultural Center",
    polygon: "420,80 620,80 620,220 420,220", center: [520, 150],
    population: 210800, vulnerable: 28600 },
  { id: "Z5", name: "Cuddalore District", label: "Coastal Cyclone-Prone Belt",
    polygon: "780,80 940,80 940,300 780,300", center: [860, 190],
    population: 67900, vulnerable: 11200 },
  { id: "Z6", name: "Salem District", label: "North-West Hills Corridor",
    polygon: "280,320 420,320 420,460 280,460", center: [350, 390],
    population: 129700, vulnerable: 24500 },
  { id: "Z7", name: "Tirunelveli District", label: "South-West Plains & River Basin",
    polygon: "140,240 280,240 280,420 140,420", center: [210, 330],
    population: 158200, vulnerable: 34700 },
  { id: "Z8", name: "Kanyakumari District", label: "Southern Ocean Tip",
    polygon: "560,440 900,440 900,540 560,540", center: [730, 490],
    population: 38500, vulnerable: 4100 },
];

// River polyline (Kaveri River — state flow)
export const RIVER =
  "60,300 160,290 240,310 320,300 400,320 500,300 600,320 700,300 820,320 940,300";

// Coast (right edge - Bay of Bengal)
export const COAST = "940,60 960,180 950,300 960,420 940,560";

// Road network (id -> polyline points + label)
export const ROADS = [
  { id: "R-01", pts: "60,140 940,140", label: "NH-48 (Bengaluru-Chennai)" },
  { id: "R-04", pts: "60,400 940,400", label: "NH-44 (Srinagar-Kanyakumari Hwy)" },
  { id: "R-11", pts: "220,60 220,560", label: "East Coast Road (ECR)" },
  { id: "R-17", pts: "60,340 500,340 700,420 940,420", label: "Kaveri Delta Highway" },
  { id: "R-22", pts: "500,60 500,560", label: "NH-45 (GST Road)" },
];

export const BRIDGES = [
  { id: "B-14", name: "Kaveri River Bridge", x: 320, y: 300 },
  { id: "B-07", name: "Chennai Bypass Crossing", x: 500, y: 300 },
  { id: "B-21", name: "Gadilam River Bridge", x: 820, y: 320 },
];

