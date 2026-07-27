import { useEffect } from "react";
import { useSim } from "@/store/simulation";

/**
 * Syncs the client-side state with the backend simulation state.
 * Polls the server periodically to pull the latest operational data.
 */
export function SimulationProvider({ children }: { children: React.ReactNode }) {
  const tick = useSim((s) => s.tick);

  useEffect(() => {
    // Poll the backend state to stay in sync
    const id = setInterval(() => {
      tick().catch(err => console.error("Error polling backend state:", err));
    }, 1000);

    // Initial fetch on mount
    tick().catch(err => console.error("Error performing initial fetch:", err));

    return () => clearInterval(id);
  }, [tick]);

  return <>{children}</>;
}
