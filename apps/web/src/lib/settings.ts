import { useCallback, useState } from "react";
import { normalizeSettings, type ViewerSettings } from "@tvtube/core";

const KEY = "tvtube:settings";

function read(): ViewerSettings {
  try {
    return normalizeSettings(JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch {
    return normalizeSettings(null);
  }
}

/** Viewer settings, kept in localStorage so they survive reloads. */
export function useViewerSettings() {
  const [settings, setSettings] = useState(read);
  const update = useCallback((fn: (s: ViewerSettings) => ViewerSettings) => {
    setSettings((prev) => {
      const next = normalizeSettings(fn(prev));
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        // Private mode / storage full: keep the setting for this visit only.
      }
      return next;
    });
  }, []);
  return [settings, update] as const;
}
