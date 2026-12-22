import { CheckCircle2, Layers, Users, Wrench, XCircle } from "lucide-react";
import { Link } from "react-router";
import type { Room } from "@meetspace/shared";
import { Badge, Button } from "../../components/ui";
import { cn } from "../../lib/cn";
import { EQUIPMENT_INFO } from "./equipment";

/** Decorative room badge colour: follows the room (stable hash of its name), never its position in the list. */
const AVATAR = ["bg-indigo-600", "bg-violet-600", "bg-sky-700", "bg-emerald-700", "bg-rose-600", "bg-amber-700", "bg-teal-700", "bg-fuchsia-700"];
export const roomColor = (name: string) => AVATAR[[...name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % AVATAR.length]!;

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
    <div
      role="article"
      aria-labelledby={headingId}
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-card border border-border bg-surface shadow-card transition-shadow",
        canBook && "hover:shadow-raised",
      )}
    >
      <div className="flex items-start gap-3 p-5">
        <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-xl text-lg font-bold text-white shadow-sm", roomColor(room.name))}>
          {room.name[0]}
        </span>
        <div className="min-w-0 flex-1">
          <h3 id={headingId} className="truncate text-base font-semibold">{room.name}</h3>
          <p className="mt-0.5 flex items-center gap-3 text-[13px] text-fg-muted">
            <span className="flex items-center gap-1"><Layers aria-hidden className="size-3.5" />Floor {room.floor}</span>
            <span className="flex items-center gap-1"><Users aria-hidden className="size-3.5" />Fits {room.capacity}</span>
          </p>
        </div>
        <Status room={room} />
      </div>

      <div className="px-5 pb-5">
        {room.equipment.length ? (
          <ul className="flex flex-wrap gap-1.5" aria-label="Equipment">
            {room.equipment.map((e) => {
              const { label, Icon } = EQUIPMENT_INFO[e];
              return (
                <li key={e} className="flex items-center gap-1 rounded-full border border-border bg-surface-muted px-2.5 py-1 text-xs font-medium text-fg-muted">
                  <Icon aria-hidden className="size-3.5" />
                  {label}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-xs text-fg-muted">No equipment</p>
        )}
      </div>

      <div className="mt-auto flex items-center gap-2 border-t border-border bg-surface-muted/60 px-5 py-3">
        {canBook ? (
          <Button size="sm" onClick={() => onBook(room)} aria-label={`Book ${room.name}`}>Book</Button>
        ) : (
          <p className="text-[13px] text-fg-muted">{room.blocked ? "Closed for maintenance." : bookDisabledReason ?? "Booked at this time."}</p>
        )}
        {!room.blocked && (
          <Link to={calendarHref} className="ml-auto rounded-control px-1 text-[13px] font-semibold text-primary hover:underline">
            View calendar<span className="sr-only"> for {room.name}</span>
          </Link>
        )}
      </div>
    </div>
  );
}
