import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import { cn } from "../../lib/cn";

type Tone = "success" | "danger" | "info";
export interface ToastOptions {
  message: string;
  tone?: Tone;
  /** e.g. { label: "Undo", onClick } */
  action?: { label: string; onClick: () => void };
  durationMs?: number;
}
interface ToastItem extends Required<Pick<ToastOptions, "message" | "tone">> {
  id: number;
  action?: ToastOptions["action"];
}

const ToastContext = createContext<((t: ToastOptions) => void) | null>(null);

export function useToast() {
  const show = useContext(ToastContext);
  if (!show) throw new Error("useToast must be used inside <ToastProvider>");
  return show;
}

const icons = { success: CheckCircle2, danger: XCircle, info: Info };
const iconColor = { success: "text-success", danger: "text-danger", info: "text-primary" };

/** Toasts live in one polite live region, so screen readers read each new one without stealing focus. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const dismiss = useCallback((id: number) => setItems((all) => all.filter((t) => t.id !== id)), []);

  const show = useCallback(
    ({ message, tone = "success", action, durationMs = action ? 8000 : 5000 }: ToastOptions) => {
      const id = nextId.current++;
      setItems((all) => [...all.slice(-2), { id, message, tone, action }]);
      setTimeout(() => dismiss(id), durationMs);
    },
    [dismiss],
  );
  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div aria-live="polite" aria-atomic="false" className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4">
        {items.map((t) => {
          const Icon = icons[t.tone];
          return (
            <div key={t.id} role="status" className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-card border border-border bg-surface p-3 text-sm text-fg shadow-lg">
              <Icon aria-hidden className={cn("size-5 shrink-0", iconColor[t.tone])} />
              <p className="flex-1">{t.message}</p>
              {t.action && (
                <button
                  type="button"
                  className="rounded-control px-2 py-1 font-semibold text-primary hover:bg-primary-soft"
                  onClick={() => {
                    t.action?.onClick();
                    dismiss(t.id);
                  }}
                >
                  {t.action.label}
                </button>
              )}
              <button type="button" aria-label="Dismiss notification" onClick={() => dismiss(t.id)} className="rounded-control p-1 text-fg-muted hover:bg-surface-muted">
                <X aria-hidden className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
