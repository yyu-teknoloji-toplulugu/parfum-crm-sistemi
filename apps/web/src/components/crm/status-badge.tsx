import type { ComponentPropsWithoutRef } from 'react';
import type { ItemFulfillmentStatus, OrderStatus } from '@parfum-crm/shared';
import {
  AlertTriangle,
  CheckCircle2,
  PackageX,
  PauseCircle,
  RotateCcw,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type StockStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'INACTIVE';

export type CrmStatus = OrderStatus | ItemFulfillmentStatus | StockStatus;

interface StatusMeta {
  label: string;
  className: string;
  iconClassName: string;
  icon: LucideIcon;
}

/**
 * docs/design-system.md Bölüm 2.3 semantik durum renk belirteçleri.
 */
const STATUS_META: Record<CrmStatus, StatusMeta> = {
  // Sipariş durumları
  COMPLETED: {
    label: 'Tamamlandı',
    className: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    iconClassName: 'text-[#059669]',
    icon: CheckCircle2,
  },
  MISSING_ITEM: {
    label: 'Eksik Ürün Var',
    className: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
    iconClassName: 'text-[#D97706]',
    icon: AlertTriangle,
  },
  CANCELLED: {
    label: 'İptal Edildi',
    className: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
    iconClassName: 'text-[#DC2626]',
    icon: XCircle,
  },
  REFUNDED: {
    label: 'İade Edildi',
    className: 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]',
    iconClassName: 'text-[#2563EB]',
    icon: RotateCcw,
  },

  // Sipariş kalemi teslimat durumları
  DELIVERED: {
    label: 'Teslim Edildi',
    className: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    iconClassName: 'text-[#059669]',
    icon: CheckCircle2,
  },
  MISSING: {
    label: 'Eksik',
    className: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
    iconClassName: 'text-[#D97706]',
    icon: AlertTriangle,
  },

  // Stok durumları
  IN_STOCK: {
    label: 'Stok Yeterli',
    className: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    iconClassName: 'text-[#059669]',
    icon: CheckCircle2,
  },
  LOW_STOCK: {
    label: 'Kritik Stok',
    className: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
    iconClassName: 'text-[#D97706]',
    icon: AlertTriangle,
  },
  OUT_OF_STOCK: {
    label: 'Stok Tükendi',
    className: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
    iconClassName: 'text-[#DC2626]',
    icon: PackageX,
  },
  INACTIVE: {
    label: 'Pasif',
    className: 'bg-[#F1EFEA] text-[#4B5563] border-[#E4E2DC]',
    iconClassName: 'text-[#6B7280]',
    icon: PauseCircle,
  },
};

export function getStockStatus(
  stockQuantity: number,
  minStockThreshold: number,
  isActive = true,
): StockStatus {
  if (!isActive) {
    return 'INACTIVE';
  }
  if (stockQuantity <= 0) {
    return 'OUT_OF_STOCK';
  }
  if (stockQuantity <= minStockThreshold) {
    return 'LOW_STOCK';
  }
  return 'IN_STOCK';
}

export interface StatusBadgeProps
  extends Omit<ComponentPropsWithoutRef<'span'>, 'children'> {
  status: CrmStatus;
  label?: string;
  count?: number;
  size?: 'sm' | 'md';
  showIcon?: boolean;
}

export function StatusBadge({
  status,
  label,
  count,
  size = 'md',
  showIcon = true,
  className,
  ...props
}: StatusBadgeProps) {
  const meta = STATUS_META[status];
  const Icon = meta.icon;
  const displayLabel = label ?? meta.label;
  const accessibleLabel =
    count !== undefined ? `Durum: ${displayLabel} (${count})` : `Durum: ${displayLabel}`;

  return (
    <span
      data-slot="status-badge"
      data-status={status}
      aria-label={accessibleLabel}
      className={cn(
        'inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap leading-4',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        meta.className,
        className,
      )}
      {...props}
    >
      {showIcon && (
        <Icon
          aria-hidden="true"
          className={cn(
            'shrink-0',
            size === 'sm' ? 'size-3' : 'size-3.5',
            meta.iconClassName,
          )}
        />
      )}
      <span>{displayLabel}</span>
      {count !== undefined && (
        <span className="font-mono tabular-nums">({count})</span>
      )}
    </span>
  );
}
