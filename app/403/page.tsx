import Link from 'next/link';
import { ShieldAlert, ArrowLeft } from 'lucide-react';

export default function ForbiddenPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-16 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
          <ShieldAlert className="h-6 w-6 shrink-0" />
          <span className="font-mono text-sm font-semibold tabular-nums">
            Ошибка 403
          </span>
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Недостаточно прав доступа
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          У вашей учётной записи нет разрешения на просмотр этого раздела или
          выполнение запрошенной операции. Обратитесь к администратору системы.
        </p>
        <div className="mt-6 flex items-center gap-3">
          <Link
            href="/diagrams"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Вернуться к схемам</span>
          </Link>
          <Link
            href="/login"
            className="inline-flex h-10 items-center rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Сменить аккаунт
          </Link>
        </div>
      </div>
    </main>
  );
}
