import type { Equipment } from "@meetspace/shared";
import { EQUIPMENT } from "@meetspace/shared";
import { SelectField, TextField } from "../../components/ui";
import { DURATIONS, START_TIMES } from "../../lib/datetime";
import { cn } from "../../lib/cn";
import type { Filters } from "./filters";
import { EQUIPMENT_INFO } from "./equipment";

export function RoomFilters({ filters, floors, today, onChange }: {
  filters: Filters;
  floors: number[];
  today: string;
  onChange: (patch: Partial<Filters>) => void;
}) {
  const toggle = (e: Equipment) =>
    onChange({ equipment: filters.equipment.includes(e) ? filters.equipment.filter((x) => x !== e) : [...filters.equipment, e] });

  return (
    <form role="search" aria-label="Room filters" onSubmit={(e) => e.preventDefault()} className="grid gap-4 rounded-card border border-border bg-surface p-5 shadow-card sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
      <TextField label="Date" type="date" min={today} value={filters.date} onChange={(e) => e.target.value && onChange({ date: e.target.value })} />
      <SelectField label="Start" options={START_TIMES} value={filters.time} onChange={(e) => onChange({ time: e.target.value })} />
      <SelectField
        label="Duration"
        options={DURATIONS.map((d) => ({ value: String(d.value), label: d.label }))}
        value={String(filters.duration)}
        onChange={(e) => onChange({ duration: Number(e.target.value) })}
      />
      <TextField
        label="People"
        type="number"
        inputMode="numeric"
        min={1}
        max={200}
        placeholder="Any"
        value={filters.people ?? ""}
        onChange={(e) => onChange({ people: e.target.value ? Math.max(1, Math.floor(Number(e.target.value))) : undefined })}
      />
      <SelectField
        label="Floor"
        options={[{ value: "", label: "Any floor" }, ...floors.map((f) => ({ value: String(f), label: `Floor ${f}` }))]}
        value={filters.floor === undefined ? "" : String(filters.floor)}
        onChange={(e) => onChange({ floor: e.target.value === "" ? undefined : Number(e.target.value) })}
      />
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-[13px] font-semibold">Equipment</legend>
        <div className="flex flex-wrap gap-1.5">
          {EQUIPMENT.map((e) => {
            const { label, Icon } = EQUIPMENT_INFO[e];
            const on = filters.equipment.includes(e);
            return (
              <button
                key={e}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(e)}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors",
                  on ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface text-fg-muted shadow-sm hover:border-border-strong hover:text-fg",
                )}
              >
                <Icon aria-hidden className="size-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      </fieldset>
    </form>
  );
}
