import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { SearchX } from "lucide-react";
import { floorToSlot, type Booking, type Room } from "@meetspace/shared";
import { Alert, Button, Card, Skeleton, useToast } from "../components/ui";
import { useMe } from "../features/auth/session";
import { BookingDialog } from "../features/bookings/BookingDialog";
import { RoomCard } from "../features/rooms/RoomCard";
import { RoomFilters } from "../features/rooms/RoomFilters";
import { useRoomFilters } from "../features/rooms/filters";
import { useRooms } from "../features/rooms/useRooms";
import { formatRange, toDateInput, tzLabel } from "../lib/datetime";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { PageHeader } from "../components/layout/PageHeader";

function greeting(timeZone: string) {
  const h = Number(new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hourCycle: "h23" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export function FindRoomPage() {
  useDocumentTitle("Find a room");
  const { data: me } = useMe();
  const tz = me?.timeZone ?? "UTC";
  const { filters, start, end, update, clear } = useRoomFilters(tz);
  const toast = useToast();
  const navigate = useNavigate();
  const [booking, setBooking] = useState<Room | null>(null);

  const rooms = useRooms({ from: start.toISOString(), to: end.toISOString(), capacity: filters.people, equipment: filters.equipment, floor: filters.floor });
  const allRooms = useRooms();
  const floors = useMemo(() => [...new Set((allRooms.data ?? []).map((r) => r.floor))].sort((a, b) => a - b), [allRooms.data]);

  const isPast = start < floorToSlot(new Date());
  // Free rooms first, then busy, then closed; keep floor/name order inside each group.
  const sorted = useMemo(() => {
    const rank = (r: Room) => (r.blocked ? 2 : r.available ? 0 : 1);
    return [...(rooms.data ?? [])].sort((a, b) => rank(a) - rank(b));
  }, [rooms.data]);
  const freeCount = sorted.filter((r) => r.available && !r.blocked).length;
  const hasExtraFilters = Boolean(filters.people || filters.equipment.length || filters.floor !== undefined);

  const onBooked = (created: Booking[], room: Room) => {
    setBooking(null);
    const first = created[0]!;
    const extra = created.length > 1 ? ` (+${created.length - 1} more weeks)` : "";
    toast({
      message: `Booked ${room.name} for ${formatRange(first.start, first.end, tz)}${extra}.`,
      action: { label: "View", onClick: () => navigate("/bookings") },
    });
  };

  return (
    <section aria-labelledby="page-title" className="flex flex-col gap-6">
      <PageHeader
        eyebrow={`${greeting(tz)}, ${me?.name.split(" ")[0] ?? "there"}`}
        title="Find a room"
        description={<>Pick a time and what you need. Times are in {tz.replaceAll("_", " ")} ({tzLabel(tz, start)}).</>}
      />

      <RoomFilters filters={filters} floors={floors} today={toDateInput(new Date(), tz)} onChange={update} />

      {isPast && <Alert tone="warning" title="That time has already passed">Choose a later start time to book.</Alert>}

      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold" aria-live="polite">
            {rooms.isPending ? "Looking for rooms…" : `${freeCount} of ${sorted.length} rooms free`}
            <span className="sr-only">, {formatRange(start, end, tz)}</span>
          </h2>
          <p aria-hidden className="rounded-full bg-primary-soft px-3 py-1 text-[13px] font-semibold text-primary">{formatRange(start, end, tz)}</p>
        </div>

        {rooms.isError ? (
          <Alert tone="danger" title="Couldn't load rooms" className="mt-4" action={<Button size="sm" variant="secondary" onClick={() => rooms.refetch()}>Try again</Button>}>
            {rooms.error.message}
          </Alert>
        ) : rooms.isPending ? (
          <div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-hidden>
            {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-48 rounded-card" />)}
          </div>
        ) : sorted.length === 0 ? (
          <Card className="mt-4 flex flex-col items-center gap-3 py-10 text-center">
            <SearchX aria-hidden className="size-8 text-fg-muted" />
            <p className="font-medium">No rooms match these filters</p>
            <p className="text-sm text-fg-muted">Try fewer people, less equipment or any floor.</p>
            {hasExtraFilters && <Button variant="secondary" size="sm" onClick={clear}>Clear filters</Button>}
          </Card>
        ) : (
          <ul className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-busy={rooms.isFetching}>
            {sorted.map((room) => (
              <li key={room.id}>
                  <RoomCard
                    room={room}
                    onBook={setBooking}
                    bookDisabledReason={isPast ? "This time has passed." : undefined}
                    calendarHref={`/calendar?room=${room.id}&date=${filters.date}`}
                  />
              </li>
            ))}
          </ul>
        )}
      </div>

      <BookingDialog room={booking} start={start} end={end} timeZone={tz} defaultAttendees={filters.people} onClose={() => setBooking(null)} onBooked={onBooked} />
    </section>
  );
}
