'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Copy,
  Download,
  FolderOpen,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { UserRole } from '../src/db/schema';

export interface DiagramListItem {
  id: number;
  ownerId: number;
  ownerName: string;
  ownerEmail: string;
  title: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  devicesCount: number;
  linksCount: number;
  canEdit: boolean;
  canDelete: boolean;
}

interface DiagramsDashboardProps {
  userRole: UserRole;
  initialDiagrams: DiagramListItem[];
}

export function DiagramsDashboard({
  userRole,
  initialDiagrams,
}: DiagramsDashboardProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [items, setItems] = useState<DiagramListItem[]>(initialDiagrams);
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);

  // Rename modal
  const [editingItem, setEditingItem] = useState<DiagramListItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirmation modal
  const [deletingItem, setDeletingItem] = useState<DiagramListItem | null>(null);

  const canCreate = userRole === 'admin' || userRole === 'engineer';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.ownerName.toLowerCase().includes(q)
    );
  }, [items, search]);

  const totalDevices = useMemo(
    () => items.reduce((s, d) => s + d.devicesCount, 0),
    [items]
  );
  const totalLinks = useMemo(
    () => items.reduce((s, d) => s + d.linksCount, 0),
    [items]
  );

  const refreshList = async () => {
    const res = await fetch('/api/diagrams');
    if (res.ok) {
      const data = await res.json();
      setItems(data.diagrams || []);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setError(null);
    setCreating(true);
    try {
      const res = await fetch('/api/diagrams', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          title: newTitle.trim(),
          description: newDesc.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Не удалось создать схему.');
        setCreating(false);
        return;
      }
      setCreateOpen(false);
      setNewTitle('');
      setNewDesc('');
      router.push(`/diagrams/${data.diagram.id}`);
    } catch {
      setError('Ошибка сети при создании схемы.');
    } finally {
      setCreating(false);
    }
  };

  const handleRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editTitle.trim()) return;
    setSavingEdit(true);
    setError(null);
    try {
      const res = await fetch(`/api/diagrams/${editingItem.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          title: editTitle.trim(),
          description: editDesc.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Не удалось обновить схему.');
        return;
      }
      setItems((prev) =>
        prev.map((d) =>
          d.id === editingItem.id
            ? {
                ...d,
                title: data.diagram.title,
                description: data.diagram.description,
                updatedAt: data.diagram.updatedAt,
              }
            : d
        )
      );
      setEditingItem(null);
      setNotice('Название схемы обновлено.');
    } catch {
      setError('Ошибка сети при переименовании.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDuplicate = async (item: DiagramListItem) => {
    setBusyId(item.id);
    setError(null);
    try {
      const res = await fetch(`/api/diagrams/${item.id}/duplicate`, {
        method: 'POST',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Не удалось дублировать схему.');
        return;
      }
      await refreshList();
      setNotice(`Создана копия «${data.diagram.title}».`);
    } catch {
      setError('Ошибка сети при дублировании.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    setBusyId(deletingItem.id);
    setError(null);
    try {
      const res = await fetch(`/api/diagrams/${deletingItem.id}`, {
        method: 'DELETE',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Не удалось удалить схему.');
        return;
      }
      setItems((prev) => prev.filter((d) => d.id !== deletingItem.id));
      setNotice(`Схема «${deletingItem.title}» удалена.`);
      setDeletingItem(null);
    } catch {
      setError('Ошибка сети при удалении.');
    } finally {
      setBusyId(null);
    }
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await fetch('/api/diagrams', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify(parsed),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Ошибка валидации JSON-файла.');
        return;
      }
      await refreshList();
      setNotice(`Схема «${data.diagram.title}» импортирована.`);
    } catch {
      setError('Не удалось прочитать JSON-файл.');
    }
  };

  return (
    <main className="mx-auto max-w-[1440px] px-6 py-8">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Схемы сетевых топологий
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            <span>Схем: {items.length}</span>
            <span aria-hidden="true">·</span>
            <span>Устройств: {totalDevices}</span>
            <span aria-hidden="true">·</span>
            <span>Связей: {totalLinks}</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {canCreate && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportJson}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Импорт JSON</span>
              </button>

              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>Создать схему</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Alerts */}
      {error && (
        <div
          role="alert"
          className="mt-5 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Закрыть ошибку"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="mt-5 flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Закрыть уведомление"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search Bar */}
      <div className="mt-6 flex items-center justify-between gap-4">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            aria-label="Поиск схем"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по названию, описанию или автору..."
            className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Diagrams Table */}
      <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              {items.length === 0
                ? 'У вас пока нет сетевых схем'
                : 'Схемы по заданному фильтру не найдены'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {canCreate
                ? 'Создайте новую схему или импортируйте готовую топологию из JSON.'
                : 'Доступные для просмотра схемы появятся в этом списке.'}
            </p>
            {canCreate && items.length === 0 && (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <Plus className="h-4 w-4" />
                <span>Создать первую схему</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3">Название и описание</th>
                  <th className="px-4 py-3 whitespace-nowrap">Автор</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    Устройства
                  </th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    Связи
                  </th>
                  <th className="px-4 py-3 whitespace-nowrap">Изменена</th>
                  <th className="px-5 py-3 text-right whitespace-nowrap">
                    Действия
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-3.5 max-w-md">
                      <Link
                        href={`/diagrams/${item.id}`}
                        className="font-semibold text-slate-900 hover:text-blue-700 dark:text-white dark:hover:text-blue-400"
                      >
                        {item.title}
                      </Link>
                      {item.description && (
                        <p className="mt-0.5 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                          {item.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap dark:text-slate-300">
                      {item.ownerName}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-slate-100">
                      {item.devicesCount}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-medium tabular-nums text-slate-600 dark:text-slate-400">
                      {item.linksCount}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap dark:text-slate-400">
                      {new Date(item.updatedAt).toLocaleString('ru-RU', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          href={`/diagrams/${item.id}`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 hover:border-blue-600 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-blue-500 dark:hover:text-blue-400"
                        >
                          <FolderOpen className="h-3.5 w-3.5" />
                          <span>Открыть</span>
                        </Link>

                        <a
                          href={`/api/diagrams/${item.id}/export`}
                          title={`Экспорт JSON «${item.title}»`}
                          aria-label={`Экспорт JSON «${item.title}»`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>

                        {item.canEdit && (
                          <button
                            type="button"
                            title={`Переименовать «${item.title}»`}
                            aria-label={`Переименовать «${item.title}»`}
                            onClick={() => {
                              setEditingItem(item);
                              setEditTitle(item.title);
                              setEditDesc(item.description);
                            }}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}

                        {canCreate && (
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            title={`Дублировать «${item.title}»`}
                            aria-label={`Дублировать «${item.title}»`}
                            onClick={() => void handleDuplicate(item)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 dark:hover:bg-slate-800 dark:hover:text-white"
                          >
                            {busyId === item.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}

                        {item.canDelete && (
                          <button
                            type="button"
                            title={`Удалить «${item.title}»`}
                            aria-label={`Удалить «${item.title}»`}
                            onClick={() => setDeletingItem(item)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Modal */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2
                id="create-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Новая схема сети
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Закрыть окно"
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="new-diag-title"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Название схемы
                </label>
                <input
                  id="new-diag-title"
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Например, Сеть филиала №3"
                  className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="new-diag-desc"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Описание
                </label>
                <textarea
                  id="new-diag-desc"
                  rows={3}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Краткое назначение сегмента или площадки..."
                  className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Создать и открыть</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rename Modal */}
      {editingItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rename-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2
                id="rename-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Переименовать схему
              </h2>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                aria-label="Закрыть окно"
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleRename} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="edit-diag-title"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Название
                </label>
                <input
                  id="edit-diag-title"
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-diag-desc"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Описание
                </label>
                <textarea
                  id="edit-diag-desc"
                  rows={3}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {savingEdit && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Сохранить</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2
              id="delete-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-white"
            >
              Удалить схему?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Схема «{deletingItem.title}», все её устройства ({deletingItem.devicesCount}) и связи ({deletingItem.linksCount}) будут удалены без возможности восстановления.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingItem(null)}
                className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Отмена
              </button>
              <button
                type="button"
                disabled={busyId === deletingItem.id}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {busyId === deletingItem.id && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>Удалить</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
