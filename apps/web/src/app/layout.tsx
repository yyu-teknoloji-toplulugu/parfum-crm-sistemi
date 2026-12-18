
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { QueryProvider } from '@/components/providers/query-provider';

export const metadata: Metadata = {
  title: 'D&P Perfumum CRM',
  description: 'Müşteri İlişkileri Yönetimi ve Geçmiş Sipariş Sorgulama Paneli',
};

interface RootLayoutProps {
  children: ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="tr">
      <body className="min-h-screen bg-neutral-50 text-neutral-950 antialiased">
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
