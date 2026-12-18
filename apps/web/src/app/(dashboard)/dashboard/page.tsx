
export default function DashboardPage() {
  return (
    <div>
      <header className="mb-8">
        <p className="text-sm text-crm-muted">
          D&P Perfumum CRM
        </p>
        <h1 className="mt-2 text-2xl font-bold text-crm-primary">
          Yönetim Paneli
        </h1>
        <p className="mt-2 text-sm text-crm-muted">
          Mağaza işlemlerinizi buradan yönetebilirsiniz.
        </p>
      </header>

      <section className="grid gap-6 md:grid-cols-3">
        <div className="rounded-xl border border-crm-border bg-white p-6 shadow-sm">
          <p className="text-sm text-crm-muted">Toplam Müşteri</p>
          <p className="mt-3 text-3xl font-bold text-crm-primary">—</p>
          <p className="mt-2 text-xs text-crm-muted">
            Müşteri verisi bekleniyor
          </p>
        </div>

        <div className="rounded-xl border border-crm-border bg-white p-6 shadow-sm">
          <p className="text-sm text-crm-muted">Toplam Sipariş</p>
          <p className="mt-3 text-3xl font-bold text-crm-primary">—</p>
          <p className="mt-2 text-xs text-crm-muted">
            Sipariş verisi bekleniyor
          </p>
        </div>

        <div className="rounded-xl border border-crm-border bg-white p-6 shadow-sm">
          <p className="text-sm text-crm-muted">Günlük İşlem</p>
          <p className="mt-3 text-3xl font-bold text-crm-primary">—</p>
          <p className="mt-2 text-xs text-crm-muted">
            İşlem verisi bekleniyor
          </p>
        </div>
      </section>

      <section className="mt-8 rounded-xl border border-crm-border bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-crm-primary">
          Hoş geldiniz
        </h2>
        <p className="mt-2 text-sm text-crm-muted">
          Müşteri ve geçmiş sipariş sorgulama işlemleri için
          sol menüyü kullanabilirsiniz.
        </p>
      </section>
    </div>
  );
}
