import { USER_ROLE_LABELS } from '@parfum-crm/shared';

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center px-6 text-center">
      <span className="rounded-full border border-neutral-200 bg-white px-3 py-1 text-xs font-medium text-neutral-600">
        D&amp;P Perfumum CRM — Altyapı Hazır
      </span>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-neutral-900">
        Müşteri Yönetimi ve Geçmiş Sipariş Sorgulama Sistemi
      </h1>
      <p className="mt-3 text-sm text-neutral-600">
        Monorepo ve temel uygulama kurulumu tamamlandı. Yetkili roller:{' '}
        {USER_ROLE_LABELS.OWNER} / {USER_ROLE_LABELS.STAFF}.
      </p>
    </main>
  );
}
