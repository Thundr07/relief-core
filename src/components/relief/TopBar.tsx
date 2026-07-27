import { useSim, formatSimTime } from "@/store/simulation";
import { StatusPill } from "@/components/relief/primitives";
import { Bell, Search, Pause, Play, Zap, Activity } from "lucide-react";
import { Link } from "@tanstack/react-router";

export function TopBar() {
  const scenario = useSim((s) => s.scenario);
  const simClock = useSim((s) => s.simClock);
  const speed = useSim((s) => s.speed);
  const playing = useSim((s) => s.playing);
  const play = useSim((s) => s.play);
  const pause = useSim((s) => s.pause);
  const setSpeed = useSim((s) => s.setSpeed);
  const mode = useSim((s) => s.mode);
  const incidents = useSim((s) => s.incidents);
  const alerts = useSim((s) => s.alerts);
  const critical = incidents.filter((i) => i.severity === "critical").length;
  const unread = alerts.filter((a) => !a.read).length;

  return (
    <header className="flex h-11 items-center gap-3 border-b border-border bg-panel px-3">
      <Link to="/command" className="hidden items-center gap-2 md:flex">
        <div className="grid h-6 w-6 place-items-center rounded-sm bg-primary text-primary-foreground">
          <Zap className="h-3.5 w-3.5" />
        </div>
        <div className="text-[12px] font-semibold tracking-tight">ReliefCore</div>
      </Link>
      <div className="hidden h-5 w-px bg-border md:block" />
      <div className="flex min-w-0 items-center gap-2">
        <StatusPill tone="critical" label="Active disaster" />
        <span className="truncate text-[12px] font-medium">{scenario}</span>
      </div>
      <div className="hidden items-center gap-1.5 lg:flex">
        <StatusPill tone={mode === "SIMULATION" ? "ai" : "info"} label={mode} />
        <span className="rounded-sm border border-border bg-panel-elevated px-1.5 py-0.5 font-mono text-[11px] tabular-nums">
          T+{formatSimTime(simClock)}
        </span>
      </div>

      <div className="mx-1 flex items-center gap-0.5 rounded-sm border border-border bg-panel-elevated p-0.5">
        <button onClick={playing ? pause : play}
          className="grid h-6 w-6 place-items-center rounded-sm hover:bg-accent">
          {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
        </button>
        {[1, 2, 5, 10].map((v) => (
          <button key={v} onClick={() => setSpeed(v)}
            className={"rounded-sm px-1.5 text-[10.5px] font-mono " + (speed === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
            {v}x
          </button>
        ))}
      </div>

      <div className="ml-auto flex items-center gap-2">
        <div className="hidden items-center gap-1.5 rounded-sm border border-border bg-panel-elevated px-2 py-1 text-[11px] text-muted-foreground md:flex" title="SQLite backend database is connected and active. State updates are persisted automatically.">
          <Activity className="h-3 w-3 text-op-ok animate-pulse" />
          SQLite DB Active
        </div>
        <div className="hidden items-center gap-3 border-l border-border pl-3 md:flex">
          <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground">Active</div>
          <div className="font-mono text-[13px] tabular-nums">{incidents.length}</div>
          <div className="text-[10.5px] uppercase tracking-wider text-op-critical">Critical</div>
          <div className="font-mono text-[13px] tabular-nums text-op-critical">{critical}</div>
        </div>
        <button className="relative grid h-7 w-7 place-items-center rounded-sm border border-border bg-panel-elevated hover:bg-accent">
          <Bell className="h-3.5 w-3.5" />
          {unread > 0 && <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-op-critical px-1 text-[9.5px] font-bold text-op-critical-foreground">{unread}</span>}
        </button>
        <button className="hidden h-7 w-7 place-items-center rounded-sm border border-border bg-panel-elevated hover:bg-accent md:grid">
          <Search className="h-3.5 w-3.5" />
        </button>
        <div className="flex items-center gap-2 border-l border-border pl-2">
          <div className="hidden text-right md:block">
            <div className="text-[11px] font-medium leading-tight">Cmdr. Arjun Menon</div>
            <div className="font-mono text-[9.5px] uppercase tracking-widest text-muted-foreground">Emergency Cmdr</div>
          </div>
          <div className="grid h-7 w-7 place-items-center rounded-full bg-op-ai text-op-ai-foreground text-[11px] font-bold">AM</div>
        </div>
      </div>
    </header>
  );
}
