'use client';

import React from 'react';
import {
  ArrowRightLeft,
  Copy,
  Link2,
  Lock,
  Trash2,
} from 'lucide-react';
import {
  DEVICE_TYPE_LIST,
  getDeviceTypeMeta,
  LINK_MEDIUM_META,
  LINK_STATUS_LABEL,
} from '../../lib/device-catalog';
import {
  isValidIpv4,
  isValidMac,
  isValidSubnetMask,
  isValidVlan,
  validateNewLink,
} from '../../lib/validation';
import type {
  DeviceStatus,
  DeviceTypeCode,
  LinkMedium,
  LinkStatus,
} from '../../src/db/schema';
import { DeviceIcon } from '../DeviceIcon';
import type {
  DeviceTypeRecord,
  DiagramMeta,
  EditorDevice,
  EditorLink,
} from './types';

interface InspectorPanelProps {
  canEdit: boolean;
  diagram: DiagramMeta;
  deviceTypes?: DeviceTypeRecord[];
  devices: EditorDevice[];
  links: EditorLink[];
  selectedDevice: EditorDevice | null;
  selectedLink: EditorLink | null;
  onUpdateDevice: (id: string, patch: Partial<EditorDevice>) => void;
  onUpdateLink: (id: string, patch: Partial<EditorLink>) => void;
  onDeleteDevice: (id: string) => void;
  onDuplicateDevice: (id: string) => void;
  onDeleteLink: (id: string) => void;
  onSelectDevice: (id: string) => void;
  onSelectLink: (id: string) => void;
  onNotify: (message: string, tone?: 'info' | 'error' | 'success') => void;
}

export function InspectorPanel({
  canEdit,
  diagram,
  deviceTypes = [],
  devices,
  links,
  selectedDevice,
  selectedLink,
  onUpdateDevice,
  onUpdateLink,
  onDeleteDevice,
  onDuplicateDevice,
  onDeleteLink,
  onSelectDevice,
  onSelectLink,
  onNotify,
}: InspectorPanelProps) {
  const inputClass =
    'mt-1 block w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:disabled:bg-slate-900 dark:disabled:text-slate-400';
  const labelClass =
    'block text-[11px] font-medium text-slate-600 dark:text-slate-400';

  if (selectedDevice) {
    const connectedLinks = links.filter(
      (l) =>
        l.sourceDeviceId === selectedDevice.id ||
        l.targetDeviceId === selectedDevice.id
    );
    const activeLinksCount = connectedLinks.filter(
      (l) => l.status === 'active'
    ).length;

    const ipValid = isValidIpv4(selectedDevice.ip);
    const maskValid = isValidSubnetMask(selectedDevice.mask);
    const macValid = isValidMac(selectedDevice.mac);
    const vlanValid = isValidVlan(selectedDevice.vlan);

    const updateProp = (key: string, value: string) => {
      onUpdateDevice(selectedDevice.id, {
        props: {
          ...selectedDevice.props,
          [key]: value,
        },
      });
    };

    const selectedMeta = getDeviceTypeMeta(selectedDevice.type, deviceTypes);
    const selectableTypes =
      deviceTypes.length > 0
        ? deviceTypes.map((dt) => getDeviceTypeMeta(dt.code, deviceTypes))
        : DEVICE_TYPE_LIST;

    return (
      <aside
        aria-label="Свойства устройства"
        className="flex h-full w-[320px] shrink-0 flex-col border-l border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white"
              style={{
                backgroundColor: selectedMeta.accentHex,
              }}
            >
              <DeviceIcon type={selectedDevice.type} className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                {selectedDevice.name}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {selectedMeta.label}
              </p>
            </div>
          </div>

          {canEdit ? (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                title="Дублировать устройство"
                aria-label="Дублировать устройство"
                onClick={() => onDuplicateDevice(selectedDevice.id)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Удалить устройство"
                aria-label="Удалить устройство"
                onClick={() => onDeleteDevice(selectedDevice.id)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <Lock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          )}
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          {/* Quick degree & ports stats */}
          <div className="grid grid-cols-3 gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Степень узла
              </div>
              <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-white">
                {connectedLinks.length}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Активных
              </div>
              <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                {activeLinksCount}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Порты
              </div>
              <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-white">
                {connectedLinks.length}/{selectedDevice.portsCount}
              </div>
            </div>
          </div>

          {/* General fields */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Общие параметры
            </h3>
            <div>
              <label htmlFor="dev-name" className={labelClass}>
                Название
              </label>
              <input
                id="dev-name"
                type="text"
                disabled={!canEdit}
                value={selectedDevice.name}
                onChange={(e) =>
                  onUpdateDevice(selectedDevice.id, { name: e.target.value })
                }
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="dev-type" className={labelClass}>
                  Тип устройства
                </label>
                <select
                  id="dev-type"
                  disabled={!canEdit}
                  value={selectedDevice.type}
                  onChange={(e) =>
                    onUpdateDevice(selectedDevice.id, {
                      type: e.target.value as DeviceTypeCode,
                    })
                  }
                  className={inputClass}
                >
                  {selectableTypes.map((dt) => (
                    <option key={dt.code} value={dt.code}>
                      {dt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="dev-status" className={labelClass}>
                  Статус
                </label>
                <select
                  id="dev-status"
                  disabled={!canEdit}
                  value={selectedDevice.status}
                  onChange={(e) =>
                    onUpdateDevice(selectedDevice.id, {
                      status: e.target.value as DeviceStatus,
                    })
                  }
                  className={inputClass}
                >
                  <option value="active">Активно</option>
                  <option value="disabled">Отключено</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="dev-vendor" className={labelClass}>
                  Производитель
                </label>
                <input
                  id="dev-vendor"
                  type="text"
                  disabled={!canEdit}
                  value={selectedDevice.vendor}
                  onChange={(e) =>
                    onUpdateDevice(selectedDevice.id, { vendor: e.target.value })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="dev-model" className={labelClass}>
                  Модель
                </label>
                <input
                  id="dev-model"
                  type="text"
                  disabled={!canEdit}
                  value={selectedDevice.model}
                  onChange={(e) =>
                    onUpdateDevice(selectedDevice.id, { model: e.target.value })
                  }
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label htmlFor="dev-location" className={labelClass}>
                Расположение
              </label>
              <input
                id="dev-location"
                type="text"
                disabled={!canEdit}
                value={selectedDevice.location}
                onChange={(e) =>
                  onUpdateDevice(selectedDevice.id, { location: e.target.value })
                }
                placeholder="ЦОД, стойка R01"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="dev-description" className={labelClass}>
                Описание
              </label>
              <textarea
                id="dev-description"
                rows={2}
                disabled={!canEdit}
                value={selectedDevice.description}
                onChange={(e) =>
                  onUpdateDevice(selectedDevice.id, {
                    description: e.target.value,
                  })
                }
                className={inputClass}
              />
            </div>
          </section>

          {/* Network fields */}
          <section className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Сетевые параметры
            </h3>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="dev-ip" className={labelClass}>
                  IP-адрес
                </label>
                <input
                  id="dev-ip"
                  type="text"
                  disabled={!canEdit}
                  value={selectedDevice.ip}
                  onChange={(e) =>
                    onUpdateDevice(selectedDevice.id, { ip: e.target.value })
                  }
                  placeholder="10.0.0.1"
                  className={`${inputClass} font-mono ${
                    !ipValid ? 'border-red-500 focus:border-red-600' : ''
                  }`}
                />
                {!ipValid && (
                  <p className="mt-1 text-[10px] text-red-600 dark:text-red-400">
                    Формат IPv4: 192.168.1.1
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="dev-mask" className={labelClass}>
                  Маска подсети
                </label>
                <input
                  id="dev-mask"
                  type="text"
                  disabled={!canEdit}
                  value={selectedDevice.mask}
                  onChange={(e) =>
                    onUpdateDevice(selectedDevice.id, { mask: e.target.value })
                  }
                  placeholder="255.255.255.0"
                  className={`${inputClass} font-mono ${
                    !maskValid ? 'border-red-500 focus:border-red-600' : ''
                  }`}
                />
                {!maskValid && (
                  <p className="mt-1 text-[10px] text-red-600 dark:text-red-400">
                    Маска (255.255.255.0 или /24)
                  </p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="dev-mac" className={labelClass}>
                MAC-адрес
              </label>
              <input
                id="dev-mac"
                type="text"
                disabled={!canEdit}
                value={selectedDevice.mac}
                onChange={(e) =>
                  onUpdateDevice(selectedDevice.id, { mac: e.target.value })
                }
                placeholder="AA:BB:CC:DD:EE:FF"
                className={`${inputClass} font-mono ${
                  !macValid ? 'border-red-500 focus:border-red-600' : ''
                }`}
              />
              {!macValid && (
                <p className="mt-1 text-[10px] text-red-600 dark:text-red-400">
                  Формат MAC: AA:BB:CC:DD:EE:FF
                </p>
              )}
            </div>

            <div>
              <label htmlFor="dev-hostname" className={labelClass}>
                Имя хоста (Hostname)
              </label>
              <input
                id="dev-hostname"
                type="text"
                disabled={!canEdit}
                value={selectedDevice.hostname}
                onChange={(e) =>
                  onUpdateDevice(selectedDevice.id, { hostname: e.target.value })
                }
                placeholder="core-r1.corp.local"
                className={`${inputClass} font-mono`}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="dev-vlan" className={labelClass}>
                  VLAN
                </label>
                <input
                  id="dev-vlan"
                  type="text"
                  disabled={!canEdit}
                  value={selectedDevice.vlan}
                  onChange={(e) =>
                    onUpdateDevice(selectedDevice.id, { vlan: e.target.value })
                  }
                  placeholder="10, 20"
                  className={`${inputClass} font-mono ${
                    !vlanValid ? 'border-red-500 focus:border-red-600' : ''
                  }`}
                />
                {!vlanValid && (
                  <p className="mt-1 text-[10px] text-red-600 dark:text-red-400">
                    Числа 1–4094 через запятую
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="dev-ports" className={labelClass}>
                  Количество портов
                </label>
                <input
                  id="dev-ports"
                  type="number"
                  min={1}
                  max={128}
                  disabled={!canEdit}
                  value={selectedDevice.portsCount}
                  onChange={(e) =>
                    onUpdateDevice(selectedDevice.id, {
                      portsCount: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>
          </section>

          {/* Device-type specific fields */}
          <section className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Специфичные параметры
            </h3>

            {selectedDevice.type === 'router' && (
              <>
                <div>
                  <label htmlFor="dev-routing-proto" className={labelClass}>
                    Протокол маршрутизации
                  </label>
                  <input
                    id="dev-routing-proto"
                    type="text"
                    disabled={!canEdit}
                    value={selectedDevice.props.routingProtocol || ''}
                    onChange={(e) => updateProp('routingProtocol', e.target.value)}
                    placeholder="OSPF / BGP / Static"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="dev-routes" className={labelClass}>
                    Таблица маршрутов
                  </label>
                  <textarea
                    id="dev-routes"
                    rows={3}
                    disabled={!canEdit}
                    value={selectedDevice.props.routes || ''}
                    onChange={(e) => updateProp('routes', e.target.value)}
                    placeholder="0.0.0.0/0 -> 198.51.100.1"
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </>
            )}

            {selectedDevice.type === 'server' && (
              <>
                <div>
                  <label htmlFor="dev-server-role" className={labelClass}>
                    Роль сервера (Web, БД, DNS...)
                  </label>
                  <input
                    id="dev-server-role"
                    type="text"
                    disabled={!canEdit}
                    value={selectedDevice.props.serverRole || ''}
                    onChange={(e) => updateProp('serverRole', e.target.value)}
                    placeholder="Web / PostgreSQL / DNS"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="dev-server-os" className={labelClass}>
                    Операционная система
                  </label>
                  <input
                    id="dev-server-os"
                    type="text"
                    disabled={!canEdit}
                    value={selectedDevice.props.os || ''}
                    onChange={(e) => updateProp('os', e.target.value)}
                    placeholder="Debian 12 / Rocky Linux 9"
                    className={inputClass}
                  />
                </div>
              </>
            )}

            {selectedDevice.type === 'access_point' && (
              <>
                <div>
                  <label htmlFor="dev-ssid" className={labelClass}>
                    SSID сети
                  </label>
                  <input
                    id="dev-ssid"
                    type="text"
                    disabled={!canEdit}
                    value={selectedDevice.props.ssid || ''}
                    onChange={(e) => updateProp('ssid', e.target.value)}
                    placeholder="Corp-WiFi"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="dev-band" className={labelClass}>
                    Диапазон Wi-Fi
                  </label>
                  <input
                    id="dev-band"
                    type="text"
                    disabled={!canEdit}
                    value={selectedDevice.props.wifiBand || ''}
                    onChange={(e) => updateProp('wifiBand', e.target.value)}
                    placeholder="2.4 GHz / 5 GHz / 6 GHz"
                    className={inputClass}
                  />
                </div>
              </>
            )}

            {selectedDevice.type === 'firewall' && (
              <div>
                <label htmlFor="dev-fw-policy" className={labelClass}>
                  Политика фильтрации
                </label>
                <input
                  id="dev-fw-policy"
                  type="text"
                  disabled={!canEdit}
                  value={selectedDevice.props.firewallPolicy || ''}
                  onChange={(e) => updateProp('firewallPolicy', e.target.value)}
                  placeholder="Default Deny + IPS"
                  className={inputClass}
                />
              </div>
            )}

            {selectedDevice.type === 'cloud' && (
              <div>
                <label htmlFor="dev-asn" className={labelClass}>
                  Автономная система (ASN)
                </label>
                <input
                  id="dev-asn"
                  type="text"
                  disabled={!canEdit}
                  value={selectedDevice.props.asn || ''}
                  onChange={(e) => updateProp('asn', e.target.value)}
                  placeholder="AS12389"
                  className={`${inputClass} font-mono`}
                />
              </div>
            )}

            {(selectedDevice.type === 'switch' ||
              selectedDevice.type === 'workstation') && (
              <div>
                <label htmlFor="dev-os-fw" className={labelClass}>
                  {selectedDevice.type === 'switch'
                    ? 'Версия прошивки'
                    : 'Операционная система'}
                </label>
                <input
                  id="dev-os-fw"
                  type="text"
                  disabled={!canEdit}
                  value={
                    selectedDevice.type === 'switch'
                      ? selectedDevice.props.firmware || ''
                      : selectedDevice.props.os || ''
                  }
                  onChange={(e) =>
                    updateProp(
                      selectedDevice.type === 'switch' ? 'firmware' : 'os',
                      e.target.value
                    )
                  }
                  className={inputClass}
                />
              </div>
            )}
          </section>

          {/* Connected Neighbors */}
          <section className="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Подключённые соседи ({connectedLinks.length})
            </h3>
            {connectedLinks.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Нет подключённых устройств (узел изолирован).
              </p>
            ) : (
              <div className="space-y-1.5">
                {connectedLinks.map((link) => {
                  const isSource = link.sourceDeviceId === selectedDevice.id;
                  const neighborId = isSource
                    ? link.targetDeviceId
                    : link.sourceDeviceId;
                  const localPort = isSource
                    ? link.sourcePort
                    : link.targetPort;
                  const remotePort = isSource
                    ? link.targetPort
                    : link.sourcePort;
                  const neighbor = devices.find((d) => d.id === neighborId);

                  return (
                    <div
                      key={link.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-2.5 py-2 text-xs dark:border-slate-800"
                    >
                      <button
                        type="button"
                        onClick={() => neighbor && onSelectDevice(neighbor.id)}
                        className="min-w-0 flex-1 text-left hover:text-blue-700 dark:hover:text-blue-400"
                      >
                        <div className="truncate font-medium text-slate-900 dark:text-slate-100">
                          {neighbor?.name || neighborId}
                        </div>
                        <div className="mt-0.5 font-mono text-[10px] text-slate-500 tabular-nums dark:text-slate-400">
                          {localPort} → {remotePort} ·{' '}
                          {LINK_MEDIUM_META[link.medium].label}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectLink(link.id)}
                        aria-label={`Свойства связи с ${neighbor?.name || neighborId}`}
                        className={`shrink-0 text-[10px] font-medium hover:underline ${
                          link.status === 'faulty'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {LINK_STATUS_LABEL[link.status]}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </aside>
    );
  }

  if (selectedLink) {
    const srcDev = devices.find((d) => d.id === selectedLink.sourceDeviceId);
    const tgtDev = devices.find((d) => d.id === selectedLink.targetDeviceId);

    const handlePortChange = (
      field: 'sourcePort' | 'targetPort',
      nextValue: string
    ) => {
      const candidate = {
        ...selectedLink,
        [field]: nextValue,
      };
      const check = validateNewLink(candidate, links);
      if (!check.valid) {
        onNotify(check.error || 'Порт уже занят.', 'error');
        return;
      }
      onUpdateLink(selectedLink.id, { [field]: nextValue });
    };

    return (
      <aside
        aria-label="Свойства связи"
        className="flex h-full w-[320px] shrink-0 flex-col border-l border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Link2 className="h-4 w-4 text-blue-700 dark:text-blue-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                Канал связи
              </h2>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {srcDev?.name || '—'} ↔ {tgtDev?.name || '—'}
              </p>
            </div>
          </div>

          {canEdit ? (
            <button
              type="button"
              title="Удалить связь"
              aria-label="Удалить связь"
              onClick={() => onDeleteLink(selectedLink.id)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          ) : (
            <Lock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          )}
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => srcDev && onSelectDevice(srcDev.id)}
              className="truncate font-medium text-blue-700 hover:underline dark:text-blue-400"
            >
              {srcDev?.name}
            </button>
            <ArrowRightLeft className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <button
              type="button"
              onClick={() => tgtDev && onSelectDevice(tgtDev.id)}
              className="truncate font-medium text-blue-700 hover:underline dark:text-blue-400"
            >
              {tgtDev?.name}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="link-src-port" className={labelClass}>
                Порт ({srcDev?.name})
              </label>
              <input
                id="link-src-port"
                type="text"
                disabled={!canEdit}
                value={selectedLink.sourcePort}
                onChange={(e) => handlePortChange('sourcePort', e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="link-tgt-port" className={labelClass}>
                Порт ({tgtDev?.name})
              </label>
              <input
                id="link-tgt-port"
                type="text"
                disabled={!canEdit}
                value={selectedLink.targetPort}
                onChange={(e) => handlePortChange('targetPort', e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="link-medium" className={labelClass}>
                Тип среды
              </label>
              <select
                id="link-medium"
                disabled={!canEdit}
                value={selectedLink.medium}
                onChange={(e) =>
                  onUpdateLink(selectedLink.id, {
                    medium: e.target.value as LinkMedium,
                  })
                }
                className={inputClass}
              >
                <option value="copper">Медь (UTP)</option>
                <option value="fiber">Оптика (Fiber)</option>
                <option value="wifi">Wi-Fi</option>
              </select>
            </div>
            <div>
              <label htmlFor="link-status" className={labelClass}>
                Статус канала
              </label>
              <select
                id="link-status"
                disabled={!canEdit}
                value={selectedLink.status}
                onChange={(e) =>
                  onUpdateLink(selectedLink.id, {
                    status: e.target.value as LinkStatus,
                  })
                }
                className={inputClass}
              >
                <option value="active">Активна</option>
                <option value="faulty">Неисправна</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="link-bw" className={labelClass}>
                Мбит/с
              </label>
              <input
                id="link-bw"
                type="number"
                min={1}
                disabled={!canEdit}
                value={selectedLink.bandwidthMbps}
                onChange={(e) =>
                  onUpdateLink(selectedLink.id, {
                    bandwidthMbps: Math.max(1, Number(e.target.value) || 1),
                  })
                }
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="link-lat" className={labelClass}>
                Задержка (мс)
              </label>
              <input
                id="link-lat"
                type="number"
                step="0.1"
                min={0}
                disabled={!canEdit}
                value={selectedLink.latencyMs}
                onChange={(e) =>
                  onUpdateLink(selectedLink.id, {
                    latencyMs: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="link-len" className={labelClass}>
                Длина (м)
              </label>
              <input
                id="link-len"
                type="number"
                min={0}
                disabled={!canEdit}
                value={selectedLink.lengthM}
                onChange={(e) =>
                  onUpdateLink(selectedLink.id, {
                    lengthM: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="link-label" className={labelClass}>
              Метка на линии
            </label>
            <input
              id="link-label"
              type="text"
              disabled={!canEdit}
              value={selectedLink.label}
              onChange={(e) =>
                onUpdateLink(selectedLink.id, { label: e.target.value })
              }
              placeholder="10G Trunk / Uplink"
              className={inputClass}
            />
          </div>
        </div>
      </aside>
    );
  }

  // Empty selection: Diagram info & shortcuts
  return (
    <aside
      aria-label="Сведения о схеме"
      className="flex h-full w-[320px] shrink-0 flex-col border-l border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          Инспектор свойств
        </h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Выберите устройство или связь на холсте
        </p>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-4 text-xs">
        <div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Схема
          </div>
          <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
            {diagram.title}
          </div>
          {diagram.description && (
            <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
              {diagram.description}
            </p>
          )}
          <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            Автор: {diagram.ownerName}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 border-y border-slate-100 py-3.5 dark:border-slate-800">
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Устройства
            </div>
            <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
              {devices.length}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Каналы связи
            </div>
            <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
              {links.length}
            </div>
          </div>
        </div>

        <div>
          <h3 className="font-semibold text-slate-900 dark:text-slate-100">
            Горячие клавиши
          </h3>
          <dl className="mt-2 space-y-1.5 text-[11px] text-slate-600 dark:text-slate-400">
            <div className="flex items-center justify-between">
              <dt>Отменить / Повторить</dt>
              <dd className="font-mono text-slate-800 dark:text-slate-200">
                Ctrl+Z / Ctrl+Y
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt>Копировать / Вставить</dt>
              <dd className="font-mono text-slate-800 dark:text-slate-200">
                Ctrl+C / Ctrl+V
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt>Удалить выделенное</dt>
              <dd className="font-mono text-slate-800 dark:text-slate-200">
                Delete
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt>Сохранить схему</dt>
              <dd className="font-mono text-slate-800 dark:text-slate-200">
                Ctrl+S
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </aside>
  );
}
