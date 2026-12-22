import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "../../lib/cn";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/**
 * Built on the native <dialog> element: showModal() gives a real focus trap, makes the rest of the
 * page inert, and closes on Escape, without extra libraries. Focus returns to the opener on close.
 * Mark the field that should get focus first with data-autofocus.
 */
export function Modal({ open, onClose, title, description, children, footer, className }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      const opener = document.activeElement as HTMLElement | null;
      dialog.showModal();
      // showModal() focuses the first focusable element (the close button); prefer a field marked data-autofocus.
      dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
      return () => opener?.focus?.();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    // Clicking the backdrop is a mouse shortcut; keyboard users close with Escape (handled natively via onCancel).
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onCancel={(e) => {
        e.preventDefault(); // let React state decide, so open and the DOM never disagree
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose(); // click on the backdrop
      }}
      className={cn(
        "m-auto w-[calc(100%-2rem)] max-w-lg rounded-card border border-border bg-surface p-0 text-fg shadow-raised",
        "backdrop:bg-[var(--ms-overlay)] backdrop:backdrop-blur-[2px]",
        className,
      )}
    >
      {open && (
        <div className="flex max-h-[85vh] flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-border p-5">
            <div>
              <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
              {description && <div id={descId} className="mt-1 text-sm text-fg-muted">{description}</div>}
            </div>
            <button type="button" onClick={onClose} aria-label="Close dialog" className="rounded-control p-1 text-fg-muted hover:bg-surface-muted">
              <X aria-hidden className="size-5" />
            </button>
          </div>
          {children && <div className="overflow-y-auto p-5">{children}</div>}
          {footer && <div className="flex justify-end gap-2 border-t border-border p-4">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}
