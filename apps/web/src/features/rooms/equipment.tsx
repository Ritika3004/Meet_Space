import { Presentation, Projector, Video } from "lucide-react";
import type { Equipment } from "@meetspace/shared";

export const EQUIPMENT_INFO: Record<Equipment, { label: string; Icon: typeof Video }> = {
  video: { label: "Video", Icon: Video },
  whiteboard: { label: "Whiteboard", Icon: Presentation },
  projector: { label: "Projector", Icon: Projector },
};

export function EquipmentList({ equipment }: { equipment: Equipment[] }) {
  if (!equipment.length) return <p className="text-sm text-fg-muted">No equipment</p>;
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-fg-muted" aria-label="Equipment">
      {equipment.map((e) => {
        const { label, Icon } = EQUIPMENT_INFO[e];
        return (
          <li key={e} className="flex items-center gap-1">
            <Icon aria-hidden className="size-4" />
            {label}
          </li>
        );
      })}
    </ul>
  );
}
