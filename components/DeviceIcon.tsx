'use client';

import React from 'react';
import {
  Camera,
  Cloud,
  Cpu,
  HardDrive,
  Monitor,
  Network,
  Phone,
  Printer,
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
    default: {
      const normalized = String(type).toLowerCase();
      if (normalized.includes('nas') || normalized.includes('storage') || normalized.includes('san')) {
        return <HardDrive className={className} />;
      }
      if (normalized.includes('print')) {
        return <Printer className={className} />;
      }
      if (normalized.includes('cam') || normalized.includes('cctv')) {
        return <Camera className={className} />;
      }
      if (normalized.includes('phone') || normalized.includes('voip') || normalized.includes('pbx')) {
        return <Phone className={className} />;
      }
      if (normalized.includes('vpn') || normalized.includes('waf') || normalized.includes('ids')) {
        return <Shield className={className} />;
      }
      return <Cpu className={className} />;
    }
  }
}
