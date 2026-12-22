import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "../../lib/cn";

type Tone = "info" | "success" | "warning" | "danger";
const styles: Record<Tone, { box: string; Icon: typeof Info }> = {
  info: { box: "border-primary/30 bg-primary-soft text-fg", Icon: Info },
  success: { box: "border-success/30 bg-success-soft text-fg", Icon: CheckCircle2 },
  warning: { box: "border-warning/30 bg-warning-soft text-fg", Icon: AlertTriangle },
  danger: { box: "border-danger/30 bg-danger-soft text-fg", Icon: XCircle },
};
const iconColor: Record<Tone, string> = { info: "text-primary", success: "text-success", warning: "text-warning", danger: "text-danger" };

/** Inline message. Danger alerts use role="alert" so screen readers announce them immediately. */
export function Alert({ tone = "info", title, children, action, className }: { tone?: Tone; title?: string; children?: ReactNode; action?: ReactNode; className?: string }) {
  const { box, Icon } = styles[tone];
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cn("flex gap-3 rounded-control border p-3 text-sm", box, className)}>
      <Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", iconColor[tone])} />
      <div className="flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && "mt-0.5", "text-fg-muted")}>{children}</div>}
      </div>
      {action}
    </div>
  );
}
