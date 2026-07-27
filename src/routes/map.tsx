import { createFileRoute } from "@tanstack/react-router";
import { TacticalMap } from "@/components/relief/TacticalMap";
import { Panel, PanelHeader } from "@/components/relief/primitives";
import { useSim, formatSimTime } from "@/store/simulation";

export const Route = createFileRoute("/map")({
  head: () => ({
    meta: [
      { title: "Live Disaster Map — ReliefCore" },
      { name: "description", content: "Full-screen tactical GIS map of the active disaster." },
      { property: "og:title", content: "Live Disaster Map — ReliefCore" },
      { property: "og:description", content: "Full-screen tactical GIS map." },
    ],
  }),
  component: MapPage,
});

function MapPage() {
  const env = useSim((s) => s.env);
  const clock = useSim((s) => s.simClock);
  return (
    <div className="h-full p-3">
      <Panel className="flex h-full flex-col overflow-hidden">
        <PanelHeader title="Live Disaster Map"
          subtitle={`Tamil Nadu · T+${formatSimTime(clock)} · Rainfall ${env.rainfall.toFixed(0)}mm/h · River ${env.riverLevel.toFixed(2)}m`} />
        <div className="flex-1"><TacticalMap /></div>
      </Panel>
    </div>
  );
}
