'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Loader2,
  Plus,
  Save,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { ROLE_LABELS } from '../lib/device-catalog';
import type { UserRole } from '../src/db/schema';
import { DeviceIcon } from './DeviceIcon';
import { LocalDateText } from './LocalDateText';
import type { DeviceTypeRecord } from './editor/types';

export interface AdminUserItem {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

interface AdminConsoleProps {
  currentAdminId: number;
  initialUsers: AdminUserItem[];
  initialDeviceTypes: DeviceTypeRecord[];
}

export function AdminConsole({
  currentAdminId,
  initialUsers,
  initialDeviceTypes,
}: AdminConsoleProps) {
  const [tab, setTab] = useState<'users' | 'deviceTypes'>('users');
  const [usersList, setUsersList] = useState<AdminUserItem[]>(initialUsers);
  const [deviceTypesList, setDeviceTypesList] =
    useState<DeviceTypeRecord[]>(initialDeviceTypes);
  const [savingId, setSavingId] = useState<number | string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create user modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('engineer');
  const [creating, setCreating] = useState(false);

  // Create & delete device type modal state
  const [createTypeOpen, setCreateTypeOpen] = useState(false);
  const [newTypeCode, setNewTypeCode] = useState('');
  const [newTypeLabel, setNewTypeLabel] = useState('');
  const [newTypePorts, setNewTypePorts] = useState(4);
  const [newTypeVendor, setNewTypeVendor] = useState('');
  const [newTypeModel, setNewTypeModel] = useState('');
  const [newTypeDescription, setNewTypeDescription] = useState('');
  const [creatingType, setCreatingType] = useState(false);
  const [deleteTypeTarget, setDeleteTypeTarget] =
    useState<DeviceTypeRecord | null>(null);
  const [deletingType, setDeletingType] = useState(false);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          name: newName.trim(),
          email: newEmail.trim(),
          password: newPassword,
          role: newRole,
          isActive: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Не удалось создать пользователя.');
        return;
      }
      setUsersList((prev) => [data.user, ...prev]);
      setCreateOpen(false);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewRole('engineer');
      setNotice(`Пользователь ${data.user.email} создан.`);
    } catch {
      setError('Ошибка сети при создании пользователя.');
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateUser = async (
    userId: number,
    patch: { role?: UserRole; isActive?: boolean }
  ) => {
    setSavingId(userId);
    setError(null);
    try {
      const res = await fetch(`/api/users/${userId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Не удалось обновить пользователя.');
        return;
      }
      setUsersList((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, ...data.user } : u))
      );
      setNotice('Права пользователя обновлены.');
    } catch {
      setError('Ошибка сети при обновлении пользователя.');
    } finally {
      setSavingId(null);
    }
  };

  const handleDeviceTypeField = (
    code: DeviceTypeRecord['code'],
    patch: Partial<DeviceTypeRecord>
  ) => {
    setDeviceTypesList((prev) =>
      prev.map((dt) => (dt.code === code ? { ...dt, ...patch } : dt))
    );
  };

  const handleSaveDeviceType = async (dt: DeviceTypeRecord) => {
    setSavingId(dt.code);
    setError(null);
    try {
      const res = await fetch('/api/device-types', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify(dt),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Не удалось сохранить тип устройства.');
        return;
      }
      setNotice(`Справочник обновлён: ${data.deviceType.label}.`);
    } catch {
      setError('Ошибка сети при сохранении справочника.');
    } finally {
      setSavingId(null);
    }
  };

  const handleCreateDeviceType = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreatingType(true);
    try {
      const normalizedCode = newTypeCode.trim().toLowerCase();
      const res = await fetch('/api/device-types', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          code: normalizedCode,
          label: newTypeLabel.trim(),
          defaultPorts: newTypePorts,
          defaultVendor: newTypeVendor.trim(),
          defaultModel: newTypeModel.trim(),
          description: newTypeDescription.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Не удалось создать тип устройства.');
        return;
      }
      setDeviceTypesList((prev) => [...prev, data.deviceType]);
      setCreateTypeOpen(false);
      setNewTypeCode('');
      setNewTypeLabel('');
      setNewTypePorts(4);
      setNewTypeVendor('');
      setNewTypeModel('');
      setNewTypeDescription('');
      setNotice(`Добавлен тип устройства: ${data.deviceType.label}.`);
    } catch {
      setError('Ошибка сети при создании типа устройства.');
    } finally {
      setCreatingType(false);
    }
  };

  const handleConfirmDeleteDeviceType = async () => {
    if (!deleteTypeTarget) return;
    setDeletingType(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/device-types?code=${encodeURIComponent(deleteTypeTarget.code)}`,
        {
          method: 'DELETE',
          headers: {
            'X-Requested-With': 'XMLHttpRequest',
          },
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Не удалось удалить тип устройства.');
        setDeleteTypeTarget(null);
        return;
      }
      setDeviceTypesList((prev) =>
        prev.filter((dt) => dt.code !== deleteTypeTarget.code)
      );
      setNotice(`Тип устройства «${deleteTypeTarget.label}» удалён.`);
      setDeleteTypeTarget(null);
    } catch {
      setError('Ошибка сети при удалении типа устройства.');
    } finally {
      setDeletingType(false);
    }
  };

  return (
    <main className="mx-auto max-w-[1440px] px-6 py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Панель администратора
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Управление учётными записями, ролями доступа и справочником типов
            сетевого оборудования
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div
            role="tablist"
            className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'users'}
              onClick={() => setTab('users')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'users'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Пользователи ({usersList.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'deviceTypes'}
              onClick={() => setTab('deviceTypes')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'deviceTypes'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Справочник устройств ({deviceTypesList.length})
            </button>
          </div>

          {tab === 'users' ? (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Добавить пользователя</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCreateTypeOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Добавить тип</span>
            </button>
          )}
        </div>
      </div>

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
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Закрыть уведомление"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {tab === 'users' ? (
        <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3">Пользователь</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Роль</th>
                  <th className="px-4 py-3">Статус</th>
                  <th className="px-4 py-3">Создан</th>
                  <th className="px-5 py-3 text-right">Доступ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {usersList.map((u) => {
                  const isSelf = u.id === currentAdminId;
                  return (
                    <tr
                      key={u.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-white">
                        {u.name}
                        {isSelf && (
                          <span className="ml-2 text-xs font-normal text-slate-400">
                            (вы)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-300">
                        {u.email}
                      </td>
                      <td className="px-4 py-3.5">
                        <select
                          aria-label={`Роль для ${u.email}`}
                          disabled={isSelf || savingId === u.id}
                          value={u.role}
                          onChange={(e) =>
                            void handleUpdateUser(u.id, {
                              role: e.target.value as UserRole,
                            })
                          }
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 disabled:opacity-55 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        >
                          <option value="admin">{ROLE_LABELS.admin}</option>
                          <option value="engineer">
                            {ROLE_LABELS.engineer}
                          </option>
                          <option value="viewer">{ROLE_LABELS.viewer}</option>
                        </select>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium">
                        {u.isActive ? (
                          <span className="text-emerald-700 dark:text-emerald-400">
                            Активен
                          </span>
                        ) : (
                          <span className="text-red-600 dark:text-red-400">
                            Заблокирован
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        <LocalDateText value={u.createdAt} mode="date" />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={isSelf || savingId === u.id}
                          onClick={() =>
                            void handleUpdateUser(u.id, {
                              isActive: !u.isActive,
                            })
                          }
                          className={`inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium transition-colors disabled:opacity-40 whitespace-nowrap ${
                            u.isActive
                              ? 'border-red-200 text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40'
                              : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/60 dark:text-emerald-400 dark:hover:bg-emerald-950/40'
                          }`}
                        >
                          {u.isActive ? 'Заблокировать' : 'Разблокировать'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3">Код</th>
                  <th className="px-4 py-3">Название типа</th>
                  <th className="px-4 py-3">Портов по умолч.</th>
                  <th className="px-4 py-3">Производитель</th>
                  <th className="px-4 py-3">Модель</th>
                  <th className="px-4 py-3">На схемах</th>
                  <th className="px-5 py-3 text-right">Действия</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {deviceTypesList.map((dt) => (
                  <tr key={dt.code}>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2 font-mono text-xs text-slate-700 dark:text-slate-300">
                        <DeviceIcon type={dt.code} className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                        <span>{dt.code}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        aria-label={`Название для ${dt.code}`}
                        value={dt.label}
                        onChange={(e) =>
                          handleDeviceTypeField(dt.code, {
                            label: e.target.value,
                          })
                        }
                        className="w-44 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        min={1}
                        max={128}
                        aria-label={`Портов по умолчанию для ${dt.code}`}
                        value={dt.defaultPorts}
                        onChange={(e) =>
                          handleDeviceTypeField(dt.code, {
                            defaultPorts: Math.max(
                              1,
                              Number(e.target.value) || 1
                            ),
                          })
                        }
                        className="w-20 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        aria-label={`Производитель для ${dt.code}`}
                        value={dt.defaultVendor}
                        onChange={(e) =>
                          handleDeviceTypeField(dt.code, {
                            defaultVendor: e.target.value,
                          })
                        }
                        className="w-36 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        aria-label={`Модель для ${dt.code}`}
                        value={dt.defaultModel}
                        onChange={(e) =>
                          handleDeviceTypeField(dt.code, {
                            defaultModel: e.target.value,
                          })
                        }
                        className="w-40 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {dt.usageCount ?? 0}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={savingId === dt.code}
                          onClick={() => void handleSaveDeviceType(dt)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 hover:border-blue-600 hover:text-blue-700 disabled:opacity-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          {savingId === dt.code ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Save className="h-3.5 w-3.5" />
                          )}
                          <span>Сохранить</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Удалить тип ${dt.label}`}
                          title={
                            (dt.usageCount ?? 0) > 0
                              ? `Используется на схемах: ${dt.usageCount}`
                              : `Удалить тип «${dt.label}»`
                          }
                          disabled={(dt.usageCount ?? 0) > 0 || savingId === dt.code}
                          onClick={() => setDeleteTypeTarget(dt)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-35 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-red-900/60 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create User Modal */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-user-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2
                id="create-user-title"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Новый пользователь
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
            <form onSubmit={handleCreateUser} className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="new-user-name"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Имя и фамилия
                </label>
                <input
                  id="new-user-name"
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Иван Петров"
                  className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="new-user-email"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Email
                </label>
                <input
                  id="new-user-email"
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="ivan@company.local"
                  className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="new-user-pass"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Пароль (от 8 символов)
                </label>
                <input
                  id="new-user-pass"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="new-user-role"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Роль доступа
                </label>
                <select
                  id="new-user-role"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="engineer">Инженер (редактор)</option>
                  <option value="viewer">Наблюдатель (только чтение)</option>
                  <option value="admin">Администратор</option>
                </select>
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
                  <span>Создать</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Device Type Modal */}
      {createTypeOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-device-type-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2
                id="create-device-type-title"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Новый тип устройства
              </h2>
              <button
                type="button"
                onClick={() => setCreateTypeOpen(false)}
                aria-label="Закрыть окно"
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={handleCreateDeviceType}
              className="mt-4 space-y-3.5"
            >
              <div>
                <label
                  htmlFor="new-type-code"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Код типа (латиница, цифры, _)
                </label>
                <input
                  id="new-type-code"
                  type="text"
                  required
                  pattern="[a-z][a-z0-9_]{1,39}"
                  value={newTypeCode}
                  onChange={(e) =>
                    setNewTypeCode(
                      e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '')
                    )
                  }
                  placeholder="load_balancer"
                  className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="new-type-label"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Название типа
                </label>
                <input
                  id="new-type-label"
                  type="text"
                  required
                  maxLength={120}
                  value={newTypeLabel}
                  onChange={(e) => setNewTypeLabel(e.target.value)}
                  placeholder="Балансировщик нагрузки"
                  className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label
                    htmlFor="new-type-ports"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Портов
                  </label>
                  <input
                    id="new-type-ports"
                    type="number"
                    required
                    min={1}
                    max={128}
                    value={newTypePorts}
                    onChange={(e) =>
                      setNewTypePorts(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div className="col-span-2">
                  <label
                    htmlFor="new-type-vendor"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Производитель
                  </label>
                  <input
                    id="new-type-vendor"
                    type="text"
                    maxLength={120}
                    value={newTypeVendor}
                    onChange={(e) => setNewTypeVendor(e.target.value)}
                    placeholder="F5 Networks"
                    className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="new-type-model"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Модель по умолчанию
                </label>
                <input
                  id="new-type-model"
                  type="text"
                  maxLength={120}
                  value={newTypeModel}
                  onChange={(e) => setNewTypeModel(e.target.value)}
                  placeholder="BIG-IP i4600"
                  className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="new-type-desc"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Описание
                </label>
                <textarea
                  id="new-type-desc"
                  rows={2}
                  maxLength={500}
                  value={newTypeDescription}
                  onChange={(e) => setNewTypeDescription(e.target.value)}
                  placeholder="Краткое назначение оборудования"
                  className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateTypeOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={creatingType}
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {creatingType && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Добавить</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Device Type Confirmation Modal */}
      {deleteTypeTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-device-type-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2
              id="delete-device-type-title"
              className="text-base font-semibold text-slate-900 dark:text-white"
            >
              Удалить тип устройства?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Тип «{deleteTypeTarget.label}» (
              <span className="font-mono">{deleteTypeTarget.code}</span>) будет
              удалён из справочника и палитры редактора.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingType}
                onClick={() => setDeleteTypeTarget(null)}
                className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Отмена
              </button>
              <button
                type="button"
                disabled={deletingType}
                onClick={() => void handleConfirmDeleteDeviceType()}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deletingType && (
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
