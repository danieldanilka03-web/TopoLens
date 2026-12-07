'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Cloud,
  Laptop,
  Network,
  Router,
  Server,
  Shield,
  Wifi,
} from 'lucide-react';

interface PreviewNode {
  id: string;
  label: string;
  ip: string;
  x: number; // percentage (0-100)
  y: number; // percentage (0-100)
  icon: 'cloud' | 'firewall' | 'router' | 'switch' | 'server' | 'workstation' | 'ap';
  accent: string;
}

interface PreviewEdge {
  id: string;
  from: string;
  to: string;
  dashed?: boolean;
}

const PREVIEW_NODES: PreviewNode[] = [
  { id: 'wan', label: 'WAN-ISP', ip: '198.51.100.1', x: 50, y: 12, icon: 'cloud', accent: 'text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800' },
  { id: 'fw', label: 'FW-Edge', ip: '198.51.100.2', x: 50, y: 31, icon: 'firewall', accent: 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/60' },
  { id: 'cr1', label: 'CR-Core-01', ip: '10.0.0.1', x: 28, y: 53, icon: 'router', accent: 'text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60' },
  { id: 'cr2', label: 'CR-Core-02', ip: '10.0.0.2', x: 72, y: 53, icon: 'router', accent: 'text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60' },
  { id: 'sw1', label: 'SW-Access', ip: '10.10.1.2', x: 18, y: 78, icon: 'switch', accent: 'text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60' },
  { id: 'ap1', label: 'AP-Office', ip: '10.20.1.15', x: 50, y: 78, icon: 'ap', accent: 'text-sky-700 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/60' },
  { id: 'srv1', label: 'SRV-CoreDB', ip: '10.100.0.10', x: 82, y: 78, icon: 'server', accent: 'text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60' },
];

const PREVIEW_EDGES: PreviewEdge[] = [
  { id: 'e-wan-fw', from: 'wan', to: 'fw' },
  { id: 'e-fw-cr1', from: 'fw', to: 'cr1' },
  { id: 'e-fw-cr2', from: 'fw', to: 'cr2' },
  { id: 'e-cr1-cr2', from: 'cr1', to: 'cr2' },
  { id: 'e-cr1-sw1', from: 'cr1', to: 'sw1' },
  { id: 'e-cr1-ap1', from: 'cr1', to: 'ap1', dashed: true },
  { id: 'e-cr2-ap1', from: 'cr2', to: 'ap1', dashed: true },
  { id: 'e-cr2-srv1', from: 'cr2', to: 'srv1' },
];

function NodeGlyph({ icon }: { icon: PreviewNode['icon'] }) {
  switch (icon) {
    case 'cloud':
      return <Cloud className="h-4 w-4" />;
    case 'firewall':
      return <Shield className="h-4 w-4" />;
    case 'router':
      return <Router className="h-4 w-4" />;
    case 'switch':
      return <Network className="h-4 w-4" />;
    case 'server':
      return <Server className="h-4 w-4" />;
    case 'ap':
      return <Wifi className="h-4 w-4" />;
    default:
      return <Laptop className="h-4 w-4" />;
  }
}

function buildOrthogonalPath(a: PreviewNode, b: PreviewNode): string {
  // Coordinates in 600x460 SVG viewBox
  const x1 = (a.x / 100) * 600;
  const y1 = (a.y / 100) * 460;
  const x2 = (b.x / 100) * 600;
  const y2 = (b.y / 100) * 460;

  if (Math.abs(y1 - y2) < 4 || Math.abs(x1 - x2) < 4) {
    return `M ${x1} ${y1} L ${x2} ${y2}`;
  }

  const midY = (y1 + y2) / 2;
  return `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`;
}

export function LoginTopologyPreview() {
  const [activeId, setActiveId] = useState<string>('cr1');

  const nodeMap = useMemo(
    () => new Map(PREVIEW_NODES.map((n) => [n.id, n])),
    []
  );

  const connectedNodeIds = useMemo(() => {
    const set = new Set<string>([activeId]);
    for (const edge of PREVIEW_EDGES) {
      if (edge.from === activeId) set.add(edge.to);
      if (edge.to === activeId) set.add(edge.from);
    }
    return set;
  }, [activeId]);

  const activeNode = nodeMap.get(activeId) ?? PREVIEW_NODES[2];
  const activeDegree = PREVIEW_EDGES.filter(
    (e) => e.from === activeId || e.to === activeId
  ).length;

  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-slate-100/80 p-8 lg:p-12 dark:bg-slate-900">
      {/* Architectural blueprint dot grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:24px_24px] opacity-75 dark:bg-[radial-gradient(#1e293b_1px,transparent_1px)] dark:opacity-100"
      />
      {/* Subtle radial depth behind the schematic */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,rgba(37,99,235,0.08),transparent_64%)] dark:bg-[radial-gradient(circle_at_50%_48%,rgba(59,130,246,0.14),transparent_64%)]"
      />

      {/* Top Brand Lockup */}
      <div className="relative z-10 flex items-center gap-2.5 text-slate-900 dark:text-white">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-700 text-white shadow-xs dark:bg-blue-600">
          <Network className="h-4 w-4" />
        </span>
        <span className="text-lg font-bold tracking-tight">TopoLens</span>
      </div>

      {/* Interactive Network Topology Stage */}
      <div className="relative z-10 mx-auto my-6 w-full max-w-[600px]">
        <div
          className="relative aspect-[600/460] w-full select-none"
          role="region"
          aria-label="Интерактивная схема топологии сети"
        >
          {/* Orthogonal Bus Connections SVG */}
          <svg
            viewBox="0 0 600 460"
            className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
            aria-hidden="true"
          >
            {PREVIEW_EDGES.map((edge, idx) => {
              const from = nodeMap.get(edge.from);
              const to = nodeMap.get(edge.to);
              if (!from || !to) return null;
              const isHighlighted =
                edge.from === activeId || edge.to === activeId;
              const pathD = buildOrthogonalPath(from, to);

              return (
                <g key={edge.id}>
                  <path
                    d={pathD}
                    fill="none"
                    className={
                      isHighlighted
                        ? 'stroke-blue-600 transition-colors duration-200 dark:stroke-blue-400'
                        : 'stroke-slate-300 transition-colors duration-200 dark:stroke-slate-700'
                    }
                    strokeWidth={isHighlighted ? 2.25 : 1.5}
                    strokeDasharray={edge.dashed ? '5 4' : undefined}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {isHighlighted && (
                    <path
                      d={pathD}
                      fill="none"
                      className="topo-flow-dash stroke-blue-400/90 dark:stroke-blue-300/90"
                      strokeWidth={2.5}
                      strokeDasharray="10 110"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ animationDelay: `${(idx % 3) * -0.6}s` }}
                    />
                  )}
                </g>
              );
            })}
          </svg>

          {/* Interactive Network Device Nodes */}
          {PREVIEW_NODES.map((node, index) => {
            const isSelected = node.id === activeId;
            const isNeighbor = connectedNodeIds.has(node.id);

            return (
              <motion.button
                key={node.id}
                type="button"
                onClick={() => setActiveId(node.id)}
                onMouseEnter={() => setActiveId(node.id)}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{
                  duration: 0.25,
                  delay: index * 0.04,
                  ease: [0.16, 1, 0.3, 1],
                }}
                style={{
                  left: `${node.x}%`,
                  top: `${node.y}%`,
                }}
                aria-pressed={isSelected}
                aria-label={`${node.label} ${node.ip}`}
                className={`group absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isSelected
                    ? 'z-20 border-blue-600 bg-white shadow-md ring-4 ring-blue-600/12 dark:border-blue-400 dark:bg-slate-950 dark:ring-blue-400/15'
                    : isNeighbor
                      ? 'z-10 border-slate-300 bg-white/95 shadow-xs hover:border-blue-400 dark:border-slate-700 dark:bg-slate-950/95 dark:hover:border-blue-500'
                      : 'z-10 border-slate-200/90 bg-white/75 opacity-60 hover:opacity-100 dark:border-slate-800 dark:bg-slate-950/70'
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${node.accent}`}
                >
                  <NodeGlyph icon={node.icon} />
                </span>
                <span className="min-w-0">
                  <span className="block whitespace-nowrap text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {node.label}
                  </span>
                  <span className="block whitespace-nowrap font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    {node.ip}
                  </span>
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Minimal Bottom Title & Selected Node Readout */}
      <div className="relative z-10 flex flex-wrap items-end justify-between gap-4 border-t border-slate-200/80 pt-5 dark:border-slate-800">
        <h1 className="max-w-sm text-balance text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Схемы и анализ сетевой топологии
        </h1>
        <div className="flex items-center gap-2 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            {activeNode.label}
          </span>
          <span aria-hidden="true">·</span>
          <span>{activeNode.ip}</span>
          <span aria-hidden="true">·</span>
          <span>
            {activeDegree}{' '}
            {activeDegree === 1
              ? 'связь'
              : activeDegree >= 2 && activeDegree <= 4
                ? 'связи'
                : 'связей'}
          </span>
        </div>
      </div>
    </div>
  );
}
