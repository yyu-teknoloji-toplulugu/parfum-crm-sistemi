
'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  ShoppingBag,
  FlaskConical,
  Search,
  Menu,
  X,
  LockKeyhole,
  LogOut,
  UserCircle,
} from 'lucide-react';

import type { ReactNode } from 'react';
import { ApiError, authApi, type AuthUser } from '@/lib/api-client';

interface DashboardLayoutProps {
  children: ReactNode;
}

export default function DashboardLayout({
  children,
}: DashboardLayoutProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [logoutError, setLogoutError] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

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

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
      }

      if (event.key === 'Escape') {
        setMenuOpen(false);
        searchRef.current?.blur();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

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
            aria-current={pathname === '/dashboard' ? 'page' : undefined}
            className={`flex min-h-12 items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-11 ${
              pathname === '/dashboard' ? 'bg-white/15 text-white' : 'text-gray-200'
            }`}
          >
            <LayoutDashboard size={20} />
            <span className="md:hidden xl:inline">Dashboard</span>
          </Link>

          <Link
            href="/products"
            onClick={() => setMenuOpen(false)}
            aria-current={pathname?.startsWith('/products') ? 'page' : undefined}
            title="Parfüm Kataloğu"
            className={`flex min-h-12 items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-focus xl:min-h-11 ${
              pathname?.startsWith('/products')
                ? 'bg-white/15 text-white'
                : 'text-gray-200'
            }`}
          >
            <FlaskConical size={20} />
            <span className="md:hidden xl:inline">Parfüm Kataloğu</span>
          </Link>

          <div
            aria-disabled="true"
            title="Müşteri ekranı sonraki geliştirme aşamasında"
            className="flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-3 text-sm text-gray-400"
          >
            <Users size={20} />
            <span className="md:hidden xl:inline">Müşteriler</span>
            <LockKeyhole size={13} className="ml-auto hidden xl:block" />
          </div>

          <div
            aria-disabled="true"
            title="Sipariş ekranı sonraki geliştirme aşamasında"
            className="flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-3 text-sm text-gray-400"
          >
            <ShoppingBag size={20} />
            <span className="md:hidden xl:inline">Siparişler</span>
            <LockKeyhole size={13} className="ml-auto hidden xl:block" />
          </div>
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

          <div className="relative w-full max-w-xl">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-crm-muted"
            />
            <input
              ref={searchRef}
              type="search"
              placeholder="Müşteri veya sipariş ara..."
              aria-label="Hızlı arama"
              className="h-11 w-full rounded-lg border border-crm-border bg-crm-canvas pl-10 pr-16 text-sm outline-none transition focus:border-crm-focus focus:ring-2 focus:ring-blue-100"
            /></div>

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
