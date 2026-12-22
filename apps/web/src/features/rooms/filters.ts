import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { EQUIPMENT, type Equipment } from "@meetspace/shared";
import { DURATIONS, START_TIMES, nextStart, zonedToUtc } from "../../lib/datetime";

export interface Filters { date: string; time: string; duration: number; people?: number; equipment: Equipment[]; floor?: number }

const positiveInt = (v: string | null) => {
  const n = Number(v);
  return v && Number.isInteger(n) && n > 0 ? n : undefined;
};

/** Filters live in the URL, so results can be shared, bookmarked, and restored with the Back button. */
export function useRoomFilters(timeZone: string) {
  const [params, setParams] = useSearchParams();
  const filters = useMemo<Filters>(() => {
    const def = nextStart(new Date(), timeZone);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(params.get("date") ?? "") ? params.get("date")! : def.date;
    const time = START_TIMES.some((t) => t.value === params.get("time")) ? params.get("time")! : def.time;
    const duration = DURATIONS.find((d) => d.value === Number(params.get("dur")))?.value ?? 60;
    const equipment = (params.get("eq") ?? "").split(",").filter((e): e is Equipment => (EQUIPMENT as readonly string[]).includes(e));
    const floorRaw = params.get("floor");
    const floor = floorRaw !== null && floorRaw !== "" && Number.isInteger(Number(floorRaw)) ? Number(floorRaw) : undefined;
    return { date, time, duration, people: positiveInt(params.get("people")), equipment, floor };
  }, [params, timeZone]);

  const start = zonedToUtc(filters.date, filters.time, timeZone);
  const end = new Date(start.getTime() + filters.duration * 60_000);

  const update = (patch: Partial<Filters>) => {
    const next = { ...filters, ...patch };
    const p = new URLSearchParams();
    p.set("date", next.date);
    p.set("time", next.time);
    p.set("dur", String(next.duration));
    if (next.people) p.set("people", String(next.people));
    if (next.equipment.length) p.set("eq", next.equipment.join(","));
    if (next.floor !== undefined) p.set("floor", String(next.floor));
    setParams(p, { replace: true });
  };

  const clear = () => {
    const p = new URLSearchParams({ date: filters.date, time: filters.time, dur: String(filters.duration) });
    setParams(p, { replace: true });
  };

  return { filters, start, end, update, clear };
}
