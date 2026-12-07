'use client';

import React from 'react';
import {
  Cloud,
  Monitor,
  Network,
  Router,
  Server,
  Shield,
  Wifi,
} from 'lucide-react';
import type { DeviceTypeCode } from '../src/db/schema';

export function DeviceIcon({
  type,
  className = 'h-4 w-4',
}: {
  type: DeviceTypeCode;
  className?: string;
}) {
  switch (type) {
    case 'router':
      return <Router className={className} />;
    case 'switch':
      return <Network className={className} />;
    case 'server':
      return <Server className={className} />;
    case 'workstation':
      return <Monitor className={className} />;
    case 'firewall':
      return <Shield className={className} />;
    case 'access_point':
      return <Wifi className={className} />;
    case 'cloud':
      return <Cloud className={className} />;
    default:
      return <Network className={className} />;
  }
}
