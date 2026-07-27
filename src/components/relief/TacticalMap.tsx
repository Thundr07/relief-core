import { useEffect, useRef, useState } from "react";
import { ZONES, ROADS, type ZoneId } from "@/data/zones";
import { useSim } from "@/store/simulation";
import { cn } from "@/lib/utils";
import type { Resource, Mission } from "@/store/simulation";

export type MapLayer = "hazard" | "incidents" | "resources" | "hospitals" | "shelters" | "infrastructure";

const DEFAULT_LAYERS: MapLayer[] = ["hazard", "incidents", "resources", "hospitals", "shelters", "infrastructure"];

interface Props {
  height?: number | string;
  layers?: MapLayer[];
  compact?: boolean;
  onEntitySelect?: (kind: string, id: string) => void;
  showLegend?: boolean;
  showLayerControls?: boolean;
  className?: string;
}

// Hook to dynamically inject Leaflet assets from CDN
function useLeaflet() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if ((window as any).L) {
      setReady(true);
      return;
    }

    // Load Leaflet CSS
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    document.head.appendChild(link);

    // Load Leaflet Script
    const script = document.createElement("script");
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.async = true;
    script.onload = () => {
      setReady(true);
    };
    document.head.appendChild(script);
  }, []);

  return ready;
}

// Linear interpolation utility for moving resources
function getResourceCoords(r: Resource, missions: Mission[]): { x: number; y: number } {
  if (!r.missionId) return { x: r.x, y: r.y };
  const m = missions.find((x) => x.id === r.missionId);
  if (!m || !m.route || m.route.length < 2) return { x: r.x, y: r.y };

  const progress = m.progress;
  if (progress <= 0) return { x: m.route[0][0], y: m.route[0][1] };
  if (progress >= 1) return { x: m.route[m.route.length - 1][0], y: m.route[m.route.length - 1][1] };

  const numSegments = m.route.length - 1;
  const rawSegment = progress * numSegments;
  const segmentIdx = Math.floor(rawSegment);
  const segmentProgress = rawSegment - segmentIdx;

  const startPt = m.route[segmentIdx];
  const endPt = m.route[segmentIdx + 1];

  const x = startPt[0] + (endPt[0] - startPt[0]) * segmentProgress;
  const y = startPt[1] + (endPt[1] - startPt[1]) * segmentProgress;
  return { x, y };
}

export function TacticalMap({
  height = "100%",
  layers: initial = DEFAULT_LAYERS,
  compact = false,
  onEntitySelect,
  showLegend = true,
  showLayerControls = true,
  className,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const layersGroupRef = useRef<any>(null);
  const leafletReady = useLeaflet();

  const [layers, setLayers] = useState<Set<MapLayer>>(new Set(initial));
  const zones = useSim((s) => s.zones);
  const hospitals = useSim((s) => s.hospitals);
  const shelters = useSim((s) => s.shelters);
  const resources = useSim((s) => s.resources);
  const infra = useSim((s) => s.infra);
  const incidents = useSim((s) => s.incidents);
  const missions = useSim((s) => s.missions);

  const has = (l: MapLayer) => layers.has(l);
  const toggle = (l: MapLayer) => setLayers((prev) => {
    const n = new Set(prev);
    n.has(l) ? n.delete(l) : n.add(l);
    return n;
  });

  // Coordinates Mapping (linear conversion from 1000x600 SVG to Tamil Nadu state Lat/Lng bounds)
  const toLatLng = (x: number, y: number): [number, number] => {
    const centerLat = 10.8;
    const centerLng = 78.7;
    const scaleY = 0.011;
    const scaleX = 0.006;
    const lat = centerLat - (y - 300) * scaleY;
    const lng = centerLng + (x - 500) * scaleX;
    return [lat, lng];
  };

  useEffect(() => {
    if (!leafletReady || !containerRef.current) return;

    const L = (window as any).L;
    if (!L) return;

    if (!mapRef.current) {
      // Create map centered on Trichy (geographical center of Tamil Nadu)
      mapRef.current = L.map(containerRef.current, {
        center: [10.8, 78.7],
        zoom: 8,
        zoomControl: false,
        attributionControl: false,
      });

      // CartoDB Dark Matter tile layer matches EOC dashboard theme perfectly
      L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
        maxZoom: 20,
      }).addTo(mapRef.current);

      layersGroupRef.current = L.layerGroup().addTo(mapRef.current);
    }

    const map = mapRef.current;
    const layerGroup = layersGroupRef.current;

    // Clear old elements from EOC operational overlays
    layerGroup.clearLayers();

    // 1. Draw Zones (with colored semi-transparent flood/cyclone/fire shapes)
    ZONES.forEach((z) => {
      const state = zones[z.id];
      const points = z.polygon.split(" ").map((pt) => {
        const [px, py] = pt.split(",").map(Number);
        return toLatLng(px, py);
      });

      let fillColor = "transparent";
      let fillOpacity = 0.0;

      if (has("hazard") && state) {
        if (state.floodDepth > 0) {
          fillColor = "#0284c7"; // Blue
          fillOpacity = Math.min(0.65, state.floodDepth * 0.28);
        } else if (state.windDamage > 0) {
          fillColor = "#c084fc"; // Purple
          fillOpacity = Math.min(0.6, state.windDamage * 0.7);
        } else if (state.fire > 0) {
          fillColor = "#f97316"; // Orange
          fillOpacity = Math.min(0.7, state.fire * 0.8);
        }
      }

      const poly = L.polygon(points, {
        color: "rgba(255,255,255,0.15)",
        weight: 1,
        fillColor,
        fillOpacity,
      });

      const tooltipContent = `
        <div class="font-sans text-[11px] p-0.5 leading-normal">
          <strong class="text-foreground">${z.label}</strong><br/>
          <span class="text-muted-foreground">Population: ${z.population.toLocaleString()}</span><br/>
          ${state ? `<span class="text-muted-foreground">Power: ${(state.power * 100).toFixed(0)}% | Comms: ${(state.comms * 100).toFixed(0)}%</span>` : ""}
        </div>
      `;
      poly.bindTooltip(tooltipContent, { sticky: true });
      poly.addTo(layerGroup);
    });

    // 2. Draw Infrastructure (Road network marked by state: Green/Yellow/Red)
    if (has("infrastructure")) {
      ROADS.forEach((r) => {
        const points = r.pts.split(" ").map((pt) => {
          const [px, py] = pt.split(",").map(Number);
          return toLatLng(px, py);
        });

        const status = infra.find((i) => i.id === r.id);
        let color = "rgba(255,255,255,0.2)";
        let weight = 2;
        let dashArray = undefined;

        if (status) {
          if (status.status === "operational") color = "#10b981"; // Nominal green
          else if (status.status === "degraded") { color = "#eab308"; dashArray = "4,4"; } // Yellow
          else if (status.status === "failed") { color = "#ef4444"; weight = 3; } // Closed red
          else if (status.status === "at_risk") { color = "#f97316"; dashArray = "6,4"; } // Warning orange
        }

        const polyline = L.polyline(points, { color, weight, dashArray, opacity: 0.8 });
        polyline.bindTooltip(`<div class="font-sans text-[11px]"><strong>${r.label}</strong><br/>Status: ${status?.status || "operational"}</div>`, { sticky: true });
        polyline.addTo(layerGroup);
      });
    }

    // 3. Draw Hospitals
    if (has("hospitals")) {
      hospitals.forEach((h) => {
        const coords = toLatLng(h.x, h.y);
        const cap = h.occupied / h.beds;
        const color = cap > 0.85 ? "#ef4444" : "#10b981";

        const marker = L.circleMarker(coords, {
          radius: compact ? 4.5 : 6,
          fillColor: color,
          fillOpacity: 0.9,
          color: "#ffffff",
          weight: 1.5,
        });

        marker.bindTooltip(`
          <div class="font-sans text-[11px] leading-normal">
            <strong>Hospital: ${h.name}</strong><br/>
            Occupancy: ${(cap * 100).toFixed(0)}% (${h.occupied}/${h.beds} beds)
          </div>
        `);
        marker.on("click", () => onEntitySelect?.("hospital", h.id));
        marker.addTo(layerGroup);
      });
    }

    // 4. Draw Shelters
    if (has("shelters")) {
      shelters.forEach((sh) => {
        const coords = toLatLng(sh.x, sh.y);
        const cap = sh.occupied / sh.capacity;
        const color = cap > 0.9 ? "#ef4444" : "#a855f7"; // purple for shelters

        const marker = L.circleMarker(coords, {
          radius: compact ? 4.5 : 6,
          fillColor: color,
          fillOpacity: 0.9,
          color: "#ffffff",
          weight: 1.5,
        });

        marker.bindTooltip(`
          <div class="font-sans text-[11px] leading-normal">
            <strong>Evacuation Shelter: ${sh.name}</strong><br/>
            Occupancy: ${(cap * 100).toFixed(0)}% (${sh.occupied}/${sh.capacity})
          </div>
        `);
        marker.on("click", () => onEntitySelect?.("shelter", sh.id));
        marker.addTo(layerGroup);
      });
    }

    // 5. Draw Incidents
    if (has("incidents")) {
      incidents.filter((i) => i.status === "active" || i.status === "responding").forEach((inc) => {
        const zCenter = ZONES.find((z) => z.id === inc.zone)?.center || [500, 300];
        // Shift coordinate slightly by ID hash to avoid overlays
        const offset = (parseInt(inc.id.replace(/\D/g, "")) || 0) % 5;
        const coords = toLatLng(zCenter[0] + (offset - 2) * 9, zCenter[1] + (offset - 2) * 9);

        const color = inc.severity === "critical" ? "#ef4444" : inc.severity === "high" ? "#f97316" : "#eab308";

        const marker = L.circleMarker(coords, {
          radius: 7.5,
          fillColor: color,
          fillOpacity: 0.85,
          color: "#ffffff",
          weight: 1.8,
        });

        marker.bindTooltip(`
          <div class="font-sans text-[11px] leading-normal max-w-[200px]">
            <strong class="text-op-critical">${inc.title}</strong><br/>
            Priority Score: ${inc.priority}<br/>
            Severity: <span class="font-bold">${inc.severity.toUpperCase()}</span><br/>
            Status: ${inc.status}
          </div>
        `);
        marker.on("click", () => onEntitySelect?.("incident", inc.id));
        marker.addTo(layerGroup);
      });
    }

    // 6. Draw Active Mission Routes (dotted paths) & Responding Resources
    if (has("resources")) {
      // Routes
      missions.filter(m => m.status !== "completed" && m.status !== "failed").forEach((m) => {
        if (!m.route || m.route.length < 2) return;
        const points = m.route.map(([rx, ry]) => toLatLng(rx, ry));
        L.polyline(points, {
          color: "#a855f7",
          weight: 2.2,
          dashArray: "6,6",
          opacity: 0.85,
        }).addTo(layerGroup);
      });

      // Resources
      resources.forEach((r) => {
        const coordsObj = getResourceCoords(r, missions);
        const coords = toLatLng(coordsObj.x, coordsObj.y);
        const active = r.status !== "available" && r.status !== "maintenance";

        const color =
          r.kind === "boat" ? "#0ea5e9" :
          r.kind === "helicopter" ? "#d946ef" :
          r.kind === "ambulance" ? "#ea580c" :
          r.kind === "fire" ? "#ef4444" :
          r.kind === "police" ? "#3b82f6" :
          r.kind === "medical" ? "#10b981" :
          "#9ca3af";

        const marker = L.circleMarker(coords, {
          radius: 4.8,
          fillColor: color,
          fillOpacity: 0.9,
          color: active ? "#ffffff" : "#374151",
          weight: active ? 1.6 : 1.0,
        });

        marker.bindTooltip(`
          <div class="font-sans text-[11px] leading-normal">
            <strong>Asset: ${r.label}</strong> (${r.kind})<br/>
            Status: ${r.status}<br/>
            Zone Location: ${ZONES.find(z => z.id === r.zone)?.name || r.zone}
          </div>
        `);
        marker.on("click", () => onEntitySelect?.("resource", r.id));
        marker.addTo(layerGroup);
      });
    }

  }, [leafletReady, zones, hospitals, shelters, resources, infra, incidents, missions, layers]);

  return (
    <div className={cn("relative w-full h-full bg-[#0b0f19] overflow-hidden", className)} style={{ height }}>
      {/* Container where Leaflet mounts */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Loading overlay */}
      {!leafletReady && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0b0f19]/80 backdrop-blur z-[1050] font-mono text-[10.5px] text-muted-foreground">
          <span className="animate-pulse tracking-widest">LOADING LIVE GIS TACTICAL OVERLAY...</span>
        </div>
      )}

      {/* Layer HUD Control overlays */}
      {showLayerControls && (
        <div className="absolute right-2 top-2 z-[1000] flex flex-col gap-1 rounded-sm border border-border bg-panel/90 p-1.5 backdrop-blur">
          {(["hazard", "incidents", "resources", "hospitals", "shelters", "infrastructure"] as MapLayer[]).map((l) => (
            <button
              key={l}
              onClick={() => toggle(l)}
              className={cn(
                "rounded px-2 py-0.5 text-left text-[10px] font-medium uppercase tracking-wider transition-colors",
                has(l)
                  ? "bg-primary/20 text-primary border border-primary/20"
                  : "text-muted-foreground hover:bg-accent border border-transparent"
              )}
            >
              {l}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
