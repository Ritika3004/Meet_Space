import { CheckCircle2, Users, Wrench, XCircle } from "lucide-react";
import { Link } from "react-router";
import type { Room } from "@meetspace/shared";
import { Badge, Button, Card } from "../../components/ui";
import { EquipmentList } from "./equipment";

function Status({ room }: { room: Room }) {
  if (room.blocked) return <Badge tone="warning" icon={<Wrench aria-hidden className="size-3" />}>Maintenance</Badge>;
  if (room.available === false) return <Badge tone="danger" icon={<XCircle aria-hidden className="size-3" />}>Busy</Badge>;
  return <Badge tone="success" icon={<CheckCircle2 aria-hidden className="size-3" />}>Free</Badge>;
}

export function RoomCard({ room, onBook, bookDisabledReason, calendarHref }: {
  room: Room;
  onBook: (room: Room) => void;
  /** Why booking is impossible right now (e.g. a past time), shown instead of the button. */
  bookDisabledReason?: string;
  calendarHref: string;
}) {
  const headingId = `room-${room.id}`;
  const canBook = room.available === true && !room.blocked && !bookDisabledReason;
  return (
    <Card className="flex flex-col gap-3" aria-labelledby={headingId} role="article">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 id={headingId} className="text-base font-semibold">{room.name}</h3>
          <p className="flex items-center gap-1 text-sm text-fg-muted">
            Floor {room.floor} · <Users aria-hidden className="size-4" /> <span>Fits {room.capacity}</span>
          </p>
        </div>
        <Status room={room} />
      </div>
      <EquipmentList equipment={room.equipment} />
      <div className="mt-auto flex items-center gap-2 pt-2">
        {canBook ? (
          <Button size="sm" onClick={() => onBook(room)} aria-label={`Book ${room.name}`}>Book</Button>
        ) : (
          <p className="text-sm text-fg-muted">
            {room.blocked ? "Closed for maintenance." : bookDisabledReason ?? "Booked at this time."}
          </p>
        )}
        {!room.blocked && (
          <Link to={calendarHref} className="ml-auto text-sm font-medium text-primary hover:underline">
            View calendar<span className="sr-only"> for {room.name}</span>
          </Link>
        )}
      </div>
    </Card>
  );
}
