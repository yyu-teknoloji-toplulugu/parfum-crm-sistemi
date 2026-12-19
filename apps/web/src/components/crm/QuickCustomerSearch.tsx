'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LoaderCircle, Search, UserRound } from 'lucide-react';

import { customersApi, type Customer } from '@/lib/customers-api';

export function QuickCustomerSearch() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [searchText, setSearchText] = useState('');
  const [results, setResults] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }

      if (event.key === 'Escape') {
        setOpen(false);
        inputRef.current?.blur();
      }
    }

    window.addEventListener('keydown', handleShortcut);

    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  useEffect(() => {
    const term = searchText.trim();

    if (term.length < 2) {
      setResults([]);
      setError('');
      setLoading(false);
      return;
    }

    let active = true;

    const timeout = window.setTimeout(async () => {
      setLoading(true);
      setError('');

      const requests = [
        customersApi.list({ q: term, limit: 10 }),
        customersApi.list({ preferredNote: term.slice(0, 64), limit: 10 }),
      ];

      const normalizedCode = term.toUpperCase();

      if (/^(U-)?[A-Z]{1,2}[0-9]+$/.test(normalizedCode)) {
        requests.push(
          customersApi.list({ productCode: normalizedCode, limit: 10 }),
        );
      }

      try {
        const responses = await Promise.allSettled(requests);

        if (!active) return;

        const successful = responses.flatMap((response) =>
          response.status === 'fulfilled' ? response.value.data : [],
        );

        const successCount = responses.filter(
          (response) => response.status === 'fulfilled',
        ).length;

        if (successCount === 0) {
          setError('Arama yapılırken bir hata oluştu.');
          setResults([]);
          return;
        }

        const uniqueCustomers = new Map<string, Customer>();

        for (const customer of successful) {
          uniqueCustomers.set(customer.id, customer);
        }

        setResults(Array.from(uniqueCustomers.values()).slice(0, 8));
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [searchText]);

  function openCustomer(customer: Customer) {
    setOpen(false);
    setSearchText('');
    setResults([]);
    router.push(`/customers/${customer.id}`);
  }

  return (
    <div
      className="relative w-full max-w-xl"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setOpen(false);
        }
      }}
    >
      <Search
        size={18}
        className="absolute left-3 top-1/2 -translate-y-1/2 text-crm-muted"
      />

      <input
        ref={inputRef}
        type="search"
        value={searchText}
        onChange={(event) => {
          setSearchText(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            const firstResult = results[0];

            if (firstResult) {
              event.preventDefault();
              openCustomer(firstResult);
            }
          }
        }}
        placeholder="Müşteri veya ürün kodu ara... (Ctrl + K)"
        aria-label="Hızlı müşteri arama"
        aria-expanded={open}
        aria-controls="quick-customer-results"
        className="h-11 w-full rounded-lg border border-crm-border bg-crm-canvas pl-10 pr-12 text-sm outline-none transition focus:border-crm-focus focus:ring-2 focus:ring-blue-100"
      />

      {open && searchText.trim().length >= 2 && (
        <div
          id="quick-customer-results"
          className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-crm-border bg-white shadow-xl"
        >
          {loading ? (
            <div className="flex items-center gap-2 p-4 text-sm text-crm-muted">
              <LoaderCircle size={17} className="animate-spin" />
              Müşteriler aranıyor...
            </div>
          ) : error ? (
            <p role="alert" className="p-4 text-sm text-red-600">
              {error}
            </p>
          ) : results.length > 0 ? (
            <div className="py-2">
              <p className="px-4 py-2 text-xs font-semibold uppercase tracking-wide text-crm-muted">
                Müşteri sonuçları
              </p>

              {results.map((customer) => (
                <button
                  key={customer.id}
                  type="button"
                  onClick={() => openCustomer(customer)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-crm-subtle"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-crm-subtle text-crm-primary">
                    <UserRound size={18} />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-crm-primary">
                      {customer.fullName}
                    </span>
                    <span className="mt-1 block truncate text-xs text-crm-muted">
                      {customer.maskedPhone}
                      {customer.preferredNotes.length > 0 &&
                        ` · ${customer.preferredNotes.slice(0, 3).join(', ')}`}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="p-4 text-sm text-crm-muted">
              Eşleşen müşteri bulunamadı.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
