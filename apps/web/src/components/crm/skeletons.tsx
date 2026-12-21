import { cn } from '@/lib/utils';

const SHIMMER_BLOCK =
  'rounded-md bg-crm-subtle motion-safe:animate-pulse motion-reduce:animate-none';

export interface TableSkeletonProps {
  rows?: number;
  columns?: number;
  label?: string;
  className?: string;
}

export function TableSkeleton({
  rows = 6,
  columns = 5,
  label = 'Tablo verileri yükleniyor...',
  className,
}: TableSkeletonProps) {
  const rowIndices = Array.from({ length: rows }, (_, idx) => idx);
  const colIndices = Array.from({ length: columns }, (_, idx) => idx);

  return (
    <div
      data-slot="table-skeleton"
      role="status"
      aria-busy="true"
      aria-live="polite"
      className={cn(
        'overflow-hidden rounded-xl border border-crm-border bg-white shadow-[0_1px_2px_rgba(24,24,27,0.06)]',
        className,
      )}
    >
      <span className="sr-only">{label}</span>

      {/* Masaüstü tablo iskeleti */}
      <div className="hidden overflow-x-auto lg:block">
        <div className="border-b border-crm-border bg-crm-subtle/70 px-4 py-3.5">
          <div
            className="grid gap-4"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {colIndices.map((col) => (
              <div
                key={`head-${col}`}
                className={cn(SHIMMER_BLOCK, 'h-3.5 bg-[#E4E2DC]', col === 0 ? 'w-24' : 'w-28')}
              />
            ))}
          </div>
        </div>

        <div className="divide-y divide-crm-border">
          {rowIndices.map((row) => (
            <div
              key={`row-${row}`}
              className="grid min-h-14 items-center gap-4 px-4 py-3 xl:min-h-12"
              style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
            >
              {colIndices.map((col) => (
                <div key={`cell-${row}-${col}`} className="flex items-center gap-2">
                  <div
                    className={cn(
                      SHIMMER_BLOCK,
                      col === 0 ? 'h-5 w-20' : col === columns - 1 ? 'h-8 w-24' : 'h-4 w-3/4',
                    )}
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Tablet / mobil kart listesi iskeleti */}
      <div className="divide-y divide-crm-border lg:hidden">
        {rowIndices.slice(0, Math.min(rows, 5)).map((row) => (
          <div key={`card-${row}`} className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className={cn(SHIMMER_BLOCK, 'h-6 w-16')} />
                <div className={cn(SHIMMER_BLOCK, 'h-5 w-20 rounded-full')} />
                <div className={cn(SHIMMER_BLOCK, 'h-5 w-24 rounded-full')} />
              </div>
              <div className={cn(SHIMMER_BLOCK, 'h-5 w-20 rounded-full')} />
            </div>
            <div className={cn(SHIMMER_BLOCK, 'h-4 w-2/3')} />
            <div className="grid grid-cols-2 gap-2.5">
              <div className={cn(SHIMMER_BLOCK, 'h-14 w-full rounded-lg')} />
              <div className={cn(SHIMMER_BLOCK, 'h-14 w-full rounded-lg')} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export interface TimelineSkeletonProps {
  items?: number;
  label?: string;
  className?: string;
}

export function TimelineSkeleton({
  items = 4,
  label = 'Zaman çizelgesi yükleniyor...',
  className,
}: TimelineSkeletonProps) {
  const itemIndices = Array.from({ length: items }, (_, idx) => idx);

  return (
    <div
      data-slot="timeline-skeleton"
      role="status"
      aria-busy="true"
      aria-live="polite"
      className={cn('space-y-4', className)}
    >
      <span className="sr-only">{label}</span>

      {itemIndices.map((idx) => (
        <div
          key={`timeline-item-${idx}`}
          className="relative flex gap-4 pl-2"
        >
          <div className="flex flex-col items-center">
            <div
              className={cn(
                SHIMMER_BLOCK,
                'mt-1.5 size-3 shrink-0 rounded-full bg-[#D6D3CB]',
              )}
            />
            {idx < items - 1 && (
              <div
                aria-hidden="true"
                className="mt-2 w-0.5 flex-1 bg-crm-border"
              />
            )}
          </div>

          <div className="flex-1 rounded-xl border border-crm-border bg-white p-4 shadow-[0_1px_2px_rgba(24,24,27,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className={cn(SHIMMER_BLOCK, 'h-4 w-28')} />
                <div className={cn(SHIMMER_BLOCK, 'h-4 w-32')} />
              </div>
              <div className="flex items-center gap-2">
                <div className={cn(SHIMMER_BLOCK, 'h-6 w-24 rounded-full')} />
                <div className={cn(SHIMMER_BLOCK, 'h-5 w-16')} />
              </div>
            </div>

            <div className="mt-3 space-y-2">
              <div className={cn(SHIMMER_BLOCK, 'h-4 w-3/4')} />
              <div className={cn(SHIMMER_BLOCK, 'h-4 w-1/2')} />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <div className={cn(SHIMMER_BLOCK, 'h-6 w-20 rounded-full')} />
              <div className={cn(SHIMMER_BLOCK, 'h-6 w-24 rounded-full')} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
