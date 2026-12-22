import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Booking, Room } from "@meetspace/shared";
import { Alert, Button, Skeleton, TextField, useToast } from "../components/ui";
import { useMe } from "../features/auth/session";
import { BookingDetailsDialog } from "../features/bookings/BookingDetailsDialog";
import { BookingDialog, conflictMessage } from "../features/bookings/BookingDialog";
import { CancelDialog } from "../features/bookings/CancelDialog";
import { RescheduleDialog } from "../features/bookings/RescheduleDialog";
import { useCancelBooking, useMoveBooking, useRangeBookings } from "../features/bookings/hooks";
import { CalendarGrid } from "../features/calendar/CalendarGrid";
import { addDays, dayBounds, weekOf } from "../features/calendar/model";
import { useRooms } from "../features/rooms/useRooms";
import { ApiError } from "../lib/api";
import { cn } from "../lib/cn";
import { formatDay, formatRange, toDateInput, tzLabel, zonedToUtc } from "../lib/datetime";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { PageHeader } from "../components/layout/PageHeader";

const LEGEND = [
  { label: "Free", cls: "border border-border-strong bg-surface" },
  { label: "Your booking", cls: "bg-primary" },
  { label: "Booked", cls: "border border-border-strong bg-surface-muted" },
  { label: "Past or closed", cls: "border border-border bg-[repeating-linear-gradient(45deg,transparent,transparent_3px,var(--ms-border-strong)_3px,var(--ms-border-strong)_4px)]" },
];

export function CalendarPage() {
  useDocumentTitle("Calendar");
  const { data: me } = useMe();
  const tz = me?.timeZone ?? "UTC";
  const today = toDateInput(new Date(), tz);
  const [params, setParams] = useSearchParams();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.get("date") ?? "") ? params.get("date")! : today;
  const highlightRoomId = params.get("room") ?? undefined;
  const week = weekOf(date);
  const from = zonedToUtc(week[0]!, "00:00", tz).toISOString();
  const to = zonedToUtc(addDays(week[6]!, 1), "00:00", tz).toISOString();

  const rooms = useRooms();
  const bookings = useRangeBookings(from, to); // one request per week, so switching days is instant
  const move = useMoveBooking();
  const cancel = useCancelBooking();
  const toast = useToast();
  const [announcement, setAnnouncement] = useState("");
  const [selection, setSelection] = useState<{ room: Room; start: Date; end: Date } | null>(null);
  const [details, setDetails] = useState<Booking | null>(null);
  const [rescheduling, setRescheduling] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState<Booking | null>(null);

  const bounds = useMemo(() => dayBounds(date, tz), [date, tz]);
  const dayLabel = formatDay(bounds[0]!, tz);
  const canEdit = (b: Booking) => b.isMine || me?.role === "admin";
  const go = (d: string) => {
    const p = new URLSearchParams(params);
    p.set("date", d);
    setParams(p, { replace: true });
  };

  const handleMove = (b: Booking, room: Room, start: Date, end: Date) => {
    const when = formatRange(start, end, tz);
    move.mutate(
      { booking: b, roomId: room.id, roomName: room.name, start: start.toISOString(), end: end.toISOString() },
      {
        onSuccess: () => {
          toast({ message: `Moved "${b.title}" to ${room.name}, ${when}.` });
          setAnnouncement(`Moved ${b.title} to ${room.name}, ${when}.`);
        },
        onError: (err) => {
          const msg = err instanceof ApiError && err.code === "BOOKING_CONFLICT" ? conflictMessage(err, room.name, tz) : err.message;
          toast({ message: `Couldn't move "${b.title}". ${msg}`, tone: "danger" });
        },
      },
    );
  };

  return (
    <section aria-labelledby="page-title" className="flex flex-col gap-5">
      <PageHeader
        title="Calendar"
        description={
          <>
            Drag across free slots to book. Drag your own bookings to move them, or drag their right edge to change the end time.
            Keyboard: arrow keys to move, Enter to start and finish a selection, Escape to cancel. Times in {tz.replaceAll("_", " ")} ({tzLabel(tz, bounds[0])}).
          </>
        }
        actions={
        <>
          <Button variant="secondary" size="sm" onClick={() => go(today)} disabled={week.includes(today) && date === today}>Today</Button>
          <Button variant="ghost" size="sm" aria-label="Previous week" onClick={() => go(addDays(date, -7))} icon={<ChevronLeft aria-hidden className="size-4" />} />
          <Button variant="ghost" size="sm" aria-label="Next week" onClick={() => go(addDays(date, 7))} icon={<ChevronRight aria-hidden className="size-4" />} />
          <TextField label="Go to date" type="date" value={date} onChange={(e) => e.target.value && go(e.target.value)} className="w-40" />
        </>
        }
      />

      <nav aria-label="Days of the week">
        <ul className="grid grid-cols-7 gap-1 rounded-card border border-border bg-surface p-1.5 shadow-card">
          {week.map((d) => {
            const label = formatDay(zonedToUtc(d, "12:00", tz), tz);
            return (
              <li key={d}>
                <button
                  type="button"
                  aria-current={d === date ? "date" : undefined}
                  onClick={() => go(d)}
                  className={cn(
                    "w-full rounded-control px-2 py-2.5 text-xs font-semibold transition-colors sm:text-sm",
                    d === date ? "bg-primary text-primary-fg shadow-sm" : "text-fg-muted hover:bg-surface-muted hover:text-fg",
                    d === today && d !== date && "ring-1 ring-primary",
                  )}
                >
                  {label}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <ul className="flex flex-wrap gap-4 text-xs text-fg-muted" aria-label="Legend">
        {LEGEND.map((l) => (
          <li key={l.label} className="flex items-center gap-1.5"><span aria-hidden className={cn("inline-block size-3.5 rounded", l.cls)} />{l.label}</li>
        ))}
      </ul>

      <p aria-live="polite" className="sr-only">{announcement}</p>

      {rooms.isError || bookings.isError ? (
        <Alert tone="danger" title="Couldn't load the calendar" action={<Button size="sm" variant="secondary" onClick={() => { rooms.refetch(); bookings.refetch(); }}>Try again</Button>}>
          {(rooms.error ?? bookings.error)?.message}
        </Alert>
      ) : rooms.isPending || bookings.isPending ? (
        <Skeleton className="h-96 rounded-card" />
      ) : (
        <CalendarGrid
          key={date}
          rooms={rooms.data}
          bookings={bookings.data}
          bounds={bounds}
          now={new Date()}
          timeZone={tz}
          dayLabel={dayLabel}
          highlightRoomId={highlightRoomId}
          canEdit={canEdit}
          onSelect={(room, start, end) => setSelection({ room, start, end })}
          onMove={handleMove}
          onOpen={setDetails}
          announce={setAnnouncement}
        />
      )}

      <BookingDialog
        room={selection?.room ?? null}
        start={selection?.start ?? new Date()}
        end={selection?.end ?? new Date()}
        timeZone={tz}
        onClose={() => setSelection(null)}
        onBooked={(created, room) => {
          setSelection(null);
          const msg = `Booked ${room.name} for ${formatRange(created[0]!.start, created[0]!.end, tz)}.`;
          toast({ message: msg });
          setAnnouncement(msg);
        }}
      />
      <BookingDetailsDialog
        booking={details}
        timeZone={tz}
        canEdit={details ? canEdit(details) : false}
        onClose={() => setDetails(null)}
        onReschedule={(b) => { setDetails(null); setRescheduling(b); }}
        onCancel={(b) => { setDetails(null); setCancelling(b); }}
      />
      <RescheduleDialog
        booking={rescheduling}
        timeZone={tz}
        onClose={() => setRescheduling(null)}
        onDone={(b) => { setRescheduling(null); toast({ message: `Moved "${b.title}" to ${formatRange(b.start, b.end, tz)}.` }); }}
      />
      <CancelDialog
        booking={cancelling}
        timeZone={tz}
        onClose={() => setCancelling(null)}
        onConfirm={(series) => {
          const b = cancelling!;
          setCancelling(null);
          cancel.mutate({ booking: b, series }, {
            onSuccess: () => toast({ message: `Cancelled "${b.title}".`, tone: "info" }),
            onError: (err) => toast({ message: `Couldn't cancel: ${err.message}`, tone: "danger" }),
          });
        }}
      />
    </section>
  );
}
