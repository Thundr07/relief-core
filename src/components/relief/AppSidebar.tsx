import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard, Radio, Map, Rss, AlertOctagon, ListOrdered, Brain,
  Truck, Radio as Broadcast, Route as RouteIcon, Boxes, Building2, TentTree,
  Wrench, MessagesSquare, LineChart, History, ScrollText, Users, Settings,
  Zap, ShieldAlert,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { section: "Operations", items: [
    { to: "/command", label: "Command Center", icon: LayoutDashboard },
    { to: "/twin", label: "Digital Twin", icon: Radio },
    { to: "/map", label: "Live Disaster Map", icon: Map },
    { to: "/feed", label: "Intelligence Feed", icon: Rss },
  ]},
  { section: "Decision Intelligence", items: [
    { to: "/priority", label: "Priority Matrix", icon: ListOrdered },
    { to: "/ai", label: "AI Decision Center", icon: Brain },
    { to: "/allocation", label: "Resource Allocation", icon: Truck },
  ]},
  { section: "Insight & Governance", items: [
    { to: "/analytics", label: "Analytics", icon: LineChart },
    { to: "/audit", label: "Audit Logs", icon: ScrollText },
  ]},
] as const;

export function AppSidebar() {
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  return (
    <aside className="hidden w-56 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex">
      <div className="flex items-center gap-2 border-b border-sidebar-border px-3 py-3">
        <div className="grid h-7 w-7 place-items-center rounded-sm bg-primary text-primary-foreground">
          <ShieldAlert className="h-4 w-4" />
        </div>
        <div>
          <div className="text-[13px] font-bold tracking-tight">ReliefCore</div>
          <div className="font-mono text-[9.5px] uppercase tracking-widest text-muted-foreground">EOC v1.4</div>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto py-2">
        {NAV.map((group) => (
          <div key={group.section} className="mb-2">
            <div className="px-3 py-1 text-[9.5px] font-semibold uppercase tracking-widest text-muted-foreground">
              {group.section}
            </div>
            {group.items.map((item) => {
              const active = pathname === item.to || pathname.startsWith(item.to + "/");
              const Icon = item.icon;
              return (
                <Link key={item.to} to={item.to}
                  className={cn("flex items-center gap-2 px-3 py-1.5 text-[12.5px] transition-colors",
                    active ? "bg-sidebar-accent text-sidebar-accent-foreground border-l-2 border-primary"
                           : "border-l-2 border-transparent text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground")}>
                  <Icon className="h-3.5 w-3.5" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    </aside>
  );
}
