import type { Severity } from "@/store/simulation";
import { cn } from "@/lib/utils";

const severityStyles: Record<Severity, string> = {
  critical: "bg-op-critical text-op-critical-foreground",
  high: "bg-op-high text-op-high-foreground",
  medium: "bg-op-warn text-op-warn-foreground",
  low: "bg-op-info text-op-info-foreground",
  info: "bg-op-info text-op-info-foreground",
};

export function SeverityBadge({ severity, className }: { severity: Severity; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-sm px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider", severityStyles[severity], className)}>
      {severity}
    </span>
  );
}

export function StatusPill({ tone, label, dot = true, className }: {
  tone: "critical" | "high" | "warn" | "ok" | "info" | "ai" | "idle";
  label: string; dot?: boolean; className?: string;
}) {
  const bg = {
    critical: "bg-op-critical/15 text-op-critical border-op-critical/40",
    high: "bg-op-high/15 text-op-high border-op-high/40",
    warn: "bg-op-warn/15 text-op-warn border-op-warn/40",
    ok: "bg-op-ok/15 text-op-ok border-op-ok/40",
    info: "bg-op-info/15 text-op-info border-op-info/40",
    ai: "bg-op-ai/15 text-op-ai border-op-ai/40",
    idle: "bg-muted/40 text-muted-foreground border-border",
  }[tone];
  const dotColor = {
    critical: "bg-op-critical", high: "bg-op-high", warn: "bg-op-warn",
    ok: "bg-op-ok", info: "bg-op-info", ai: "bg-op-ai", idle: "bg-op-idle",
  }[tone];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-[10.5px] font-medium uppercase tracking-wider", bg, className)}>
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", dotColor)} />}
      {label}
    </span>
  );
}

export function PriorityBadge({ score }: { score: number }) {
  const tone: React.ComponentProps<typeof StatusPill>["tone"] =
    score >= 85 ? "critical" : score >= 70 ? "high" : score >= 55 ? "warn" : score >= 35 ? "info" : "idle";
  return <StatusPill tone={tone} label={`P ${score}`} dot={false} />;
}

export function ConfidenceBar({ value, className }: { value: number; className?: string }) {
  const pct = Math.round(value * 100);
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden">
        <div className="h-full bg-op-ai" style={{ width: `${pct}%` }} />
      </div>
      <span className="font-mono text-[11px] text-muted-foreground">{pct}%</span>
    </div>
  );
}

import { useState } from "react";

export function KPI({ label, value, delta, tone = "info", icon, sub, dataSource, dataBreakdown }: {
  label: string; value: string | number; delta?: string;
  tone?: "info" | "critical" | "high" | "warn" | "ok" | "ai" | "idle";
  icon?: React.ReactNode; sub?: React.ReactNode;
  dataSource?: string; dataBreakdown?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const accent = {
    info: "text-op-info", critical: "text-op-critical", high: "text-op-high",
    warn: "text-op-warn", ok: "text-op-ok", ai: "text-op-ai", idle: "text-muted-foreground",
  }[tone];
  return (
    <div
      onClick={() => setExpanded(prev => !prev)}
      className={cn(
        "group relative overflow-hidden rounded-md border border-border bg-panel p-3 cursor-pointer transition-all hover:border-primary/40 select-none",
        expanded ? "ring-1 ring-primary/20 bg-panel-elevated" : ""
      )}
    >
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2 text-[10.5px] uppercase tracking-wider text-muted-foreground">
          {icon && <span className={accent}>{icon}</span>}
          {label}
        </div>
        {delta && <span className={cn("font-mono text-[10.5px]", accent)}>{delta}</span>}
      </div>
      <div className="mt-1.5 flex items-baseline gap-1">
        <div className={cn("font-mono text-2xl font-semibold tabular-nums", accent)}>{value}</div>
      </div>
      {sub && <div className="mt-1 text-[11px] text-muted-foreground">{sub}</div>}

      {/* Expandable Origin Breakdown */}
      {expanded && (
        <div className="mt-3 border-t border-border/60 pt-2 text-[10.5px] space-y-1.5 rc-fade-in">
          <div>
            <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground block">Data Origin</span>
            <span className="font-semibold text-foreground">{dataSource || "EOC Central Sensor Hub"}</span>
          </div>
          <div>
            <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground block">Telemetry Details</span>
            <span className="text-muted-foreground leading-relaxed block">{dataBreakdown || "Continuous feed metrics aggregation."}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function PanelHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-border px-3 py-2">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-wider text-foreground">{title}</div>
        {subtitle && <div className="text-[10.5px] text-muted-foreground">{subtitle}</div>}
      </div>
      {actions && <div className="flex items-center gap-1.5">{actions}</div>}
    </div>
  );
}

export function Panel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("rounded-md border border-border bg-panel", className)}>{children}</div>;
}
