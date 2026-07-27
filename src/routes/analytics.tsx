import { createFileRoute } from "@tanstack/react-router";
import { Panel, PanelHeader, KPI } from "@/components/relief/primitives";
import { useSim } from "@/store/simulation";
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, BarChart, Bar, CartesianGrid } from "recharts";
import { useMemo } from "react";

export const Route = createFileRoute("/analytics")({
  head: () => ({
    meta: [
      { title: "Analytics — ReliefCore" },
      { name: "description", content: "Response performance analytics and trends." },
      { property: "og:title", content: "Analytics — ReliefCore" },
      { property: "og:description", content: "Response performance analytics." },
    ],
  }),
  component: AnalyticsPage,
});

function AnalyticsPage() {
  const events = useSim((s) => s.events);
  const incidents = useSim((s) => s.incidents);
  const missions = useSim((s) => s.missions);

  const trend = useMemo(() => Array.from({ length: 20 }, (_, i) => ({
    t: `${i}m`, events: Math.round(4 + Math.random() * 12 + i * 0.6), priority: 50 + Math.round(Math.random() * 40),
  })), []);

  const bySource = useMemo(() => {
    const m: Record<string, number> = {};
    events.forEach((e) => { m[e.source] = (m[e.source] ?? 0) + 1; });
    return Object.entries(m).map(([name, value]) => ({ name, value }));
  }, [events]);

  const colors = ["oklch(0.68 0.15 235)","oklch(0.7 0.19 300)","oklch(0.75 0.17 155)","oklch(0.83 0.17 85)","oklch(0.72 0.19 55)","oklch(0.62 0.24 25)","oklch(0.55 0.02 250)","oklch(0.6 0.15 265)"];

  return (
    <div className="space-y-3 p-3">
      <div className="grid gap-2 md:grid-cols-4">
        <KPI label="Total incidents" value={incidents.length} tone="info" />
        <KPI label="Missions" value={missions.length} tone="ai" />
        <KPI label="Events processed" value={events.length} tone="ok" />
        <KPI label="Avg AI confidence" value="91%" tone="ai" />
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel>
          <PanelHeader title="Event volume over time" subtitle="Last 20 minutes" />
          <div className="h-64 p-2">
            <ResponsiveContainer>
              <LineChart data={trend}>
                <CartesianGrid stroke="oklch(0.3 0.02 250)" strokeDasharray="3 3" />
                <XAxis dataKey="t" stroke="oklch(0.6 0.02 250)" fontSize={10} />
                <YAxis stroke="oklch(0.6 0.02 250)" fontSize={10} />
                <Tooltip contentStyle={{ background: "oklch(0.21 0.022 250)", border: "1px solid oklch(0.3 0.02 250)" }} />
                <Line dataKey="events" stroke="oklch(0.68 0.15 235)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel>
          <PanelHeader title="Priority score trend" subtitle="Tirunelveli District · rolling" />
          <div className="h-64 p-2">
            <ResponsiveContainer>
              <LineChart data={trend}>
                <CartesianGrid stroke="oklch(0.3 0.02 250)" strokeDasharray="3 3" />
                <XAxis dataKey="t" stroke="oklch(0.6 0.02 250)" fontSize={10} />
                <YAxis stroke="oklch(0.6 0.02 250)" fontSize={10} />
                <Tooltip contentStyle={{ background: "oklch(0.21 0.022 250)", border: "1px solid oklch(0.3 0.02 250)" }} />
                <Line dataKey="priority" stroke="oklch(0.7 0.19 300)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel>
          <PanelHeader title="Events by source" />
          <div className="h-64 p-2">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={bySource} dataKey="value" nameKey="name" outerRadius={90} label={{ fontSize: 10, fill: "oklch(0.8 0.01 250)" }}>
                  {bySource.map((_, i) => <Cell key={i} fill={colors[i % colors.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "oklch(0.21 0.022 250)", border: "1px solid oklch(0.3 0.02 250)" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel>
          <PanelHeader title="Incident severity" />
          <div className="h-64 p-2">
            <ResponsiveContainer>
              <BarChart data={[
                { name: "Critical", v: incidents.filter((i) => i.severity === "critical").length },
                { name: "High", v: incidents.filter((i) => i.severity === "high").length },
                { name: "Medium", v: incidents.filter((i) => i.severity === "medium").length },
                { name: "Low", v: incidents.filter((i) => i.severity === "low").length },
              ]}>
                <CartesianGrid stroke="oklch(0.3 0.02 250)" strokeDasharray="3 3" />
                <XAxis dataKey="name" stroke="oklch(0.6 0.02 250)" fontSize={10} />
                <YAxis stroke="oklch(0.6 0.02 250)" fontSize={10} />
                <Tooltip contentStyle={{ background: "oklch(0.21 0.022 250)", border: "1px solid oklch(0.3 0.02 250)" }} />
                <Bar dataKey="v" fill="oklch(0.7 0.19 300)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>
    </div>
  );
}
