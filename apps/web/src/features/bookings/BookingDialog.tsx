import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { bookingDetailsSchema, MAX_REPEAT_WEEKS, type Booking, type Room } from "@meetspace/shared";
import { Alert, Button, Modal, SelectField, TextAreaField, TextField } from "../../components/ui";
import { ApiError } from "../../lib/api";
import { formatRange, tzLabel } from "../../lib/datetime";
import { applyServerErrors } from "../auth/applyServerErrors";
import { useCreateBooking } from "./hooks";

const REPEAT_OPTIONS = [
  { value: "0", label: "Doesn't repeat" },
  ...Array.from({ length: MAX_REPEAT_WEEKS }, (_, i) => ({ value: String(i + 1), label: `Weekly, ${i + 2} weeks in total` })),
];

const formSchema = (room: Room) =>
  bookingDetailsSchema
    .extend({ repeatWeeks: z.number().int().min(0).max(MAX_REPEAT_WEEKS) })
    .refine((v) => v.attendees <= room.capacity, { path: ["attendees"], error: `${room.name} fits ${room.capacity} people.` });
type FormValues = z.input<ReturnType<typeof formSchema>>;

/** Explains a 409 in plain words, naming each clashing date for a weekly series. */
export function conflictMessage(err: ApiError, roomName: string, timeZone: string): string {
  const conflicts = (err.details as { conflicts?: { start: string; end: string }[] } | undefined)?.conflicts;
  if (!conflicts?.length) return `Someone just booked ${roomName} for part of this time. Pick another time or room.`;
  const when = conflicts.map((c) => formatRange(c.start, c.end, timeZone)).join("; ");
  return `${roomName} is already booked on: ${when}. Nothing was booked. Pick another time or fewer weeks.`;
}

export function BookingDialog({ room, start, end, timeZone, defaultAttendees, onClose, onBooked }: {
  room: Room | null;
  start: Date;
  end: Date;
  timeZone: string;
  defaultAttendees?: number;
  onClose: () => void;
  onBooked: (bookings: Booking[], room: Room) => void;
}) {
  const create = useCreateBooking();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, reset, setError, formState: { errors } } = useForm<FormValues>({
    resolver: room ? zodResolver(formSchema(room)) : undefined,
  });

  useEffect(() => {
    if (room) {
      reset({ title: "", description: "", attendees: Math.min(defaultAttendees ?? 1, room.capacity), repeatWeeks: 0 });
      setFormError(null);
    }
  }, [room, defaultAttendees, reset]);

  if (!room) return <Modal open={false} onClose={onClose} title="" />;

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    try {
      const created = await create.mutateAsync({
        roomId: room.id,
        title: v.title,
        description: v.description?.trim() ? v.description : undefined,
        attendees: v.attendees,
        repeatWeeks: v.repeatWeeks,
        start: start.toISOString(),
        end: end.toISOString(),
      });
      onBooked(created, room);
    } catch (err) {
      if (err instanceof ApiError && err.code === "BOOKING_CONFLICT") setFormError(conflictMessage(err, room.name, timeZone));
      else setFormError(applyServerErrors(err, ["title", "attendees", "description"], setError));
    }
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={`Book ${room.name}`}
      description={<>{formatRange(start, end, timeZone)} ({tzLabel(timeZone, start)}) · Floor {room.floor} · fits {room.capacity}</>}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="booking-form" loading={create.isPending}>Confirm booking</Button>
        </>
      }
    >
      <form id="booking-form" onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {formError && <Alert tone="danger" title="Couldn't book this room">{formError}</Alert>}
        <TextField label="Meeting title" required data-autofocus maxLength={100} error={errors.title?.message} hint="Only you and admins can see the title." {...register("title")} />
        <TextField
          label="Number of people"
          type="number"
          inputMode="numeric"
          min={1}
          max={room.capacity}
          required
          error={errors.attendees?.message}
          {...register("attendees", { valueAsNumber: true })}
        />
        <SelectField label="Repeat" options={REPEAT_OPTIONS} {...register("repeatWeeks", { setValueAs: Number })} />
        <TextAreaField label="Notes (optional)" maxLength={500} error={errors.description?.message} {...register("description")} />
      </form>
    </Modal>
  );
}
