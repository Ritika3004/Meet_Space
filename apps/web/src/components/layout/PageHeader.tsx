import type { ReactNode } from "react";

/** Consistent page title block: optional eyebrow, the page's one h1, a description and actions on the right. */
export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: ReactNode; title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-sm font-medium text-primary">{eyebrow}</p>}
        <h1 id="page-title" className="text-[28px] font-bold leading-tight tracking-tight">{title}</h1>
        {description && <p className="mt-1.5 max-w-3xl text-sm text-fg-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-end gap-2">{actions}</div>}
    </div>
  );
}
