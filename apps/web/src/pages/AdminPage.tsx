import { useMemo, useState } from "react";
import { BarChart3, Clock, Pencil, Plus, Trash2, Trophy, Wrench, type LucideIcon } from "lucide-react";
import { PageHeader } from "../components/layout/PageHeader";
import type { Room } from "@meetspace/shared";
import { Alert, Badge, Button, Card, Modal, SelectField, Skeleton, useToast } from "../components/ui";
import { useMe } from "../features/auth/session";
import { BarChart } from "../features/admin/BarChart";
import { RoomFormDialog } from "../features/admin/RoomFormDialog";
import { useDeleteRoom, useUpdateRoom, useUsage } from "../features/admin/hooks";
import { addDays, weekOf } from "../features/calendar/model";
import { EquipmentList } from "../features/rooms/equipment";
import { roomColor } from "../features/rooms/RoomCard";
import { useRooms } from "../features/rooms/useRooms";
import { ApiError } from "../lib/api";
import { toDateInput, zonedToUtc } from "../lib/datetime";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const RANGES = [
  { value: "this-week", label: "This week" },
  { value: "last-week", label: "Last week" },
  { value: "last-4-weeks", label: "Last 4 weeks" },
] as const;
type RangeKey = (typeof RANGES)[number]["value"];

function rangeFor(key: RangeKey, tz: string) {
  const monday = weekOf(toDateInput(new Date(), tz))[0]!;
  const [a, b] = key === "this-week" ? [monday, addDays(monday, 7)] : key === "last-week" ? [addDays(monday, -7), monday] : [addDays(monday, -21), addDays(monday, 7)];
  return { from: zonedToUtc(a, "00:00", tz).toISOString(), to: zonedToUtc(b, "00:00", tz).toISOString() };
}

const hours = (h: number) => `${Number.isInteger(h) ? h : h.toFixed(1)} h`;
const percent = (p: number) => `${Math.round(p * 100)}%`;

function Stat({ label, value, hint, Icon }: { label: string; value: string; hint?: string; Icon: LucideIcon }) {
  return (
    <Card className="flex items-start gap-4">
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><Icon className="size-5" /></span>
      <div>
        <p className="text-[13px] font-medium text-fg-muted">{label}</p>
        <p className="mt-0.5 text-2xl font-bold tabular-nums tracking-tight">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-fg-muted">{hint}</p>}
      </div>
    </Card>
  );
}

export function AdminPage() {
  useDocumentTitle("Admin");
  const { data: me } = useMe();
  const tz = me?.timeZone ?? "UTC";
  const rooms = useRooms();
  const toast = useToast();
  const update = useUpdateRoom();
  const del = useDeleteRoom();
  const [editing, setEditing] = useState<Room | "new" | null>(null);
  const [deleting, setDeleting] = useState<Room | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [range, setRange] = useState<RangeKey>("this-week");
  const { from, to } = useMemo(() => rangeFor(range, tz), [range, tz]);
  const usage = useUsage(from, to);

  const toggleBlocked = (r: Room) =>
    update.mutate(
      { id: r.id, blocked: !r.blocked },
      {
        onSuccess: (u) => toast({ message: u.blocked ? `${u.name} is closed for maintenance.` : `${u.name} is open for bookings again.`, tone: "info" }),
        onError: (err) => toast({ message: err.message, tone: "danger" }),
      },
    );

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteError(null);
    try {
      await del.mutateAsync(deleting.id);
      toast({ message: `Deleted ${deleting.name}.`, tone: "info" });
      setDeleting(null);
    } catch (err) {
      setDeleteError(err instanceof ApiError ? err.message : "Something went wrong.");
    }
  };

  const stats = usage.data;
  const totalHours = stats?.rooms.reduce((s, r) => s + r.bookedHours, 0) ?? 0;
  const busiest = stats?.rooms.reduce<(typeof stats.rooms)[number] | null>((m, r) => (r.bookedHours > (m?.bookedHours ?? 0) ? r : m), null);
  const avg = stats?.rooms.length ? stats.rooms.reduce((s, r) => s + r.utilization, 0) / stats.rooms.length : 0;
  const maxDay = Math.max(1, ...(stats?.byWeekday.map((d) => d.bookedHours) ?? [0]));
  const dayTicks = [0, Math.ceil(maxDay / 2), Math.ceil(maxDay)];

  return (
    <div className="flex flex-col gap-10">
      <section aria-labelledby="page-title" className="flex flex-col gap-4">
        <PageHeader
          title="Admin"
          description="Manage rooms and see how they're used."
          actions={<Button icon={<Plus aria-hidden className="size-4" />} onClick={() => setEditing("new")}>Add room</Button>}
        />

        {rooms.isError ? (
          <Alert tone="danger" title="Couldn't load rooms">{rooms.error.message}</Alert>
        ) : rooms.isPending ? (
          <Skeleton className="h-64" />
        ) : (
          <div className="overflow-x-auto rounded-card border border-border bg-surface shadow-card">
            <table className="w-full text-sm">
              <caption className="sr-only">Rooms</caption>
              <thead className="bg-surface-muted text-left text-xs uppercase tracking-wider text-fg-muted">
                <tr>
                  {["Room", "Floor", "Capacity", "Equipment", "Status"].map((h) => <th key={h} scope="col" className="px-5 py-3 font-semibold">{h}</th>)}
                  <th scope="col" className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rooms.data.map((r) => (
                  <tr key={r.id} className="border-t border-border transition-colors hover:bg-surface-muted/50">
                    <th scope="row" className="px-5 py-3 text-left font-semibold"><span className="flex items-center gap-3"><span aria-hidden className={`grid size-8 place-items-center rounded-lg text-sm font-bold text-white ${roomColor(r.name)}`}>{r.name[0]}</span>{r.name}</span></th>
                    <td className="px-5 py-3 tabular-nums">{r.floor}</td>
                    <td className="px-5 py-3 tabular-nums">{r.capacity}</td>
                    <td className="px-5 py-3"><EquipmentList equipment={r.equipment} /></td>
                    <td className="px-5 py-3">{r.blocked ? <Badge tone="warning" icon={<Wrench aria-hidden className="size-3" />}>Maintenance</Badge> : <Badge tone="success">Open</Badge>}</td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="ghost" icon={<Pencil aria-hidden className="size-4" />} onClick={() => setEditing(r)} aria-label={`Edit ${r.name}`}>Edit</Button>
                        <Button size="sm" variant="secondary" onClick={() => toggleBlocked(r)} aria-label={r.blocked ? `Reopen ${r.name}` : `Close ${r.name} for maintenance`}>
                          {r.blocked ? "Reopen" : "Close"}
                        </Button>
                        <Button size="sm" variant="ghost" className="text-danger" icon={<Trash2 aria-hidden className="size-4" />} onClick={() => { setDeleteError(null); setDeleting(r); }} aria-label={`Delete ${r.name}`} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="usage-title" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="usage-title" className="text-xl font-bold tracking-tight">Room usage</h2>
            <p className="mt-1 text-sm text-fg-muted">
              Share of working hours booked (Mon–Fri, 9:00–18:00 office time{stats ? `, ${stats.timeZone.replaceAll("_", " ")}` : ""}).
            </p>
          </div>
          <SelectField label="Period" options={RANGES.map((r) => ({ value: r.value, label: r.label }))} value={range} onChange={(e) => setRange(e.target.value as RangeKey)} className="w-44" />
        </div>

        {usage.isError ? (
          <Alert tone="danger" title="Couldn't load usage">{usage.error.message}</Alert>
        ) : !stats ? (
          <Skeleton className="h-72" />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <Stat Icon={Clock} label="Hours booked" value={hours(Math.round(totalHours * 10) / 10)} hint={`across ${stats.rooms.length} rooms`} />
              <Stat Icon={BarChart3} label="Average utilisation" value={percent(avg)} hint={`of ${stats.workingHoursPerRoom} working hours per room`} />
              <Stat Icon={Trophy} label="Busiest room" value={busiest?.roomName ?? "—"} hint={busiest ? `${hours(busiest.bookedHours)} · ${percent(busiest.utilization)}` : "No bookings yet"} />
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <BarChart
                  title="Utilisation by room"
                  data={stats.rooms.map((r) => ({ key: r.roomId, label: r.roomName, value: r.utilization, detail: `${percent(r.utilization)} (${hours(r.bookedHours)} booked)` }))}
                  max={1}
                  ticks={[0, 0.25, 0.5, 0.75, 1]}
                  format={percent}
                />
              </Card>
              <Card>
                <BarChart
                  title="Hours booked by weekday"
                  data={stats.byWeekday.map((d) => ({ key: String(d.weekday), label: d.label, value: d.bookedHours, detail: hours(d.bookedHours) }))}
                  max={dayTicks[2]!}
                  ticks={dayTicks}
                  format={hours}
                />
              </Card>
            </div>
          </>
        )}
      </section>

      <RoomFormDialog
        room={editing}
        onClose={() => setEditing(null)}
        onSaved={(r, created) => {
          setEditing(null);
          toast({ message: created ? `Added ${r.name}.` : `Saved ${r.name}.` });
        }}
      />
      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={deleting ? `Delete ${deleting.name}?` : ""}
        description="This removes the room for everyone. Past bookings in it are deleted too."
        footer={
          deleteError && deleting && !deleting.blocked ? (
            <>
              <Button variant="secondary" onClick={() => setDeleting(null)}>Keep room</Button>
              <Button onClick={() => { toggleBlocked(deleting); setDeleting(null); }}>Close for maintenance instead</Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setDeleting(null)}>Keep room</Button>
              <Button variant="danger" loading={del.isPending} onClick={confirmDelete}>Delete room</Button>
            </>
          )
        }
      >
        {deleteError && <Alert tone="danger" title="Can't delete this room">{deleteError}</Alert>}
      </Modal>
    </div>
  );
}
