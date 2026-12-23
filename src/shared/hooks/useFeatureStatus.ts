import { useCallback, useEffect, useState } from "react";

import type { FeatureStatus } from "../config/toolPacks";
import { getFeatureStatus } from "../services/tauriBridge";

/** Knows which optional tools are installed; looks again whenever the user comes back to the window. */
export function useFeatureStatus() {
  const [status, setStatus] = useState<FeatureStatus | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const refresh = useCallback(async () => {
    setIsChecking(true);
    try {
      setStatus(await getFeatureStatus());
    } catch (err) {
      // Unknown is not the same as missing: keep every feature usable.
      console.error(err);
    } finally {
      setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);

  return { status, isChecking, refresh };
}
