'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  RefreshCw,
  Route,
  X,
} from 'lucide-react';
import { getDeviceTypeMeta, LINK_MEDIUM_META } from '../../lib/device-catalog';
import {
  findShortestPath,
  type TopologyAnalysisReport,
  type TopologyIssue,
} from '../../lib/topology-analysis';
import type { DeviceTypeRecord, EditorDevice, EditorLink } from './types';

interface AnalysisDrawerProps {
  report: TopologyAnalysisReport;
  deviceTypes?: DeviceTypeRecord[];
  devices: EditorDevice[];
  links: EditorLink[];
  loading: boolean;
  activeIssueId: string | null;
  onClose: () => void;
  onRerun: () => void;
  onHighlightIssue: (issue: TopologyIssue) => void;
  onHighlightComponent: (deviceIds: string[]) => void;
  onHighlightPath: (deviceIds: string[], linkIds: string[]) => void;
  onClearHighlight: () => void;
}

export function AnalysisDrawer({
  report,
  deviceTypes = [],
  devices,
  links,
  loading,
  activeIssueId,
  onClose,
  onRerun,
  onHighlightIssue,
  onHighlightComponent,
  onHighlightPath,
  onClearHighlight,
}: AnalysisDrawerProps) {
  const [tab, setTab] = useState<'issues' | 'stats' | 'path'>('issues');
  const [severityFilter, setSeverityFilter] = useState<'all' | 'error' | 'warning'>('all');
  const [sourceId, setSourceId] = useState<string>(devices[0]?.id ?? '');
  const [targetId, setTargetId] = useState<string>(
    devices[devices.length - 1]?.id ?? ''
  );

  const filteredIssues = useMemo(() => {
    if (severityFilter === 'all') return report.issues;
    return report.issues.filter((i) => i.severity === severityFilter);
  }, [report.issues, severityFilter]);

  const pathResult = useMemo(() => {
    if (!sourceId || !targetId) return null;
    return findShortestPath(devices, links, sourceId, targetId);
  }, [devices, links, sourceId, targetId]);

  const deviceNameMap = useMemo(
    () => new Map(devices.map((d) => [d.id, d.name])),
    [devices]
  );

  // Build SVG Donut chart segments for equipment stats
  const donutSegments = useMemo(() => {
    const nonZero = report.equipmentStats.filter((s) => s.count > 0);
    const total = nonZero.reduce((sum, s) => sum + s.count, 0);
    const radius = 42;
    const circumference = 2 * Math.PI * radius;

    return nonZero.reduce<{
      offset: number;
      items: Array<
        (typeof nonZero)[number] & {
          color: string;
          label: string;
          strokeDasharray: string;
          strokeDashoffset: number;
        }
      >;
    }>(
      (acc, s) => {
        const meta = getDeviceTypeMeta(s.type, deviceTypes);
        const length = total > 0 ? (s.count / total) * circumference : 0;
        acc.items.push({
          ...s,
          color: meta.accentHex,
          label: meta.label,
          strokeDasharray: `${length} ${circumference - length}`,
          strokeDashoffset: -acc.offset,
        });
        acc.offset += length;
        return acc;
      },
      { offset: 0, items: [] }
    ).items;
  }, [report.equipmentStats, deviceTypes]);

  const handleExportReportJson = () => {
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `topology-analysis-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportReportMarkdown = () => {
    const lines = [
      `# Отчёт анализа топологии сети`,
      `Дата анализа: ${new Date(report.analyzedAt).toLocaleString('ru-RU')}`,
      '',
      `## Сводка`,
      `- Устройств всего: ${report.summary.totalDevices} (активных: ${report.summary.activeDevices}, отключено: ${report.summary.disabledDevices})`,
      `- Связей всего: ${report.summary.totalLinks} (активных: ${report.summary.activeLinks}, неисправных: ${report.summary.faultyLinks})`,
      `- Изолированных устройств: ${report.summary.isolatedCount}`,
      `- Компонент связности: ${report.summary.componentsCount}`,
      `- Точек сочленения (SPOF): ${report.summary.articulationPointsCount}`,
      `- Мостов: ${report.summary.bridgesCount}`,
      `- Ошибок: ${report.summary.errorsCount}, Предупреждений: ${report.summary.warningsCount}`,
      '',
      `## Выявленные проблемы`,
      ...(report.issues.length === 0
        ? ['- Структурных проблем не обнаружено.']
        : report.issues.map(
            (i) =>
              `- [${i.severity === 'error' ? 'ОШИБКА' : 'ПРЕДУПРЕЖДЕНИЕ'}] ${i.title} — ${i.description}`
          )),
    ];

    const blob = new Blob([lines.join('\n')], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `topology-report-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="Отчёт анализа топологии"
      data-testid="analysis-drawer"
      className="flex h-full w-[400px] shrink-0 flex-col border-l border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-blue-700 dark:text-blue-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Отчёт анализа топологии
          </h2>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onRerun}
            disabled={loading}
            title="Пересчитать анализ"
            aria-label="Пересчитать анализ"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={handleExportReportJson}
            title="Экспорт отчёта (JSON)"
            aria-label="Экспорт отчёта JSON"
            className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>JSON</span>
          </button>
          <button
            type="button"
            onClick={handleExportReportMarkdown}
            title="Экспорт отчёта (Markdown)"
            aria-label="Экспорт отчёта Markdown"
            className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <span>MD</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть панель анализа"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Summary KPI strip */}
      <div className="grid grid-cols-4 gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/60">
        <div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400">
            Изолир.
          </div>
          <div
            className={`font-mono text-base font-bold tabular-nums ${
              report.summary.isolatedCount > 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {report.summary.isolatedCount}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400">
            Сегменты
          </div>
          <div
            className={`font-mono text-base font-bold tabular-nums ${
              report.summary.componentsCount > 1
                ? 'text-red-600 dark:text-red-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {report.summary.componentsCount}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400">
            Ошибки
          </div>
          <div
            className={`font-mono text-base font-bold tabular-nums ${
              report.summary.errorsCount > 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {report.summary.errorsCount}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400">
            Предупр.
          </div>
          <div
            className={`font-mono text-base font-bold tabular-nums ${
              report.summary.warningsCount > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {report.summary.warningsCount}
          </div>
        </div>
      </div>

      {/* Inner Tabs */}
      <div className="border-b border-slate-200 px-4 py-2 dark:border-slate-800">
        <div
          role="tablist"
          className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'issues'}
            onClick={() => setTab('issues')}
            className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'issues'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Проблемы ({report.issues.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'stats'}
            onClick={() => setTab('stats')}
            className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'stats'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Статистика
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'path'}
            onClick={() => setTab('path')}
            className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'path'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Достижимость
          </button>
        </div>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-4">
        {tab === 'issues' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 rounded-md bg-slate-100 p-0.5 text-[11px] dark:bg-slate-800">
                {(
                  [
                    ['all', 'Все'],
                    ['error', 'Ошибки'],
                    ['warning', 'Предупр.'],
                  ] as const
                ).map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setSeverityFilter(val)}
                    className={`rounded px-2 py-1 font-medium transition-colors ${
                      severityFilter === val
                        ? 'bg-white text-slate-900 dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              {activeIssueId && (
                <button
                  type="button"
                  onClick={onClearHighlight}
                  className="text-[11px] font-medium text-blue-700 hover:underline dark:text-blue-400"
                >
                  Снять подсветку
                </button>
              )}
            </div>

            {filteredIssues.length === 0 ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Проблем этого уровня не обнаружено</span>
                </div>
                <p className="mt-1 text-emerald-800/90 dark:text-emerald-300/80">
                  Структура сети соответствует проверкам связности и правил.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredIssues.map((issue) => {
                  const isError = issue.severity === 'error';
                  const isActive = activeIssueId === issue.id;
                  return (
                    <button
                      key={issue.id}
                      type="button"
                      onClick={() => onHighlightIssue(issue)}
                      className={`w-full rounded-lg border p-3 text-left transition-colors ${
                        isActive
                          ? isError
                            ? 'border-red-500 bg-red-50/70 dark:border-red-500 dark:bg-red-950/40'
                            : 'border-amber-500 bg-amber-50/70 dark:border-amber-500 dark:bg-amber-950/40'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        {isError ? (
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                        ) : (
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-[11px] font-medium">
                            <span
                              className={
                                isError
                                  ? 'text-red-700 dark:text-red-400'
                                  : 'text-amber-700 dark:text-amber-400'
                              }
                            >
                              {isError ? 'Ошибка' : 'Предупреждение'}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="text-slate-500 dark:text-slate-400">
                              Узлов: {issue.deviceIds.length}
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {issue.title}
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                            {issue.description}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'stats' && (
          <div className="space-y-6">
            {/* Equipment Donut & Breakdown */}
            <section>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                Распределение по типам оборудования
              </h3>
              <div className="mt-3 flex items-center gap-5">
                <svg
                  viewBox="0 0 110 110"
                  className="h-28 w-28 shrink-0 -rotate-90"
                  role="img"
                  aria-label="Диаграмма распределения типов устройств"
                >
                  <circle
                    cx="55"
                    cy="55"
                    r="42"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="12"
                    className="text-slate-100 dark:text-slate-800"
                  />
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.type}
                      cx="55"
                      cy="55"
                      r="42"
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="12"
                      strokeDasharray={seg.strokeDasharray}
                      strokeDashoffset={seg.strokeDashoffset}
                    />
                  ))}
                </svg>

                <div className="min-w-0 flex-1 space-y-1.5 text-xs">
                  {report.equipmentStats
                    .filter((s) => s.count > 0)
                    .map((s) => {
                      const meta = getDeviceTypeMeta(s.type, deviceTypes);
                      return (
                        <div
                          key={s.type}
                          className="flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-xs"
                              style={{
                                backgroundColor: meta.accentHex,
                              }}
                            />
                            <span className="truncate text-slate-700 dark:text-slate-300">
                              {meta.shortLabel}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] tabular-nums text-slate-900 dark:text-slate-100 shrink-0">
                            {s.count} ({s.percentage}%)
                          </span>
                        </div>
                      );
                    })}
                </div>
              </div>
            </section>

            {/* Link Media Breakdown */}
            <section className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                  Соединения по типам среды
                </h3>
                <span className="font-mono text-[11px] tabular-nums text-slate-500">
                  Всего: {report.summary.totalLinks}
                </span>
              </div>
              <div className="mt-3 space-y-2.5">
                {report.mediumStats.map((m) => (
                  <div key={m.medium}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-700 dark:text-slate-300">
                        {LINK_MEDIUM_META[m.medium].label}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-slate-900 dark:text-slate-100">
                        {m.count} ({m.percentage}%)
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${m.percentage}%`,
                          backgroundColor: LINK_MEDIUM_META[m.medium].color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Connected Components */}
            <section className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                Компоненты связности ({report.components.length})
              </h3>
              <div className="mt-2 space-y-1.5">
                {report.components.map((comp) => (
                  <button
                    key={comp.index}
                    type="button"
                    onClick={() => onHighlightComponent(comp.deviceIds)}
                    className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left text-xs transition-colors hover:border-blue-500 hover:bg-blue-50/40 dark:border-slate-800 dark:hover:border-blue-500 dark:hover:bg-slate-800"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        Сегмент #{comp.index}
                      </div>
                      <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {comp.deviceNames.slice(0, 4).join(', ')}
                        {comp.deviceNames.length > 4
                          ? ` и ещё ${comp.deviceNames.length - 4}`
                          : ''}
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold tabular-nums text-slate-700 shrink-0 dark:text-slate-200">
                      {comp.size} узл.
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* Node Degrees & Bottlenecks summary */}
            <section className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                  Степень узлов (связи по устройствам)
                </h3>
                <span className="font-mono text-[11px] tabular-nums text-slate-500">
                  Средняя: {report.summary.avgDegree}
                </span>
              </div>
              <div className="mt-2 max-h-44 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                    <tr>
                      <th className="px-2.5 py-1.5 font-medium">Устройство</th>
                      <th className="px-2.5 py-1.5 text-right font-medium">
                        Связей
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {report.deviceDegrees.map((row) => (
                      <tr key={row.deviceId}>
                        <td className="px-2.5 py-1.5 text-slate-800 dark:text-slate-200">
                          {row.name}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {row.degree}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === 'path' && (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Поиск кратчайшего маршрута по суммарной задержке (мс) с учётом
              статуса устройств и исправности каналов связи.
            </p>

            <div className="space-y-2.5">
              <div>
                <label
                  htmlFor="path-src"
                  className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                >
                  Исходный узел
                </label>
                <select
                  id="path-src"
                  value={sourceId}
                  onChange={(e) => setSourceId(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {devices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} {d.ip ? `(${d.ip})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="path-tgt"
                  className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                >
                  Целевой узел
                </label>
                <select
                  id="path-tgt"
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {devices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} {d.ip ? `(${d.ip})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {pathResult && (
              <div
                className={`rounded-lg border p-3.5 text-xs ${
                  pathResult.reachable
                    ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30'
                    : 'border-red-200 bg-red-50/70 dark:border-red-900/60 dark:bg-red-950/30'
                }`}
              >
                {pathResult.reachable ? (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
                        <Route className="h-4 w-4" />
                        Маршрут найден
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onHighlightPath(
                            pathResult.deviceIds,
                            pathResult.linkIds
                          )
                        }
                        className="font-medium text-blue-700 hover:underline dark:text-blue-400"
                      >
                        Показать на схеме
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 border-y border-emerald-200/70 py-2 font-mono tabular-nums dark:border-emerald-900/60">
                      <div>
                        <div className="font-sans text-[10px] text-slate-600 dark:text-slate-400">
                          Переходов
                        </div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white">
                          {pathResult.hops}
                        </div>
                      </div>
                      <div>
                        <div className="font-sans text-[10px] text-slate-600 dark:text-slate-400">
                          Задержка
                        </div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white">
                          {pathResult.totalLatencyMs} мс
                        </div>
                      </div>
                      <div>
                        <div className="font-sans text-[10px] text-slate-600 dark:text-slate-400">
                          Мин. канал
                        </div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white">
                          {pathResult.minBandwidthMbps} Мбит/с
                        </div>
                      </div>
                    </div>

                    <ol className="mt-3 space-y-1 text-[11px] text-slate-800 dark:text-slate-200">
                      {pathResult.deviceIds.map((id, idx) => (
                        <li key={id} className="flex items-center gap-2">
                          <span className="font-mono text-slate-400 tabular-nums">
                            {idx + 1}.
                          </span>
                          <span className="font-medium">
                            {deviceNameMap.get(id) || id}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </>
                ) : (
                  <div className="flex items-start gap-2 text-red-800 dark:text-red-300">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <div className="font-semibold">Узел недостижим</div>
                      <p className="mt-1 text-[11px]">{pathResult.reason}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
