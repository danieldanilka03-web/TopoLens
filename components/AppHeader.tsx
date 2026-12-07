'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { ROLE_LABELS } from '../lib/device-catalog';
import type { UserRole } from '../src/db/schema';
import { ThemeToggleButton } from './ThemeProvider';

export interface HeaderUser {
  id: number;
  email: string;
  name: string;
  role: UserRole;
}

export function AppHeader({ user }: { user: HeaderUser }) {
  const pathname = usePathname();
  const [loggingOut, setLoggingOut] = React.useState(false);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
    } finally {
      window.location.assign('/login');
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-8 px-6">
        {/* Zone 1: Brand wordmark */}
        <Link
          href="/diagrams"
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-white"
        >
          TopoLens
        </Link>

        {/* Zone 2: Clean text nav links */}
        <nav
          aria-label="Основная навигация"
          className="flex items-center gap-6 text-sm font-medium"
        >
          <Link
            href="/diagrams"
            className={`whitespace-nowrap shrink-0 transition-colors ${
              pathname.startsWith('/diagrams')
                ? 'text-blue-700 underline underline-offset-8 decoration-2 dark:text-blue-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Схемы сетей
          </Link>
          {user.role === 'admin' && (
            <Link
              href="/admin"
              className={`whitespace-nowrap shrink-0 transition-colors ${
                pathname.startsWith('/admin')
                  ? 'text-blue-700 underline underline-offset-8 decoration-2 dark:text-blue-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Администрирование
            </Link>
          )}
        </nav>

        {/* Zone 3: User summary, theme toggle, sign out */}
        <div className="flex items-center gap-4 shrink-0">
          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {user.name}
            </span>
            <span aria-hidden="true">·</span>
            <span>{ROLE_LABELS[user.role]}</span>
          </div>
          <ThemeToggleButton />
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Выйти</span>
          </button>
        </div>
      </div>
    </header>
  );
}
