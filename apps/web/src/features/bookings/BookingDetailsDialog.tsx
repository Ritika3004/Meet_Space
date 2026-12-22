import type { Booking } from "@meetspace/shared";
import { Button, Modal } from "../../components/ui";
import { formatRange } from "../../lib/datetime";

/** Opened by clicking (or pressing Enter on) a booking in the calendar. Others' bookings show as "Booked" only. */
export function BookingDetailsDialog({ booking, timeZone, canEdit, onClose, onReschedule, onCancel }: {
  booking: Booking | null;
  timeZone: string;
  canEdit: boolean;
  onClose: () => void;
  onReschedule: (b: Booking) => void;
  onCancel: (b: Booking) => void;
}) {
  if (!booking) return <Modal open={false} onClose={onClose} title="" />;
  const hidden = booking.title === null;
  return (
    <Modal
      open
      onClose={onClose}
      title={hidden ? "Booked" : booking.title!}
      description={<>{booking.roomName} · {formatRange(booking.start, booking.end, timeZone)}</>}
      footer={
        canEdit ? (
          <>
            <Button variant="ghost" className="mr-auto text-danger" onClick={() => onCancel(booking)}>Cancel booking</Button>
            <Button variant="secondary" onClick={() => onReschedule(booking)}>Reschedule</Button>
            <Button onClick={onClose}>Done</Button>
          </>
        ) : (
          <Button onClick={onClose}>Close</Button>
        )
      }
    >
      {hidden ? (
        <p className="text-sm text-fg-muted">This room is booked by someone else. Details are private.</p>
      ) : (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          {!booking.isMine && <><dt className="text-fg-muted">Booked by</dt><dd>{booking.ownerName}</dd></>}
          <dt className="text-fg-muted">People</dt><dd>{booking.attendees}</dd>
          {booking.seriesId && <><dt className="text-fg-muted">Repeats</dt><dd>Weekly</dd></>}
          {booking.description && <><dt className="text-fg-muted">Notes</dt><dd className="whitespace-pre-wrap">{booking.description}</dd></>}
        </dl>
      )}
    </Modal>
  );
}
