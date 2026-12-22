import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { CalendarX2, Repeat, Users } from "lucide-react";
import type { Booking } from "@meetspace/shared";
import { Alert, Badge, Button, Card, Skeleton, useToast } from "../components/ui";
import { useMe } from "../features/auth/session";
import { CancelDialog } from "../features/bookings/CancelDialog";
import { RescheduleDialog } from "../features/bookings/RescheduleDialog";
import { useCancelBooking, useCreateBooking, useMyBookings, type Scope } from "../features/bookings/hooks";
import { cn } from "../lib/cn";
import { formatDay, formatRange, formatTime, toDateInput } from "../lib/datetime";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { PageHeader } from "../components/layout/PageHeader";
import { roomColor } from "../features/rooms/RoomCard";

function groupByDay(bookings: Booking[], tz: string) {
  const groups = new Map<string, Booking[]>();
  for (const b of bookings) {
    const key = toDateInput(b.start, tz);
    groups.set(key, [...(groups.get(key) ?? []), b]);
  }
  return [...groups.entries()];
}

export function MyBookingsPage() {
  useDocumentTitle("My bookings");
  const { data: me } = useMe();
  const tz = me?.timeZone ?? "UTC";
  const [params, setParams] = useSearchParams();
  const scope: Scope = params.get("tab") === "past" ? "past" : "upcoming";
  const list = useMyBookings(scope);
  const cancel = useCancelBooking();
  const recreate = useCreateBooking();
  const toast = useToast();
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const [moving, setMoving] = useState<Booking | null>(null);
  const groups = useMemo(() => groupByDay(list.data ?? [], tz), [list.data, tz]);
  const now = Date.now();

  const confirmCancel = (series: boolean) => {
    const b = cancelling!;
    setCancelling(null);
    cancel.mutate(
      { booking: b, series },
      {
        onSuccess: () =>
          toast({
            message: series ? `Cancelled "${b.title}" and later weeks.` : `Cancelled "${b.title}".`,
            tone: "info",
            // Undo re-books the same slot; it can fail if someone grabbed the room meanwhile.
            action: series ? undefined : {
              label: "Undo",
              onClick: () =>
                recreate.mutate(
                  { roomId: b.roomId, title: b.title!, description: b.description ?? undefined, attendees: b.attendees!, start: b.start, end: b.end, repeatWeeks: 0 },
                  {
                    onSuccess: () => toast({ message: `Restored "${b.title}".` }),
                    onError: (err) => toast({ message: `Couldn't restore: ${err.message}`, tone: "danger" }),
                  },
                ),
            },
          }),
        onError: (err) => toast({ message: `Couldn't cancel: ${err.message}`, tone: "danger" }),
      },
    );
  };

  const tabs: { id: Scope; label: string }[] = [{ id: "upcoming", label: "Upcoming" }, { id: "past", label: "Past" }];

  return (
    <section aria-labelledby="page-title" className="flex flex-col gap-6">
      <PageHeader
        title="My bookings"
        description={<>Times are in {tz.replaceAll("_", " ")}.</>}
        actions={
        <div className="inline-flex rounded-control border border-border bg-surface p-1 shadow-sm" role="group" aria-label="Show bookings">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={scope === t.id}
              onClick={() => setParams(t.id === "past" ? { tab: "past" } : {}, { replace: true })}
              className={cn("rounded-[0.45rem] px-4 py-1.5 text-sm font-semibold transition-colors", scope === t.id ? "bg-primary text-primary-fg shadow-sm" : "text-fg-muted hover:text-fg")}
            >
              {t.label}
            </button>
          ))}
        </div>
        }
      />

      {list.isError ? (
        <Alert tone="danger" title="Couldn't load your bookings" action={<Button size="sm" variant="secondary" onClick={() => list.refetch()}>Try again</Button>}>
          {list.error.message}
        </Alert>
      ) : list.isPending ? (
        <div className="flex flex-col gap-3" aria-hidden>{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-20" />)}</div>
      ) : groups.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 py-10 text-center">
          <CalendarX2 aria-hidden className="size-8 text-fg-muted" />
          <p className="font-medium">{scope === "upcoming" ? "No upcoming bookings" : "No past bookings yet"}</p>
          {scope === "upcoming" && <Link to="/" className="text-sm font-semibold text-primary hover:underline">Find a room</Link>}
        </Card>
      ) : (
        groups.map(([day, items]) => (
          <section key={day} aria-labelledby={`day-${day}`} className="grid gap-3 sm:grid-cols-[4.5rem_1fr] sm:gap-5">
            <h2 id={`day-${day}`} className="sm:pt-1">
              <span className="sr-only">{formatDay(items[0]!.start, tz)}</span>
              <span aria-hidden className="flex w-16 flex-col items-center rounded-card border border-border bg-surface py-2 shadow-card">
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary">{formatDay(items[0]!.start, tz).split(",")[0]}</span>
                <span className="text-2xl font-bold leading-none tabular-nums">{Number(day.slice(8, 10))}</span>
                <span className="text-[11px] font-medium text-fg-muted">{formatDay(items[0]!.start, tz).split(" ")[1]}</span>
              </span>
            </h2>
            <ul className="flex flex-col gap-2.5">
              {items.map((b) => {
                const live = new Date(b.start).getTime() <= now && new Date(b.end).getTime() > now;
                return (
                  <li key={b.id}>
                    <Card className="relative flex flex-wrap items-center gap-x-6 gap-y-2 overflow-hidden p-4 pl-5 transition-shadow hover:shadow-raised">
                      <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1.5", roomColor(b.roomName))} />
                      <p className="w-44 shrink-0 text-[15px] font-semibold tabular-nums">
                        {formatTime(b.start, tz)} – {formatTime(b.end, tz)}
                      </p>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 font-medium">
                          {b.title}
                          {live && <Badge tone="success">Now</Badge>}
                          {b.seriesId && <Badge tone="info" icon={<Repeat aria-hidden className="size-3" />}>Weekly</Badge>}
                        </p>
                        <p className="flex items-center gap-1 text-sm text-fg-muted">
                          {b.roomName} · <Users aria-hidden className="size-3.5" /> {b.attendees}
                        </p>
                      </div>
                      {scope === "upcoming" && (
                        <div className="flex gap-2">
                          <Button size="sm" variant="secondary" onClick={() => setMoving(b)} aria-label={`Reschedule ${b.title}, ${formatRange(b.start, b.end, tz)}`}>
                            Reschedule
                          </Button>
                          <Button size="sm" variant="ghost" className="text-danger" onClick={() => setCancelling(b)} aria-label={`Cancel ${b.title}, ${formatRange(b.start, b.end, tz)}`}>
                            Cancel
                          </Button>
                        </div>
                      )}
                    </Card>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}

      <CancelDialog booking={cancelling} timeZone={tz} onClose={() => setCancelling(null)} onConfirm={confirmCancel} />
      <RescheduleDialog
        booking={moving}
        timeZone={tz}
        onClose={() => setMoving(null)}
        onDone={(b) => {
          setMoving(null);
          toast({ message: `Moved "${b.title}" to ${formatRange(b.start, b.end, tz)}.` });
        }}
      />
    </section>
  );
}
