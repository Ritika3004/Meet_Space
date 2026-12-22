import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { EQUIPMENT, roomInputSchema, type Room, type RoomInput } from "@meetspace/shared";
import { Alert, Button, Modal, TextField } from "../../components/ui";
import { ApiError } from "../../lib/api";
import { applyServerErrors } from "../auth/applyServerErrors";
import { EQUIPMENT_INFO } from "../rooms/equipment";
import { useCreateRoom, useUpdateRoom } from "./hooks";

/** Add a room (room = "new") or edit one. Same Zod schema as the API. */
export function RoomFormDialog({ room, onClose, onSaved }: { room: Room | "new" | null; onClose: () => void; onSaved: (r: Room, created: boolean) => void }) {
  const create = useCreateRoom();
  const update = useUpdateRoom();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, reset, setError, formState: { errors } } = useForm<RoomInput>({ resolver: zodResolver(roomInputSchema) });

  useEffect(() => {
    if (!room) return;
    setFormError(null);
    reset(room === "new" ? { name: "", floor: 1, capacity: 4, equipment: [], blocked: false } : { name: room.name, floor: room.floor, capacity: room.capacity, equipment: room.equipment, blocked: room.blocked });
  }, [room, reset]);

  if (!room) return <Modal open={false} onClose={onClose} title="" />;
  const isNew = room === "new";

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    try {
      const saved = isNew ? await create.mutateAsync(v) : await update.mutateAsync({ id: room.id, ...v });
      onSaved(saved, isNew);
    } catch (err) {
      if (err instanceof ApiError && err.code === "ROOM_NAME_TAKEN") setError("name", { message: err.message }, { shouldFocus: true });
      else setFormError(applyServerErrors(err, ["name", "floor", "capacity", "equipment"], setError));
    }
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? "Add a room" : `Edit ${room.name}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="room-form" loading={create.isPending || update.isPending}>{isNew ? "Add room" : "Save changes"}</Button>
        </>
      }
    >
      <form id="room-form" onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {formError && <Alert tone="danger" title="Couldn't save the room">{formError}</Alert>}
        <TextField label="Room name" required data-autofocus maxLength={40} error={errors.name?.message} {...register("name")} />
        <div className="grid grid-cols-2 gap-4">
          <TextField label="Floor" type="number" required error={errors.floor?.message} {...register("floor", { valueAsNumber: true })} />
          <TextField label="Capacity" type="number" min={1} required error={errors.capacity?.message} {...register("capacity", { valueAsNumber: true })} />
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Equipment</legend>
          <div className="flex flex-wrap gap-4">
            {EQUIPMENT.map((e) => (
              <label key={e} className="flex items-center gap-2 text-sm">
                <input type="checkbox" value={e} {...register("equipment")} className="size-4 accent-[var(--ms-primary)]" />
                {EQUIPMENT_INFO[e].label}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...register("blocked")} className="size-4 accent-[var(--ms-primary)]" />
          Closed for maintenance (nobody can book it)
        </label>
      </form>
    </Modal>
  );
}
