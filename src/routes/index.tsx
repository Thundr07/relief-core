import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldAlert, Zap, Activity, Radar, Radio, Waypoints } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ReliefCore — Emergency Operations Console" },
      { name: "description", content: "Intelligent disaster response platform for Emergency Operations Centres." },
      { property: "og:title", content: "ReliefCore — Emergency Operations Console" },
      { property: "og:description", content: "Transforming fragmented emergency intelligence into coordinated, explainable action." },
    ],
  }),
  component: Landing,
});

const systems = [
  { label: "Disaster Intelligence", status: "ONLINE", icon: Radar },
  { label: "Decision Engine", status: "ONLINE", icon: Zap },
  { label: "Response Coordination", status: "READY", icon: Waypoints },
  { label: "Digital Twin", status: "AVAILABLE", icon: Radio },
];

function Landing() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-background text-foreground">
      <div className="pointer-events-none absolute inset-0 panel-grid opacity-30" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-op-info/10 to-transparent" />
      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-8">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-sm bg-primary text-primary-foreground">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <div className="text-lg font-bold tracking-tight">ReliefCore</div>
              <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Emergency Operations Console — v1.4</div>
            </div>
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <span className="rounded-sm border border-op-ok/40 bg-op-ok/10 px-2 py-1 font-mono uppercase tracking-widest text-op-ok">
              <span className="mr-1.5 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-op-ok align-middle" />
              All systems nominal
            </span>
          </div>
        </header>

        <main className="mt-16 grid flex-1 gap-10 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <div className="mb-3 flex items-center gap-2">
              <span className="rounded-sm border border-op-critical/40 bg-op-critical/10 px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-widest text-op-critical">
                CLASSIFICATION — RESTRICTED
              </span>
              <span className="rounded-sm border border-op-ai/40 bg-op-ai/10 px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-widest text-op-ai">
                Simulation demo build
              </span>
            </div>
            <h1 className="text-4xl font-bold leading-tight tracking-tight md:text-5xl">
              Intelligent Disaster Response<br />
              <span className="text-primary">& Decision Intelligence Platform</span>
            </h1>
            <p className="mt-4 max-w-xl text-[14.5px] leading-relaxed text-muted-foreground">
              ReliefCore transforms fragmented emergency intelligence — 112 calls, IoT sensors,
              drones, hospital feeds, WhatsApp reports, satellite imagery, field radios — into
              coordinated, explainable, human-approved action across the entire disaster-response
              lifecycle.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/command"
                className="inline-flex items-center gap-2 rounded-sm bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow hover:opacity-90">
                <Activity className="h-4 w-4" /> Enter Emergency Command Center
              </Link>
              <Link to="/twin"
                className="inline-flex items-center gap-2 rounded-sm border border-border bg-panel px-4 py-2.5 text-sm font-semibold hover:bg-accent">
                <Radio className="h-4 w-4" /> Launch Disaster Simulation
              </Link>
            </div>
            <div className="mt-10 grid grid-cols-2 gap-3 text-[12px] md:grid-cols-4">
              {[
                { k: "Intelligence sources", v: "12+" },
                { k: "Response modules", v: "22" },
                { k: "Explainable AI", v: "Yes" },
                { k: "Human-in-loop", v: "Mandatory" },
              ].map((s) => (
                <div key={s.k} className="rounded-md border border-border bg-panel p-3">
                  <div className="font-mono text-lg tabular-nums text-foreground">{s.v}</div>
                  <div className="text-[10.5px] uppercase tracking-widest text-muted-foreground">{s.k}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-panel p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">System Status</div>
              <span className="font-mono text-[10.5px] text-muted-foreground">ID: EOC-TAMILNADU</span>
            </div>
            <div className="space-y-2">
              {systems.map(({ label, status, icon: Icon }) => (
                <div key={label} className="flex items-center justify-between rounded-md border border-border bg-panel-elevated px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="grid h-7 w-7 place-items-center rounded-sm bg-op-info/15 text-op-info">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-[13px] font-medium">{label}</span>
                  </div>
                  <span className="rounded-sm border border-op-ok/40 bg-op-ok/10 px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-widest text-op-ok">
                    <span className="mr-1.5 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-op-ok align-middle" />
                    {status}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-md border border-op-ai/30 bg-op-ai/5 p-3">
              <div className="font-mono text-[10.5px] uppercase tracking-widest text-op-ai">Loaded scenario</div>
              <div className="mt-1 text-[13px] font-semibold">Severe Urban Flood — Tamil Nadu</div>
              <div className="mt-1 text-[11.5px] text-muted-foreground">
                Tirunelveli District under active response. Tirunelveli Medical College Hospital at 91% capacity.
                AI recommendation AI-0421 pending operator approval.
              </div>
            </div>
          </div>
        </main>

        <footer className="mt-8 flex flex-wrap items-center justify-between border-t border-border pt-4 font-mono text-[10.5px] uppercase tracking-widest text-muted-foreground">
          <div>Prototype — UI-only • Simulated intelligence • Human-approved response</div>
          <div>Tamil Nadu Emergency Operations Centre</div>
        </footer>
      </div>
    </div>
  );
}
