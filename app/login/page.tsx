'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Eye,
  Loader2,
  Network,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { ThemeToggleButton } from '../../components/ThemeProvider';
import { LoginTopologyPreview } from '../../components/LoginTopologyPreview';

const DEMO_ACCOUNTS = [
  {
    label: 'Админ',
    email: 'admin@test.local',
    password: 'Admin123!',
    icon: ShieldCheck,
  },
  {
    label: 'Инженер',
    email: 'engineer@test.local',
    password: 'Engineer123!',
    icon: UserCheck,
  },
  {
    label: 'Наблюдатель',
    email: 'viewer@test.local',
    password: 'Viewer123!',
    icon: Eye,
  },
] as const;

type AuthMode = 'login' | 'register';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
  };

  const performLogin = async (loginEmail: string, loginPassword: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Не удалось выполнить вход.');
        setLoading(false);
        return;
      }

      router.push('/diagrams');
      router.refresh();
    } catch {
      setError('Ошибка сети. Повторите попытку.');
      setLoading(false);
    }
  };

  const performRegister = async () => {
    setError(null);
    if (password !== confirmPassword) {
      setError('Пароли не совпадают.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ name, email, password }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Не удалось создать аккаунт.');
        setLoading(false);
        return;
      }

      router.push('/diagrams');
      router.refresh();
    } catch {
      setError('Ошибка сети. Повторите попытку.');
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'register') {
      await performRegister();
    } else {
      await performLogin(email, password);
    }
  };

  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-12 dark:bg-slate-950">
      {/* Left Interactive Topology Stage */}
      <section
        aria-label="Превью сетевой топологии"
        className="hidden border-r border-slate-200 lg:col-span-7 lg:block dark:border-slate-800"
      >
        <LoginTopologyPreview />
      </section>

      {/* Right Authentication Column */}
      <div className="flex min-h-screen flex-col lg:col-span-5">
        <header className="flex items-center justify-between px-6 py-5 lg:justify-end">
          <div className="flex items-center gap-2 text-slate-900 lg:hidden dark:text-white">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-700 text-white dark:bg-blue-600">
              <Network className="h-3.5 w-3.5" />
            </span>
            <span className="text-base font-bold tracking-tight">TopoLens</span>
          </div>
          <ThemeToggleButton />
        </header>

        <main className="mx-auto flex w-full max-w-[416px] flex-1 flex-col justify-center px-6 pb-14 pt-2">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {mode === 'register' ? 'Регистрация' : 'Вход в TopoLens'}
          </h2>

          {/* Mode Switcher */}
          <div
            role="tablist"
            aria-label="Способ авторизации"
            className="mt-6 grid grid-cols-2 rounded-lg bg-slate-100 p-1 dark:bg-slate-900"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`rounded-md py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Вход
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={`rounded-md py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Регистрация
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Имя
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Иван Петров"
                  className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.ru"
                className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Пароль
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={mode === 'register' ? 6 : 1}
                autoComplete={
                  mode === 'register' ? 'new-password' : 'current-password'
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  mode === 'register' ? 'Минимум 6 символов' : '••••••••'
                }
                className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Повторите пароль
                </label>
                <input
                  id="auth-confirm-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500 dark:focus-visible:ring-offset-slate-950"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <span>
                  {mode === 'register' ? 'Создать аккаунт' : 'Войти'}
                </span>
              )}
            </button>
          </form>

          {/* Compact Demo Quick-Login Buttons */}
          <div className="mt-8 border-t border-slate-200/80 pt-6 dark:border-slate-800">
            <p className="mb-3 text-xs font-medium text-slate-500 dark:text-slate-400">
              Демо-доступ
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const Icon = acc.icon;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={loading}
                    title={`${acc.label}: ${acc.email}`}
                    onClick={() => {
                      setMode('login');
                      setEmail(acc.email);
                      setPassword(acc.password);
                      void performLogin(acc.email, acc.password);
                    }}
                    className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-700 transition-colors whitespace-nowrap hover:border-blue-600 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-blue-500 dark:hover:bg-blue-950/60 dark:hover:text-blue-300"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{acc.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
