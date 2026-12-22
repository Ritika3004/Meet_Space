import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import type { Booking, Room } from "@meetspace/shared";
import { cn } from "../../lib/cn";
import { formatTime } from "../../lib/datetime";
import { blockedSlots, canPlace, clampSelection, MAX_SLOTS, SLOT_COUNT, spanOf, type Span } from "./model";

const TEMPLATE = `minmax(8rem, 10rem) repeat(${SLOT_COUNT}, minmax(1.75rem, 1fr))`;

type Drag =
  | { kind: "select"; r: number; anchor: number; span: Span }
  | { kind: "move" | "resize"; booking: Booking; fromR: number; r: number; grab: number; len: number; span: Span; valid: boolean; moved: boolean }
  | { kind: "click"; booking: Booking };

export interface CalendarGridProps {
  rooms: Room[];
  bookings: Booking[];
  bounds: Date[];
  now: Date;
  timeZone: string;
  dayLabel: string;
  highlightRoomId?: string;
  canEdit: (b: Booking) => boolean;
  onSelect: (room: Room, start: Date, end: Date) => void;
  onMove: (b: Booking, room: Room, start: Date, end: Date) => void;
  onOpen: (b: Booking) => void;
  announce: (msg: string) => void;
}

/** Finds the slot under the pointer (works across rows, so bookings can move between rooms). */
function hit(x: number, y: number): { r: number; c: number } | null {
  const el = (document.elementFromPoint?.(x, y) as HTMLElement | null)?.closest?.("[data-c]") as HTMLElement | null;
  return el ? { r: Number(el.dataset.r), c: Number(el.dataset.c) } : null;
}

export function CalendarGrid(props: CalendarGridProps) {
  const { rooms, bookings, bounds, now, timeZone, dayLabel, highlightRoomId, canEdit, onSelect, onMove, onOpen, announce } = props;
  const gridRef = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState<{ r: number; c: number }>(() => ({ r: Math.max(0, rooms.findIndex((x) => x.id === highlightRoomId)), c: 0 }));
  const [kbSel, setKbSel] = useState<{ r: number; anchor: number; span: Span } | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef(drag);
  dragRef.current = drag;

  const byRoom = useMemo(() => {
    const m = new Map<string, { b: Booking; span: Span }[]>();
    for (const b of bookings) {
      const span = spanOf(b.start, b.end, bounds);
      if (span) m.set(b.roomId, [...(m.get(b.roomId) ?? []), { b, span }]);
    }
    return m;
  }, [bookings, bounds]);

  const blockedFor = (r: number, ignoreId?: string): boolean[] => {
    const room = rooms[r];
    if (!room || room.blocked) return new Array(SLOT_COUNT).fill(true);
    return blockedSlots((byRoom.get(room.id) ?? []).map((x) => x.b), bounds, now, ignoreId);
  };
  const bookingAt = (r: number, c: number) => (byRoom.get(rooms[r]?.id ?? "") ?? []).find((x) => c >= x.span.start && c < x.span.end);
  const rangeText = (span: Span) => `${formatTime(bounds[span.start]!, timeZone)} to ${formatTime(bounds[span.end]!, timeZone)}`;

  // Roving tabindex: only one cell is tabbable; arrow keys move DOM focus right after the re-render.
  const moveFocus = useRef(false);
  const focusCell = (r: number, c: number) => {
    moveFocus.current = true;
    setFocus({ r, c });
  };
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    gridRef.current?.querySelector<HTMLElement>(`[data-r="${focus.r}"][data-c="${focus.c}"]`)?.focus();
  }, [focus]);

  // Scroll a highlighted room into view on first render.
  useEffect(() => {
    if (highlightRoomId) gridRef.current?.querySelector(`[data-room-row="${highlightRoomId}"]`)?.scrollIntoView?.({ block: "nearest" });
  }, [highlightRoomId]);

  // ---------- pointer ----------
  useEffect(() => {
    if (!drag || drag.kind === "click") return;
    const move = (e: PointerEvent) => {
      const d = dragRef.current;
      const h = hit(e.clientX, e.clientY);
      if (!d || !h || d.kind === "click") return;
      if (d.kind === "select") {
        if (h.r === d.r) setDrag({ ...d, span: clampSelection(d.anchor, h.c, blockedFor(d.r)) });
      } else if (d.kind === "move") {
        const r = rooms[h.r]?.blocked ? d.r : h.r;
        const start = Math.min(Math.max(0, h.c - d.grab), SLOT_COUNT - d.len);
        const span = { start, end: start + d.len };
        const moved = d.moved || r !== d.fromR || start !== spanOfBooking(d.booking)!.start;
        setDrag({ ...d, r, span, moved, valid: canPlace(span, blockedFor(r, d.booking.id)) });
      } else {
        const orig = spanOfBooking(d.booking)!;
        const end = Math.min(Math.max(h.c + 1, orig.start + 1), Math.min(orig.start + MAX_SLOTS, SLOT_COUNT));
        const span = { start: orig.start, end };
        setDrag({ ...d, span, moved: d.moved || end !== orig.end, valid: canPlace(span, blockedFor(d.r, d.booking.id)) });
      }
    };
    const up = () => {
      const d = dragRef.current;
      setDrag(null);
      if (!d || d.kind === "click") return;
      if (d.kind === "select") return onSelect(rooms[d.r]!, bounds[d.span.start]!, bounds[d.span.end]!);
      if (!d.moved) return onOpen(d.booking);
      if (!d.valid) return announce("That time isn't free. The booking stayed where it was.");
      onMove(d.booking, rooms[d.r]!, bounds[d.span.start]!, bounds[d.span.end]!);
    };
    const cancel = (e: globalThis.KeyboardEvent) => e.key === "Escape" && setDrag(null);
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", up);
    document.addEventListener("keydown", cancel);
    return () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("keydown", cancel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drag?.kind]);

  const spanOfBooking = (b: Booking) => spanOf(b.start, b.end, bounds);

  const onCellPointerDown = (e: ReactPointerEvent, r: number, c: number) => {
    if (e.button > 0) return;
    if (blockedFor(r)[c]) return;
    e.preventDefault();
    setKbSel(null);
    setFocus({ r, c });
    setDrag({ kind: "select", r, anchor: c, span: { start: c, end: c + 1 } });
  };

  const onBlockPointerDown = (e: ReactPointerEvent, b: Booking, r: number, span: Span, mode: "move" | "resize") => {
    if (e.button > 0) return;
    e.preventDefault();
    e.stopPropagation();
    if (!canEdit(b)) {
      setDrag({ kind: "click", booking: b });
      return;
    }
    // Which slot of the booking was grabbed, from the block's own geometry (the block covers the cells,
    // so a hit-test here would find the block, not a cell).
    const len = span.end - span.start;
    const rect = (e.currentTarget as HTMLElement).closest("[data-block]")!.getBoundingClientRect();
    const grab = rect.width > 0 ? Math.min(Math.max(Math.floor(((e.clientX - rect.left) / rect.width) * len), 0), len - 1) : 0;
    setDrag({ kind: mode, booking: b, fromR: r, r, grab, len: span.end - span.start, span, valid: true, moved: false });
  };

  // ---------- keyboard ----------
  const onKeyDown = (e: KeyboardEvent) => {
    const { r, c } = focus;
    const key = e.key;
    const moves: Record<string, [number, number]> = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
    if (moves[key]) {
      e.preventDefault();
      const [dr, dc] = moves[key]!;
      if (kbSel) {
        if (dr !== 0) return; // a selection stays in one room
        const target = Math.min(Math.max(c + dc, 0), SLOT_COUNT - 1);
        const span = clampSelection(kbSel.anchor, target, blockedFor(kbSel.r));
        setKbSel({ ...kbSel, span });
        focusCell(r, span.start < kbSel.anchor ? span.start : span.end - 1);
        announce(`${rooms[r]!.name}, ${rangeText(span)}. Press Enter to book.`);
        return;
      }
      focusCell(Math.min(Math.max(r + dr, 0), rooms.length - 1), Math.min(Math.max(c + dc, 0), SLOT_COUNT - 1));
    } else if (key === "Home" || key === "End") {
      e.preventDefault();
      if (!kbSel) focusCell(r, key === "Home" ? 0 : SLOT_COUNT - 1);
    } else if (key === "Enter" || key === " ") {
      e.preventDefault();
      if (kbSel) {
        setKbSel(null);
        onSelect(rooms[kbSel.r]!, bounds[kbSel.span.start]!, bounds[kbSel.span.end]!);
        return;
      }
      const existing = bookingAt(r, c);
      if (existing) return onOpen(existing.b);
      if (blockedFor(r)[c]) return announce(rooms[r]!.blocked ? `${rooms[r]!.name} is closed for maintenance.` : "That time has passed.");
      const span = { start: c, end: c + 1 };
      setKbSel({ r, anchor: c, span });
      announce(`Selecting ${rooms[r]!.name}, ${rangeText(span)}. Use arrow keys to change the end time, Enter to book, Escape to cancel.`);
    } else if (key === "Escape" && kbSel) {
      e.preventDefault();
      setKbSel(null);
      announce("Selection cancelled.");
    }
  };

  const activeSel: { r: number; span: Span } | null = drag?.kind === "select" ? drag : kbSel;
  // Position of "now" on this day, if it falls inside 07:00–22:00: slot index + fraction through it.
  const nowPos = (() => {
    const t = now.getTime();
    if (t < bounds[0]!.getTime() || t >= bounds[SLOT_COUNT]!.getTime()) return null;
    let i = 0;
    while (bounds[i + 1]!.getTime() <= t) i++;
    return { slot: i, pct: ((t - bounds[i]!.getTime()) / (bounds[i + 1]!.getTime() - bounds[i]!.getTime())) * 100 };
  })();
  const NowLine = () =>
    nowPos && (
      <div aria-hidden className="pointer-events-none relative z-30" style={{ gridRow: 1, gridColumn: nowPos.slot + 2 }}>
        <span className="absolute inset-y-0 w-0.5 bg-now" style={{ left: `${nowPos.pct}%` }} />
      </div>
    );
  const dragging = drag && drag.kind !== "click";

  return (
    <div className="overflow-x-auto rounded-card border border-border bg-surface shadow-card">
      {/* The grid's cells are focusable (roving tabindex, WAI-ARIA grid pattern), so the container itself is not. */}
      {/* eslint-disable-next-line jsx-a11y/interactive-supports-focus */}
      <div
        ref={gridRef}
        role="grid"
        aria-label={`Room availability for ${dayLabel}`}
        aria-rowcount={rooms.length + 1}
        aria-colcount={SLOT_COUNT + 1}
        onKeyDown={onKeyDown}
        className={cn("min-w-[56rem] select-none", dragging && "cursor-grabbing [&_[data-block]]:pointer-events-none")}
      >
        <div role="row" className="grid border-b border-border bg-surface-muted text-xs font-medium text-fg-muted" style={{ gridTemplateColumns: TEMPLATE }}>
          <div role="columnheader" className="sticky left-0 z-20 bg-surface-muted px-4 py-2.5 font-semibold uppercase tracking-wider">Room</div>
          {bounds.slice(0, SLOT_COUNT).map((b, i) => (
            <div role="columnheader" key={i} className={cn("overflow-visible whitespace-nowrap py-2 pl-1", i % 2 === 0 && "border-l border-border")}>
              {/* Hours are shown; half hours are announced to screen readers but not drawn, to keep the header readable. */}
              {i % 2 === 0 ? <><span aria-hidden>{formatTime(b, timeZone).replace(":00", "")}</span><span className="sr-only">{formatTime(b, timeZone)}</span></> : <span className="sr-only">{formatTime(b, timeZone)}</span>}
            </div>
          ))}
        </div>

        {rooms.map((room, r) => {
          const blocked = blockedFor(r);
          const items = byRoom.get(room.id) ?? [];
          return (
            <div
              role="row"
              key={room.id}
              data-room-row={room.id}
              className={cn("grid border-b border-border last:border-b-0", room.id === highlightRoomId && "bg-primary-soft/40")}
              style={{ gridTemplateColumns: TEMPLATE }}
            >
              <div role="rowheader" className="sticky left-0 z-20 flex flex-col justify-center border-r border-border bg-surface px-4 py-2" style={{ gridRow: 1, gridColumn: 1 }}>
                <span className="text-sm font-semibold">{room.name}</span>
                <span className="text-xs text-fg-muted">{room.blocked ? "Maintenance" : `Fits ${room.capacity} · Floor ${room.floor}`}</span>
              </div>

              {bounds.slice(0, SLOT_COUNT).map((b, c) => {
                const at = items.find((x) => c >= x.span.start && c < x.span.end)?.b;
                const selected = activeSel?.r === r && c >= activeSel.span.start && c < activeSel.span.end;
                const status = room.blocked
                  ? "closed for maintenance"
                  : at
                    ? at.isMine ? `your booking: ${at.title}` : at.title ? `booked: ${at.title} by ${at.ownerName}` : "booked"
                    : blocked[c] ? "past" : "free";
                return (
                  <div
                    role="gridcell"
                    key={c}
                    data-r={r}
                    data-c={c}
                    tabIndex={focus.r === r && focus.c === c ? 0 : -1}
                    aria-label={`${room.name}, ${formatTime(b, timeZone)}, ${status}`}
                    aria-selected={selected || undefined}
                    onPointerDown={(e) => onCellPointerDown(e, r, c)}
                    onFocus={() => setFocus({ r, c })}
                    className={cn(
                      "h-14 focus-visible:z-30",
                      c % 2 === 0 && "border-l border-border",
                      room.blocked || (blocked[c] && !at) ? "bg-[repeating-linear-gradient(45deg,transparent,transparent_4px,var(--ms-surface-muted)_4px,var(--ms-surface-muted)_8px)]" : "cursor-cell hover:bg-primary-soft/60",
                      selected && "bg-primary-soft",
                    )}
                    style={{ gridRow: 1, gridColumn: c + 2 }}
                  />
                );
              })}

              {items.map(({ b, span }) => {
                const editable = canEdit(b);
                const isDragged = drag && drag.kind !== "click" && drag.kind !== "select" && drag.booking.id === b.id;
                return (
                  <div
                    key={b.id}
                    data-block
                    aria-hidden
                    onPointerDown={(e) => onBlockPointerDown(e, b, r, span, "move")}
                    title={b.title ?? "Booked"}
                    className={cn(
                      "relative z-10 mx-0.5 my-1.5 flex min-w-0 items-center overflow-hidden rounded-lg px-2.5 text-xs font-semibold shadow-sm",
                      b.isMine ? "bg-primary text-primary-fg ring-1 ring-inset ring-black/10" : "border-l-[3px] border-border-strong bg-surface-muted text-fg-muted",
                      editable ? "cursor-grab touch-none" : "cursor-pointer",
                      isDragged && "opacity-40",
                    )}
                    style={{ gridRow: 1, gridColumn: `${span.start + 2} / ${span.end + 2}` }}
                  >
                    <span className="truncate">{b.title ?? "Booked"}</span>
                    {editable && (
                      <span
                        onPointerDown={(e) => onBlockPointerDown(e, b, r, span, "resize")}
                        className="absolute inset-y-0 right-0 w-2 cursor-ew-resize hover:bg-black/20"
                      />
                    )}
                  </div>
                );
              })}

              <NowLine />
              {drag && (drag.kind === "move" || drag.kind === "resize") && drag.r === r && (
                <div
                  aria-hidden
                  className={cn(
                    "pointer-events-none z-20 m-1 rounded-md border-2 border-dashed",
                    drag.valid ? "border-primary bg-primary-soft/70" : "border-danger bg-danger-soft/70",
                  )}
                  style={{ gridRow: 1, gridColumn: `${drag.span.start + 2} / ${drag.span.end + 2}` }}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
