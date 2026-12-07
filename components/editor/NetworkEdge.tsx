'use client';

import React, { memo } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type Edge,
  type EdgeProps,
} from '@xyflow/react';
import { LINK_MEDIUM_META } from '../../lib/device-catalog';
import type { NetworkEdgeData } from './types';

type CustomNetworkEdge = Edge<NetworkEdgeData, 'networkLink'>;

function formatBandwidth(mbps: number): string {
  if (mbps >= 1000) {
    const g = mbps / 1000;
    return Number.isInteger(g) ? `${g}G` : `${g.toFixed(1)}G`;
  }
  return `${mbps}M`;
}

function NetworkEdgeComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  selected,
  data,
}: EdgeProps<CustomNetworkEdge>) {
  const link = data?.link;
  const highlightMode = data?.highlightMode ?? 'none';

  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 12,
  });

  const mediumInfo = link
    ? LINK_MEDIUM_META[link.medium] || LINK_MEDIUM_META.copper
    : LINK_MEDIUM_META.copper;

  const isFaulty = link?.status === 'faulty';

  let strokeColor = isFaulty ? '#DC2626' : mediumInfo.color;
  let strokeWidth = link?.medium === 'fiber' ? 2.6 : 1.9;
  let strokeDasharray = isFaulty ? '5 4' : mediumInfo.dashArray;
  let opacity = 1;

  if (selected) {
    strokeWidth = 3.2;
    strokeColor = '#1D4ED8';
  } else if (highlightMode === 'path') {
    strokeWidth = 3.5;
    strokeColor = '#16A34A';
    strokeDasharray = undefined;
  } else if (highlightMode === 'issue_error') {
    strokeWidth = 3.2;
    strokeColor = '#DC2626';
  } else if (highlightMode === 'issue_warning') {
    strokeWidth = 3;
    strokeColor = '#D97706';
  } else if (highlightMode === 'dimmed') {
    opacity = 0.18;
  }

  const labelText = link
    ? link.label
      ? `${link.label} · ${formatBandwidth(link.bandwidthMbps)}`
      : `${link.sourcePort}↔${link.targetPort} · ${formatBandwidth(link.bandwidthMbps)}`
    : '';

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: strokeColor,
          strokeWidth,
          strokeDasharray,
          opacity,
        }}
      />
      {labelText && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
              opacity,
              zIndex: 10,
            }}
            className={`nodrag nopan rounded border px-1.5 py-0.5 font-mono text-[10px] leading-tight whitespace-nowrap transition-colors ${
              isFaulty
                ? 'border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/90 dark:text-red-300'
                : selected || highlightMode === 'path'
                  ? 'border-blue-400 bg-blue-50 text-blue-900 dark:border-blue-500 dark:bg-blue-950 dark:text-blue-200'
                  : 'border-slate-200 bg-white/95 text-slate-600 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-300'
            }`}
          >
            {labelText}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export const NetworkEdge = memo(NetworkEdgeComponent);
