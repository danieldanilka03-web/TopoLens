'use client';

import React, { memo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { getDeviceTypeMeta } from '../../lib/device-catalog';
import { DeviceIcon } from '../DeviceIcon';
import type { NetworkNodeData } from './types';

type CustomNetworkNode = Node<NetworkNodeData, 'networkDevice'>;

function NetworkNodeComponent({ data, selected }: NodeProps<CustomNetworkNode>) {
  const { device, usedPorts, highlightMode, typeShortLabel, typeAccentHex } = data;
  const meta = getDeviceTypeMeta(device.type);
  const accentHex = typeAccentHex || meta.accentHex;
  const shortLabel = typeShortLabel || meta.shortLabel;
  const isDisabled = device.status === 'disabled';

  let ringClass = 'border-slate-200 dark:border-slate-700';
  if (selected) {
    ringClass = 'border-blue-600 ring-2 ring-blue-600/30 dark:border-blue-400';
  } else if (highlightMode === 'issue_error') {
    ringClass = 'border-red-600 ring-2 ring-red-500/35 dark:border-red-500';
  } else if (highlightMode === 'issue_warning') {
    ringClass = 'border-amber-500 ring-2 ring-amber-500/35 dark:border-amber-400';
  } else if (highlightMode === 'path') {
    ringClass = 'border-emerald-600 ring-2 ring-emerald-500/40 dark:border-emerald-400';
  } else if (highlightMode === 'match') {
    ringClass = 'border-blue-600 ring-2 ring-blue-500/35 dark:border-blue-400';
  }

  const opacityClass =
    highlightMode === 'dimmed' ? 'opacity-25' : isDisabled ? 'opacity-65' : 'opacity-100';

  const handleStyle =
    '!h-2.5 !w-2.5 !border-2 !border-white !bg-slate-400 hover:!bg-blue-600 dark:!border-slate-900 dark:!bg-slate-500';

  return (
    <div
      data-testid={`device-node-${device.id}`}
      className={`group relative w-[204px] rounded-xl border bg-white px-3 py-2.5 shadow-xs transition-all dark:bg-slate-900 ${ringClass} ${opacityClass}`}
    >
      <Handle id="top" type="source" position={Position.Top} className={handleStyle} />
      <Handle id="right" type="source" position={Position.Right} className={handleStyle} />
      <Handle id="bottom" type="source" position={Position.Bottom} className={handleStyle} />
      <Handle id="left" type="source" position={Position.Left} className={handleStyle} />

      <div className="flex items-start gap-2.5">
        <div
          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white"
          style={{
            backgroundColor: isDisabled ? '#64748B' : accentHex,
          }}
        >
          <DeviceIcon type={device.type} className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
            {device.name}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="truncate">{shortLabel}</span>
            {isDisabled && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-red-600 dark:text-red-400">
                  Откл.
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-1.5 font-mono text-[10px] text-slate-600 tabular-nums dark:border-slate-800 dark:text-slate-400">
        <span className="truncate max-w-[116px]">
          {device.ip || 'IP не задан'}
        </span>
        <span className="shrink-0 text-slate-400 dark:text-slate-500">
          {device.vlan ? `V${device.vlan.split(',')[0].trim()}` : `${usedPorts}/${device.portsCount}p`}
        </span>
      </div>
    </div>
  );
}

export const NetworkNode = memo(NetworkNodeComponent);
