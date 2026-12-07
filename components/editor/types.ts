import type {
  DeviceSpecificProps,
  DeviceStatus,
  DeviceTypeCode,
  LinkMedium,
  LinkStatus,
} from '../../src/db/schema';

export interface EditorDevice {
  id: string;
  type: DeviceTypeCode;
  name: string;
  model: string;
  vendor: string;
  location: string;
  description: string;
  hostname: string;
  ip: string;
  mask: string;
  mac: string;
  vlan: string;
  portsCount: number;
  status: DeviceStatus;
  posX: number;
  posY: number;
  props: DeviceSpecificProps;
}

export interface EditorLink {
  id: string;
  sourceDeviceId: string;
  targetDeviceId: string;
  sourcePort: string;
  targetPort: string;
  medium: LinkMedium;
  bandwidthMbps: number;
  latencyMs: number;
  lengthM: number;
  status: LinkStatus;
  label: string;
}

export interface DeviceTypeRecord {
  id: number;
  code: DeviceTypeCode;
  label: string;
  defaultPorts: number;
  defaultModel: string;
  defaultVendor: string;
  description: string;
  usageCount?: number;
}

export interface DiagramMeta {
  id: number;
  ownerId: number;
  ownerName: string;
  ownerEmail: string;
  title: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  canEdit: boolean;
  canDelete: boolean;
}

export interface FilterState {
  query: string;
  type: DeviceTypeCode | 'all';
  status: DeviceStatus | 'all';
  vlan: string;
  connectivity: 'all' | 'connected' | 'isolated';
}

export interface NetworkNodeData extends Record<string, unknown> {
  device: EditorDevice;
  usedPorts: number;
  highlightMode: 'none' | 'match' | 'dimmed' | 'issue_error' | 'issue_warning' | 'path';
  typeShortLabel?: string;
  typeAccentHex?: string;
}

export interface NetworkEdgeData extends Record<string, unknown> {
  link: EditorLink;
  highlightMode: 'none' | 'dimmed' | 'issue_error' | 'issue_warning' | 'path';
}
