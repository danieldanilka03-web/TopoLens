'use client';

import React, { useState } from 'react';
import {
  Filter,
  Lock,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { DEVICE_CATALOG, DEVICE_TYPE_LIST } from '../../lib/device-catalog';
import type { DeviceTypeCode } from '../../src/db/schema';
import { DeviceIcon } from '../DeviceIcon';
import type { DeviceTypeRecord, EditorDevice, FilterState } from './types';

interface DevicePaletteProps {
  canEdit: boolean;
  deviceTypes: DeviceTypeRecord[];
  devices: EditorDevice[];
  matchedDeviceIds: Set<string>;
  isFilterActive: boolean;
  filter: FilterState;
  onFilterChange: (next: FilterState) => void;
  onAddDevice: (type: DeviceTypeCode) => void;
  onFocusDevice: (deviceId: string) => void;
}

export function DevicePalette({
  canEdit,
  deviceTypes,
  devices,
  matchedDeviceIds,
  isFilterActive,
  filter,
  onFilterChange,
  onAddDevice,
  onFocusDevice,
}: DevicePaletteProps) {
  const [activeTab, setActiveTab] = useState<'palette' | 'search'>(
    canEdit ? 'palette' : 'search'
  );

  const catalogItems = DEVICE_TYPE_LIST.map((fallback) => {
    const dbMatch = deviceTypes.find((dt) => dt.code === fallback.code);
    return {
      ...fallback,
      label: dbMatch?.label || fallback.label,
      defaultPorts: dbMatch?.defaultPorts ?? fallback.defaultPorts,
      defaultModel: dbMatch?.defaultModel || fallback.defaultModel,
    };
  });

  const uniqueVlans = Array.from(
    new Set(
      devices
        .flatMap((d) =>
          d.vlan
            .split(',')
            .map((v) => v.trim())
            .filter(Boolean)
        )
    )
  ).sort((a, b) => Number(a) - Number(b));

  const matchedDevices = devices.filter((d) => matchedDeviceIds.has(d.id));

  const handleDragStart = (
    event: React.DragEvent<HTMLButtonElement>,
    type: DeviceTypeCode
  ) => {
    if (!canEdit) return;
    event.dataTransfer.setData('application/topolens-device-type', type);
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <aside
      aria-label="Палитра устройств и поиск"
      className="flex h-full w-[264px] shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Segmented Tabs */}
      <div className="border-b border-slate-200 p-2.5 dark:border-slate-800">
        <div
          role="tablist"
          className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'palette'}
            onClick={() => setActiveTab('palette')}
            className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'palette'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Палитра
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'search'}
            onClick={() => setActiveTab('search')}
            className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'search'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Поиск{isFilterActive ? ` (${matchedDevices.length})` : ''}
          </button>
        </div>
      </div>

      {activeTab === 'palette' ? (
        <div className="flex-1 overflow-y-auto p-3">
          {!canEdit && (
            <div className="mb-3 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>Режим наблюдения: добавление устройств недоступно.</span>
            </div>
          )}

          <p className="mb-2.5 text-xs text-slate-500 dark:text-slate-400">
            Перетащите устройство на холст или нажмите для добавления.
          </p>

          <div className="space-y-1.5">
            {catalogItems.map((item) => (
              <button
                key={item.code}
                type="button"
                disabled={!canEdit}
                draggable={canEdit}
                onDragStart={(e) => handleDragStart(e, item.code)}
                onClick={() => canEdit && onAddDevice(item.code)}
                className="group flex w-full items-center gap-3 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left transition-colors hover:border-blue-500 hover:bg-blue-50/40 disabled:cursor-not-allowed disabled:opacity-55 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500 dark:hover:bg-slate-800/80"
              >
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-white"
                  style={{ backgroundColor: item.accentHex }}
                >
                  <DeviceIcon type={item.code} className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {item.label}
                  </div>
                  <div className="truncate font-mono text-[10px] text-slate-500 tabular-nums dark:text-slate-400">
                    {item.defaultPorts} порт. · {item.defaultModel}
                  </div>
                </div>
                {canEdit && (
                  <Plus className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-colors group-hover:text-blue-600 dark:group-hover:text-blue-400" />
                )}
              </button>
            ))}
          </div>

          <div className="mt-5 border-t border-slate-200 pt-3 text-[11px] leading-relaxed text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <p className="font-medium text-slate-700 dark:text-slate-300">
              Соединение портов
            </p>
            <p className="mt-1">
              Потяните линию от точки подключения одного устройства к точке
              другого. Дубли связей, петли и занятые порты блокируются
              автоматически.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col overflow-hidden p-3">
          {/* Search Input */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              aria-label="Поиск по имени, IP, MAC, модели"
              value={filter.query}
              onChange={(e) =>
                onFilterChange({ ...filter, query: e.target.value })
              }
              placeholder="Имя, IP, MAC, модель..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {filter.query && (
              <button
                type="button"
                aria-label="Очистить поиск"
                onClick={() => onFilterChange({ ...filter, query: '' })}
                className="absolute right-2 top-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Filters */}
          <div className="mt-3 space-y-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                <Filter className="h-3 w-3" />
                Фильтры
              </span>
              {isFilterActive && (
                <button
                  type="button"
                  onClick={() =>
                    onFilterChange({
                      query: '',
                      type: 'all',
                      status: 'all',
                      vlan: '',
                      connectivity: 'all',
                    })
                  }
                  className="text-[11px] font-medium text-blue-700 hover:underline dark:text-blue-400"
                >
                  Сбросить
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <select
                aria-label="Фильтр по типу устройства"
                value={filter.type}
                onChange={(e) =>
                  onFilterChange({
                    ...filter,
                    type: e.target.value as FilterState['type'],
                  })
                }
                className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[11px] text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="all">Все типы</option>
                {DEVICE_TYPE_LIST.map((dt) => (
                  <option key={dt.code} value={dt.code}>
                    {dt.shortLabel}
                  </option>
                ))}
              </select>

              <select
                aria-label="Фильтр по статусу"
                value={filter.status}
                onChange={(e) =>
                  onFilterChange({
                    ...filter,
                    status: e.target.value as FilterState['status'],
                  })
                }
                className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[11px] text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="all">Любой статус</option>
                <option value="active">Активно</option>
                <option value="disabled">Отключено</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <select
                aria-label="Фильтр по VLAN"
                value={filter.vlan}
                onChange={(e) =>
                  onFilterChange({ ...filter, vlan: e.target.value })
                }
                className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[11px] text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="">Любой VLAN</option>
                {uniqueVlans.map((v) => (
                  <option key={v} value={v}>
                    VLAN {v}
                  </option>
                ))}
              </select>

              <select
                aria-label="Фильтр по наличию связей"
                value={filter.connectivity}
                onChange={(e) =>
                  onFilterChange({
                    ...filter,
                    connectivity: e.target.value as FilterState['connectivity'],
                  })
                }
                className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[11px] text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="all">Все узлы</option>
                <option value="connected">Со связями</option>
                <option value="isolated">Без связей</option>
              </select>
            </div>
          </div>

          {/* Results List */}
          <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Найдено узлов</span>
            <span className="font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200">
              {matchedDevices.length} / {devices.length}
            </span>
          </div>

          <div className="mt-2 flex-1 space-y-1 overflow-y-auto">
            {matchedDevices.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                Ничего не найдено по заданным условиям.
              </p>
            ) : (
              matchedDevices.map((dev) => {
                const meta = DEVICE_CATALOG[dev.type];
                return (
                  <button
                    key={dev.id}
                    type="button"
                    onClick={() => onFocusDevice(dev.id)}
                    className="flex w-full items-center gap-2.5 rounded-lg border border-transparent px-2 py-1.5 text-left transition-colors hover:border-slate-200 hover:bg-slate-50 dark:hover:border-slate-700 dark:hover:bg-slate-800"
                  >
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-white"
                      style={{ backgroundColor: meta.accentHex }}
                    >
                      <DeviceIcon type={dev.type} className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                        {dev.name}
                      </div>
                      <div className="truncate font-mono text-[10px] text-slate-500 tabular-nums dark:text-slate-400">
                        {dev.ip || '—'} {dev.vlan ? `· VLAN ${dev.vlan}` : ''}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
