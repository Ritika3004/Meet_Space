import { useEffect, useState } from "react";
import type { Booking } from "@meetspace/shared";
import { Button, Modal } from "../../components/ui";
import { formatRange } from "../../lib/datetime";

/** Confirmation before a destructive action. For a weekly series, asks whether to cancel later weeks too. */
export function CancelDialog({ booking, timeZone, onClose, onConfirm }: {
  booking: Booking | null;
  timeZone: string;
  onClose: () => void;
  onConfirm: (series: boolean) => void;
}) {
  const [series, setSeries] = useState(false);
  useEffect(() => setSeries(false), [booking]);
  if (!booking) return <Modal open={false} onClose={onClose} title="" />;

  return (
    <Modal
      open
      onClose={onClose}
      title={`Cancel "${booking.title}"?`}
      description={<>{booking.roomName} · {formatRange(booking.start, booking.end, timeZone)}</>}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Keep booking</Button>
          <Button variant="danger" onClick={() => onConfirm(series)}>{series ? "Cancel this and later weeks" : "Cancel booking"}</Button>
        </>
      }
    >
      {booking.seriesId ? (
        <fieldset className="flex flex-col gap-2 text-sm">
          <legend className="mb-2 font-medium">This booking repeats weekly.</legend>
          <label className="flex items-center gap-2">
            <input type="radio" name="scope" checked={!series} onChange={() => setSeries(false)} className="accent-[var(--ms-primary)]" />
            Only this one
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="scope" checked={series} onChange={() => setSeries(true)} className="accent-[var(--ms-primary)]" />
            This and all later weeks
          </label>
        </fieldset>
      ) : (
        <p className="text-sm text-fg-muted">The room becomes free for others straight away. You can undo for a few seconds.</p>
      )}
    </Modal>
  );
}
