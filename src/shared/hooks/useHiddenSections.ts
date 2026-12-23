import { useState } from "react";

import { NAV_ITEMS, type NavSection } from "../config/navigation";

const STORAGE_KEY = "omnisave.hiddenSections";

/** Stores what is hidden, not what is shown, so features added later appear by themselves. */
function read(): NavSection[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    // Settings can never be hidden: it is the only way to bring the others back.
    return Array.isArray(saved) ? NAV_ITEMS.map((i) => i.id).filter((id) => id !== "settings" && saved.includes(id)) : [];
  } catch {
    return [];
  }
}

export function useHiddenSections() {
  const [hidden, setHidden] = useState(read);

  const setVisible = (ids: NavSection[], visible: boolean) => {
    const next = visible ? hidden.filter((id) => !ids.includes(id)) : [...new Set([...hidden, ...ids])];
    setHidden(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage can be full or blocked; the choice then lasts until the app closes.
    }
  };

  return { hidden, setVisible };
}
