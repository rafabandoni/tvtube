import { useEffect, useState } from "react";
import { CHANNELS, ChannelSchedule, dayIndexAt, dayStart, type ChannelConfig } from "@tvtube/core";
import { loadCatalog, loadGrade, type Loaded } from "./catalog";

/** How often to look for grades that are not published yet. */
const CHECK_MS = 60_000;
/** Minimum time between two attempts at the same missing grade. */
const RETRY_MS = 10 * 60_000;
/** Load the catalog as a fallback when tomorrow's grade is this close and still missing. */
const FALLBACK_AHEAD_MS = 60 * 60_000;

interface ChannelState {
  schedule: ChannelSchedule;
  tries: Map<number, number>;
  catalog?: Promise<void>;
  published: boolean;
}

/**
 * Keeps every channel's schedule loaded: today's and tomorrow's frozen grades
 * (tomorrow's is published every evening at ~21h), and the catalog as a
 * fallback for any day without a grade. Schedules are updated in place; the
 * app re-reads them every second.
 */
export function useSchedules(clock: () => number, onClockOffset: (offset: number) => void) {
  const [schedules, setSchedules] = useState<ReadonlyMap<string, ChannelSchedule>>(new Map());
  const [errors, setErrors] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    const states = new Map<string, ChannelState>();

    const seen = <T,>(loaded: Loaded<T>): T => {
      if (loaded.clockOffset) onClockOffset(loaded.clockOffset);
      return loaded.data;
    };

    const publish = (c: ChannelConfig, st: ChannelState) => {
      if (cancelled || st.published) return;
      st.published = true;
      setSchedules((m) => new Map(m).set(c.id, st.schedule));
    };

    const ensureCatalog = (c: ChannelConfig, st: ChannelState) => {
      st.catalog ??= loadCatalog(c.id).then(
        (loaded) => {
          st.schedule.setCatalog(seen(loaded).videos);
          publish(c, st);
        },
        (e: Error) => {
          console.warn(c.id, e.message);
          st.catalog = undefined;
          if (!st.published && !cancelled) setErrors((s) => new Set(s).add(c.id));
        },
      );
      return st.catalog;
    };

    const ensureGrade = async (c: ChannelConfig, st: ChannelState, day: number): Promise<boolean> => {
      if (st.schedule.hasGrade(day)) return true;
      const last = st.tries.get(day);
      if (last !== undefined && Date.now() - last < RETRY_MS) return false;
      st.tries.set(day, Date.now());
      try {
        st.schedule.addGrade(seen(await loadGrade(c.id, day)));
        return true;
      } catch {
        return false;
      }
    };

    const refresh = async (c: ChannelConfig) => {
      let st = states.get(c.id);
      if (!st) states.set(c.id, (st = { schedule: new ChannelSchedule(c), tries: new Map(), published: false }));
      const now = clock();
      const today = dayIndexAt(now);
      const [hasToday, hasTomorrow] = await Promise.all([
        ensureGrade(c, st, today),
        ensureGrade(c, st, today + 1),
      ]);
      if (cancelled) return;
      if (hasToday) publish(c, st);
      const tomorrowSoon = dayStart(today + 1) - now < FALLBACK_AHEAD_MS;
      if (!st.schedule.hasCatalog() && (!hasToday || (!hasTomorrow && tomorrowSoon))) await ensureCatalog(c, st);
    };

    const tick = () => {
      for (const c of CHANNELS) refresh(c).catch((e) => console.warn(c.id, e));
    };
    tick();
    const id = window.setInterval(tick, CHECK_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [clock, onClockOffset]);

  return { schedules, errors };
}
