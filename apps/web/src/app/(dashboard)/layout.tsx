
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  ShoppingBag,
  Menu,
  X,
  LogOut,
  UserCircle,
} from 'lucide-react';

import type { ReactNode } from 'react';
import { ApiError, authApi, type AuthUser } from '@/lib/api-client';
import { QuickCustomerSearch } from '@/components/crm/QuickCustomerSearch';

interface DashboardLayoutProps {
  children: ReactNode;
}

export default function DashboardLayout({
  children,
}: DashboardLayoutProps) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [logoutError, setLogoutError] = useState('');


  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        // apiRequest accessToken yoksa otomatik olarak /api/auth/refresh dener.
        const currentUser = await authApi.me();

        if (active) {
          setUser(currentUser);
        }
      } catch (error) {
        if (active) {
          if (error instanceof ApiError && error.status === 401) {
            router.replace('/login');
          } else {
            setLogoutError(
              'Oturum doğrulanamadı. Bağlantınızı kontrol edip sayfayı yenileyin.',
            );
          }
        }
      } finally {
        if (active) setIsCheckingAuth(false);
      }
    }

    void checkSession();

    return () => {
      active = false;
    };
  }, [router]);


  async function handleLogout() {
    setLogoutError('');

    try {
      await authApi.logout();
      router.replace('/login');
    } catch {
      setLogoutError('Çıkış yapılırken bir hata oluştu. Tekrar deneyin.');
    }
  }

  if (isCheckingAuth) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-crm-canvas">
        <p className="text-sm font-medium text-crm-muted">
          Oturum kontrol ediliyor...
        </p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-crm-canvas">
        <p className="text-sm text-crm-muted">
          Oturum doğrulanamadı. Giriş sayfasına yönlendiriliyorsunuz...
        </p>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-crm-canvas">
      {menuOpen && (
        <button
          type="button"
          aria-label="Menüyü kapat"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-crm-sidebar p-5 text-white transition-transform duration-200 md:w-[72px] md:translate-x-0 xl:w-60 ${
          menuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="text-xl font-bold tracking-wide">
            <span className="xl:hidden">D&P</span>
            <span className="hidden xl:inline">D&P Perfumum</span>
          </div>

          <button
            type="button"
            aria-label="Menüyü kapat"
            onClick={() => setMenuOpen(false)}
            className="rounded-lg p-2 hover:bg-white/10 md:hidden"
          >
            <X size={20} />
          </button>
        </div>

        <p className="mt-2 hidden text-sm text-gray-300 xl:block">
          Yönetim Paneli
        </p>

        <nav className="mt-10 space-y-3">
          <Link
            href="/dashboard"
            onClick={() => setMenuOpen(false)}
            className="flex items-center gap-3 rounded-lg bg-white/10 px-3 py-3 text-sm font-medium hover:bg-white/15"
          >
            <LayoutDashboard size={20} />
            <span className="md:hidden xl:inline">Dashboard</span>
          </Link>

        <Link
  href="/customers"
  onClick={() => setMenuOpen(false)}
  className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-white transition hover:bg-white/10"
>
  <Users size={20} />
  <span className="md:hidden xl:inline">Müşteriler</span>
</Link>

          <Link href="/orders" onClick={() => setMenuOpen(false)} className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-white transition hover:bg-white/10"><ShoppingBag size={20} /><span className="md:hidden xl:inline">Siparişler</span></Link>
        </nav>

        <div className="mt-auto border-t border-white/10 pt-4">
          <div className="mb-4 flex items-center gap-3">
            <UserCircle size={24} className="shrink-0 text-gray-300" />
            <div className="hidden min-w-0 xl:block">
              <p className="truncate text-sm font-medium">{user.fullName}</p>
              <p className="text-xs text-gray-400">
                {user.role === 'OWNER' ? 'Dükkan Sahibi' : 'Personel'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm text-gray-300 transition hover:bg-white/10 hover:text-white"
          >
            <LogOut size={19} />
            <span className="md:hidden xl:inline">Çıkış Yap</span>
          </button>

          <p className="mt-3 hidden text-xs text-gray-400 xl:block">
            D&P Perfumum CRM
            <br />
            Yetkili Personel Paneli
          </p>
        </div>
      </aside>

      <div className="min-h-screen md:ml-[72px] xl:ml-60">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-crm-border bg-white px-4 md:px-6">
          <button
            type="button"
            aria-label="Menüyü aç"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
            className="rounded-lg p-2 text-crm-primary hover:bg-crm-subtle md:hidden"
          >
            <Menu size={22} />
          </button>

          <QuickCustomerSearch />

          <div className="hidden whitespace-nowrap text-sm font-medium text-crm-primary sm:block">
            Yönetim Paneli
          </div>
        </header>

        {logoutError && (
          <div role="alert" className="mx-4 mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 md:mx-6">
            {logoutError}
          </div>
        )}

        <main className="min-h-[calc(100vh-64px)] p-4 md:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
