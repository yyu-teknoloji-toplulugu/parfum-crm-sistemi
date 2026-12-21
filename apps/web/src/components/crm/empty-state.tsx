import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: EmptyStateProps) {
  return (
    <section
      data-slot="empty-state"
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-crm-border bg-white px-6 py-12 text-center shadow-[0_1px_2px_rgba(24,24,27,0.06)]',
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="flex size-12 items-center justify-center rounded-full border border-crm-border bg-crm-subtle text-crm-muted"
      >
        {icon ?? <Inbox className="size-6" />}
      </div>

      <h3 className="mt-4 text-base font-semibold text-crm-ink">{title}</h3>

      {description && (
        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-crm-muted">
          {description}
        </p>
      )}

      {action && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {action}
        </div>
      )}
    </section>
  );
}
