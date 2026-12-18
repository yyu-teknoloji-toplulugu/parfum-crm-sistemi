
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ApiError, authApi } from '@/lib/api-client';

const loginSchema = z.object({
  email: z.string().email('Geçerli bir e-posta adresi girin.').max(255),
  password: z.string().min(1, 'Şifre boş olamaz.').max(128),
});

type LoginFormData = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const [message, setMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  async function onSubmit(data: LoginFormData) {
    setMessage('');

    try {
      await authApi.login(data);
      router.replace('/dashboard');
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          setMessage('E-posta veya parola hatalı.');
        } else if (error.status === 429) {
          setMessage('Çok fazla giriş denemesi yaptınız. Lütfen daha sonra tekrar deneyin.');
        } else {
          setMessage(error.message);
        }
      } else {
        setMessage('Sunucuya bağlanılamadı. Lütfen bağlantınızı kontrol edin.');
      }
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-crm-canvas px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-crm-primary text-xl font-bold tracking-wide text-white shadow-lg">
            D&P
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-crm-primary">
            Personel Girişi
          </h1>

          <p className="mt-2 text-sm text-crm-muted">
            D&P Perfumum Yönetim Paneli
          </p>
        </div>

        <Card className="border-crm-border bg-white shadow-sm">
          <CardHeader className="px-6 pt-6">
            <CardTitle className="text-lg font-semibold text-crm-primary">
              Hesabınıza giriş yapın
            </CardTitle>
            <CardDescription>
              Devam etmek için personel bilgilerinizi girin.
            </CardDescription>
          </CardHeader>

          <CardContent className="px-6 pb-6">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
              <div>
                <label htmlFor="email" className="mb-2 block text-sm font-medium text-crm-ink">
                  E-posta adresi
                </label>

                <div className="relative">
                  <Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-crm-muted" />
                  <Input
                    id="email"
                    type="email"
                    autoComplete="username"
                    placeholder="ornek@dpperfumum.com"
                    aria-invalid={!!errors.email}
                    className="h-11 border-crm-border pl-10"
                    {...register('email')}
                  />
                </div>

                {errors.email && (
                  <p role="alert" className="mt-1 text-sm text-red-600">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="password" className="mb-2 block text-sm font-medium text-crm-ink">
                  Şifre
                </label>

                <div className="relative">
                  <LockKeyhole size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-crm-muted" />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Şifrenizi girin"
                    aria-invalid={!!errors.password}
                    className="h-11 border-crm-border pl-10 pr-11"
                    {...register('password')}
                  />

                  <button
                    type="button"
                    aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-crm-muted hover:text-crm-primary"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>

                {errors.password && (
                  <p role="alert" className="mt-1 text-sm text-red-600">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="h-11 w-full bg-crm-primary text-white hover:bg-crm-primary/90"
              >
                {isSubmitting ? 'Giriş yapılıyor...' : 'Giriş Yap'}
              </Button>

              {message && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {message}
                </p>
              )}
            </form>
          </CardContent>
        </Card>

        <p className="mt-6 text-center text-xs text-crm-muted">
          © 2026 D&P Perfumum — Yetkili Personel Kullanımı
        </p>
      </div>
    </main>
  );
}
