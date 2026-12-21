import type { ReactNode } from 'react';
import { AlertCircle, RefreshCw, ShieldAlert, ServerCrash } from 'lucide-react';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/utils';

export interface ErrorCopy {
  codeLabel: string;
  title: string;
  description: string;
  variant: 'error' | 'warning';
}

/**
 * HTTP durum kodlarına göre güvenli, kullanıcı dostu Türkçe hata mesajları.
 * Güvenlik gereği hiçbir zaman stack trace, SQL detayı veya ham sunucu hatası döndürülmez.
 */
export function resolveSafeErrorCopy(status?: number): ErrorCopy {
  if (status === 403) {
    return {
      codeLabel: 'Yetki Kısıtı (403)',
      title: 'Bu işlem için yetkiniz bulunmuyor',
      description:
        'Bu alan veya işlem yalnızca Dükkan Sahibi (OWNER) rolündeki yetkili personel tarafından gerçekleştirilebilir.',
      variant: 'error',
    };
  }

  if (status === 409) {
    return {
      codeLabel: 'Kayıt Çakışması (409)',
      title: 'Bu kayıt zaten sistemde mevcut',
      description:
        'Aynı D&P ürün kodu, cinsiyet kategorisi, hacim varyantı veya SKU kodu başka bir kayıtla çakışıyor. Bilgileri kontrol edip tekrar deneyin.',
      variant: 'warning',
    };
  }

  if (status === 404) {
    return {
      codeLabel: 'Kayıt Bulunamadı (404)',
      title: 'İstenen kayıt bulunamadı',
      description:
        'Aradığınız kayıt pasife alınmış veya artık mevcut olmayabilir. Listeyi yenileyerek güncel durumu görebilirsiniz.',
      variant: 'warning',
    };
  }

  if (status === 429) {
    return {
      codeLabel: 'İstek Sınırı (429)',
      title: 'Çok fazla istek gönderildi',
      description:
        'Kısa süre içinde çok sayıda işlem yapıldı. Lütfen birkaç saniye bekleyip tekrar deneyin.',
      variant: 'warning',
    };
  }

  if (status === 400) {
    return {
      codeLabel: 'Doğrulama Hatası (400)',
      title: 'Gönderilen bilgiler doğrulanamadı',
      description:
        'Form alanlarındaki değerlerin geçerli formatta olduğunu kontrol edip işlemi tekrar deneyin.',
      variant: 'warning',
    };
  }

  if (status !== undefined && status >= 500) {
    return {
      codeLabel: 'Sunucu Hatası (500)',
      title: 'Sunucu şu anda yanıt veremiyor',
      description:
        'Geçici bir sistem sorunu nedeniyle işleminiz tamamlanamadı. Lütfen birkaç saniye sonra tekrar deneyin.',
      variant: 'error',
    };
  }

  return {
    codeLabel: 'Bağlantı Sorunu',
    title: 'Veriler yüklenirken bir sorun oluştu',
    description:
      'Sunucu bağlantısı kurulamadı veya beklenmeyen bir hata meydana geldi. Bağlantınızı kontrol edip tekrar deneyin.',
    variant: 'error',
  };
}

export function extractErrorStatus(error: unknown): number | undefined {
  if (error instanceof ApiError) {
    return error.status;
  }
  if (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    typeof (error as { status: unknown }).status === 'number'
  ) {
    return (error as { status: number }).status;
  }
  return undefined;
}

export interface ErrorStateProps {
  status?: number;
  error?: unknown;
  title?: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
  secondaryAction?: ReactNode;
  compact?: boolean;
  className?: string;
}

export function ErrorState({
  status,
  error,
  title,
  description,
  onRetry,
  retryLabel = 'Tekrar Dene',
  secondaryAction,
  compact = false,
  className,
}: ErrorStateProps) {
  const resolvedStatus = status ?? extractErrorStatus(error);
  const copy = resolveSafeErrorCopy(resolvedStatus);
  const displayTitle = title ?? copy.title;
  const displayDescription = description ?? copy.description;

  const isWarning = copy.variant === 'warning';
  const Icon =
    resolvedStatus === 403
      ? ShieldAlert
      : resolvedStatus !== undefined && resolvedStatus >= 500
        ? ServerCrash
        : AlertCircle;

  const containerColors = isWarning
    ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
    : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]';

  const iconContainerColors = isWarning
    ? 'bg-[#FEF3C7] text-[#D97706]'
    : 'bg-[#FEE2E2] text-[#DC2626]';

  if (compact) {
    return (
      <div
        data-slot="error-state"
        data-status={resolvedStatus ?? 'unknown'}
        role="alert"
        aria-live="assertive"
        className={cn(
          'flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between',
          containerColors,
          className,
        )}
      >
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className={cn(
              'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg',
              iconContainerColors,
            )}
          >
            <Icon className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide opacity-90">
              {copy.codeLabel}
            </p>
            <p className="mt-0.5 text-sm font-semibold">{displayTitle}</p>
            <p className="mt-0.5 text-sm opacity-90">{displayDescription}</p>
          </div>
        </div>

        {(onRetry || secondaryAction) && (
          <div className="flex shrink-0 items-center gap-2">
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-current/25 bg-white px-4 text-sm font-semibold text-crm-primary transition-colors hover:bg-crm-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-10"
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                <span>{retryLabel}</span>
              </button>
            )}
            {secondaryAction}
          </div>
        )}
      </div>
    );
  }

  return (
    <section
      data-slot="error-state"
      data-status={resolvedStatus ?? 'unknown'}
      role="alert"
      aria-live="assertive"
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border px-6 py-10 text-center shadow-[0_1px_2px_rgba(24,24,27,0.06)]',
        containerColors,
        className,
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          'flex size-12 items-center justify-center rounded-full',
          iconContainerColors,
        )}
      >
        <Icon className="size-6" />
      </div>

      <p className="mt-3 text-xs font-semibold uppercase tracking-wider opacity-90">
        {copy.codeLabel}
      </p>

      <h3 className="mt-1 text-base font-semibold">{displayTitle}</h3>

      <p className="mt-1.5 max-w-lg text-sm leading-relaxed opacity-90">
        {displayDescription}
      </p>

      {(onRetry || secondaryAction) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-crm-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-[#2B364D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-11"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              <span>{retryLabel}</span>
            </button>
          )}
          {secondaryAction}
        </div>
      )}
    </section>
  );
}
