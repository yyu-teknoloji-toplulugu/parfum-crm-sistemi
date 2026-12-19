'use client';

import { useState, type FormEvent } from 'react';

import { ApiError } from '@/lib/api-client';
import { customersApi, type CreateCustomerInput } from '@/lib/customers-api';
import type { ContactChannel } from '@parfum-crm/shared';

import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

type CustomerCreateModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
};

const CHANNEL_OPTIONS: { value: ContactChannel; label: string }[] = [
  { value: 'IN_STORE', label: 'Mağaza içi' },
  { value: 'PHONE', label: 'Telefon' },
  { value: 'WHATSAPP', label: 'WhatsApp' },
  { value: 'INSTAGRAM', label: 'Instagram' },
  { value: 'TIKTOK', label: 'TikTok' },
];

const FAMILY_OPTIONS = [
  { value: 'odunsu', label: 'Odunsu' },
  { value: 'ciceksi', label: 'Çiçeksi' },
  { value: 'oryantal', label: 'Oryantal' },
  { value: 'ferah', label: 'Ferah' },
  { value: 'baharatli', label: 'Baharatlı' },
  { value: 'meyveli', label: 'Meyveli' },
  { value: 'turuncgil', label: 'Turunçgil' },
  { value: 'aromatik', label: 'Aromatik' },
] as const;

export function CustomerCreateModal({
  open,
  onOpenChange,
  onCreated,
}: CustomerCreateModalProps) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [contactChannel, setContactChannel] =
    useState<ContactChannel>('IN_STORE');
  const [preferredFamilies, setPreferredFamilies] = useState<string[]>([]);
  const [preferredNotesText, setPreferredNotesText] = useState('');
  const [loyaltyNote, setLoyaltyNote] = useState('');
  const [kvkkConsent, setKvkkConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  function resetForm() {
    setFullName('');
    setPhone('');
    setContactChannel('IN_STORE');
    setPreferredFamilies([]);
    setPreferredNotesText('');
    setLoyaltyNote('');
    setKvkkConsent(false);
    setError('');
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      resetForm();
    }

    onOpenChange(nextOpen);
  }

  function toggleFamily(family: string) {
    setPreferredFamilies((current) => {
      if (current.includes(family)) {
        return current.filter((item) => item !== family);
      }

      if (current.length >= 8) {
        setError('En fazla 8 koku ailesi seçebilirsiniz.');
        return current;
      }

      setError('');
      return [...current, family];
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    const trimmedName = fullName.trim();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 2) {
      setError('Ad soyad en az 2 karakter olmalıdır.');
      return;
    }

    if (!trimmedPhone) {
      setError('Telefon numarası zorunludur.');
      return;
    }

    const preferredNotes = preferredNotesText
      .split(/[,\n]/)
      .map((note) => note.trim())
      .filter(Boolean);

    if (preferredNotes.length > 25) {
      setError('En fazla 25 koku notası ekleyebilirsiniz.');
      return;
    }

    const input: CreateCustomerInput = {
      fullName: trimmedName,
      phone: trimmedPhone,
      contactChannel,
      preferredFamilies,
      preferredNotes,
      loyaltyNote: loyaltyNote.trim() || null,
      kvkkConsent,
    };

    setSubmitting(true);

    try {
      await customersApi.create(input);
      resetForm();
      onOpenChange(false);
      onCreated();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'Müşteri oluşturulurken beklenmeyen bir hata oluştu.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Yeni müşteri ekle</DialogTitle>
          <DialogDescription>
            Müşteri bilgilerini ve koku tercihlerini kaydedin.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="customer-name" className="text-sm font-medium">
                Ad soyad *
              </label>
              <Input
                id="customer-name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Örn. Ayşe Yılmaz"
                minLength={2}
                maxLength={120}
                required
                className="h-11"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="customer-phone" className="text-sm font-medium">
                Telefon numarası *
              </label>
              <Input
                id="customer-phone"
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="05xxxxxxxxx"
                required
                className="h-11"
              />
              <p className="text-xs text-crm-muted">
                +90 önekli veya boşluklu girişler API tarafından normalize edilir.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="customer-channel" className="text-sm font-medium">
              İletişim kanalı
            </label>
            <select
              id="customer-channel"
              value={contactChannel}
              onChange={(event) =>
                setContactChannel(event.target.value as ContactChannel)
              }
              className="h-11 w-full rounded-lg border border-crm-border bg-white px-3 text-sm outline-none focus:border-crm-focus"
            >
              {CHANNEL_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">
              Tercih edilen koku aileleri
            </legend>
            <p className="text-xs text-crm-muted">
              En fazla 8 seçenek işaretleyebilirsiniz.
            </p>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {FAMILY_OPTIONS.map((family) => (
                <label
                  key={family.value}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-crm-border p-3 text-sm transition hover:bg-crm-subtle"
                >
                  <input
                    type="checkbox"
                    checked={preferredFamilies.includes(family.value)}
                    onChange={() => toggleFamily(family.value)}
                    className="size-4 accent-crm-primary"
                  />
                  {family.label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="space-y-2">
            <label htmlFor="customer-notes" className="text-sm font-medium">
              Koku notaları
            </label>
            <Input
              id="customer-notes"
              value={preferredNotesText}
              onChange={(event) => setPreferredNotesText(event.target.value)}
              placeholder="Vanilya, yasemin, bergamot"
              className="h-11"
            />
            <p className="text-xs text-crm-muted">
              Notaları virgülle ayırın. En fazla 25 nota ekleyebilirsiniz.
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor="customer-loyalty-note" className="text-sm font-medium">
              Sadakat / servis notu
            </label>
            <textarea
              id="customer-loyalty-note"
              value={loyaltyNote}
              onChange={(event) => setLoyaltyNote(event.target.value)}
              placeholder="Müşterinin alışveriş ve koku tercihleri hakkında servis notu..."
              maxLength={1000}
              rows={3}
              className="w-full rounded-lg border border-crm-border bg-white px-3 py-2 text-sm outline-none focus:border-crm-focus"
            />
            <p className="text-xs text-crm-muted">
              En fazla 1000 karakter. Bu alana özel nitelikli kişisel veri yazmayın.
            </p>
          </div>

          <div className="rounded-lg border border-crm-border p-4">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={kvkkConsent}
                onChange={(event) => setKvkkConsent(event.target.checked)}
                className="mt-1 size-4 accent-crm-primary"
              />
              <span className="text-sm text-crm-primary">
                Müşterinin KVKK aydınlatma ve iletişim onayı verdiğini
                doğruladım.
                <span className="mt-1 block text-xs text-crm-muted">
                  Yalnızca gerçek onay alındıysa işaretleyin.
                </span>
              </span>
            </label>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <DialogFooter>
            <button
              type="button"
              onClick={() => handleOpenChange(false)}
              disabled={submitting}
              className="min-h-10 rounded-lg border border-crm-border px-4 text-sm font-medium text-crm-primary hover:bg-crm-subtle disabled:opacity-50"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-10 rounded-lg bg-crm-primary px-5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? 'Kaydediliyor...' : 'Müşteriyi kaydet'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
