import { useEffect, useState } from "react";
import { bookingWindowError, floorToSlot, type Booking } from "@meetspace/shared";
import { Alert, Button, Modal, SelectField, TextField } from "../../components/ui";
import { ApiError } from "../../lib/api";
import { DURATIONS, START_TIMES, formatRange, toDateInput, toTimeInput, zonedToUtc } from "../../lib/datetime";
import { conflictMessage } from "./BookingDialog";
import { useUpdateBooking } from "./hooks";

export function RescheduleDialog({ booking, timeZone, onClose, onDone }: {
  booking: Booking | null;
  timeZone: string;
  onClose: () => void;
  onDone: (b: Booking) => void;
}) {
  const update = useUpdateBooking();
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [duration, setDuration] = useState(60);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!booking) return;
    setDate(toDateInput(booking.start, timeZone));
    setTime(toTimeInput(booking.start, timeZone));
    setDuration((new Date(booking.end).getTime() - new Date(booking.start).getTime()) / 60_000);
    setError(null);
  }, [booking, timeZone]);

  if (!booking) return <Modal open={false} onClose={onClose} title="" />;

  const start = date && time ? zonedToUtc(date, time, timeZone) : null;
  const end = start ? new Date(start.getTime() + duration * 60_000) : null;
  const durations = DURATIONS.some((d) => d.value === duration) ? DURATIONS : [...DURATIONS, { value: duration, label: `${duration} min` }];
  const times = START_TIMES.some((t) => t.value === time) ? START_TIMES : [{ value: time, label: time }, ...START_TIMES];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!start || !end) return;
    const problem = start < floorToSlot(new Date()) ? "Choose a time that hasn't passed." : bookingWindowError(start, end);
    if (problem) return setError(problem);
    setError(null);
    try {
      onDone(await update.mutateAsync({ id: booking.id, start: start.toISOString(), end: end.toISOString() }));
    } catch (err) {
      setError(err instanceof ApiError && err.code === "BOOKING_CONFLICT" ? conflictMessage(err, booking.roomName, timeZone) : (err as Error).message);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Reschedule "${booking.title}"`}
      description={<>{booking.roomName} · now {formatRange(booking.start, booking.end, timeZone)}</>}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Keep current time</Button>
          <Button type="submit" form="reschedule-form" loading={update.isPending}>Save new time</Button>
        </>
      }
    >
      <form id="reschedule-form" onSubmit={submit} noValidate className="flex flex-col gap-4">
        {error && <Alert tone="danger" title="Couldn't move this booking">{error}</Alert>}
        <TextField label="Date" type="date" required min={toDateInput(new Date(), timeZone)} value={date} onChange={(e) => setDate(e.target.value)} />
        <div className="grid grid-cols-2 gap-4">
          <SelectField label="Start" options={times} value={time} onChange={(e) => setTime(e.target.value)} />
          <SelectField label="Duration" options={durations.map((d) => ({ value: String(d.value), label: d.label }))} value={String(duration)} onChange={(e) => setDuration(Number(e.target.value))} />
        </div>
        {start && end && <p className="text-sm text-fg-muted">New time: {formatRange(start, end, timeZone)}</p>}
      </form>
    </Modal>
  );
}
