import { z } from 'zod';

export const DEVICE_TYPE_CODES = [
  'router',
  'switch',
  'server',
  'workstation',
  'firewall',
  'access_point',
  'cloud',
] as const;

export const DEVICE_TYPE_CODE_REGEX = /^[a-z][a-z0-9_]{1,39}$/;

export const deviceTypeCodeSchema = z
  .string()
  .trim()
  .regex(
    DEVICE_TYPE_CODE_REGEX,
    'Код типа должен начинаться с латинской буквы и содержать только a-z, 0-9 и _ (2–40 символов)'
  );

export const DEVICE_STATUSES = ['active', 'disabled'] as const;
export const LINK_MEDIA = ['copper', 'fiber', 'wifi'] as const;
export const LINK_STATUSES = ['active', 'faulty'] as const;
export const USER_ROLES = ['admin', 'engineer', 'viewer'] as const;

const IPV4_REGEX =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

const MAC_REGEX = /^([0-9A-Fa-f]{2}([:-])){5}[0-9A-Fa-f]{2}$/;

const VALID_SUBNET_OCTETS = new Set([0, 128, 192, 224, 240, 248, 252, 254, 255]);

export function isValidIpv4(value: string): boolean {
  if (!value || value.trim() === '') return true;
  return IPV4_REGEX.test(value.trim());
}

export function isValidMac(value: string): boolean {
  if (!value || value.trim() === '') return true;
  return MAC_REGEX.test(value.trim());
}

export function isValidSubnetMask(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;

  // Allow CIDR notation like /24 or 24
  const cidrMatch = trimmed.match(/^\/?(\d{1,2})$/);
  if (cidrMatch) {
    const prefix = Number(cidrMatch[1]);
    return prefix >= 0 && prefix <= 32;
  }

  // Dotted decimal mask (must be contiguous 1s followed by 0s)
  if (!IPV4_REGEX.test(trimmed)) return false;
  const octets = trimmed.split('.').map(Number);
  let seenNon255 = false;
  for (const octet of octets) {
    if (!VALID_SUBNET_OCTETS.has(octet)) return false;
    if (seenNon255 && octet !== 0) return false;
    if (octet !== 255) seenNon255 = true;
  }
  return true;
}

export function isValidVlan(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  // Allow single VLAN ID (1-4094) or comma-separated list like "10, 20, 100"
  const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return true;
  return parts.every((p) => {
    if (!/^\d{1,4}$/.test(p)) return false;
    const n = Number(p);
    return n >= 1 && n <= 4094;
  });
}

export const devicePropsSchema = z
  .object({
    routingProtocol: z.string().max(120).optional(),
    routes: z.string().max(2000).optional(),
    serverRole: z.string().max(120).optional(),
    os: z.string().max(120).optional(),
    firmware: z.string().max(120).optional(),
    ssid: z.string().max(120).optional(),
    wifiBand: z.string().max(60).optional(),
    firewallPolicy: z.string().max(200).optional(),
    asn: z.string().max(40).optional(),
    notes: z.string().max(1000).optional(),
  })
  .passthrough()
  .default({});

export const deviceInputSchema = z.object({
  id: z.string().min(1).max(128),
  type: deviceTypeCodeSchema,
  name: z.string().trim().min(1, 'Укажите название устройства').max(120),
  model: z.string().max(120).default(''),
  vendor: z.string().max(120).default(''),
  location: z.string().max(160).default(''),
  description: z.string().max(1000).default(''),
  hostname: z.string().max(120).default(''),
  ip: z
    .string()
    .max(45)
    .default('')
    .refine(isValidIpv4, 'Некорректный формат IPv4 (например, 192.168.1.1)'),
  mask: z
    .string()
    .max(32)
    .default('')
    .refine(isValidSubnetMask, 'Некорректная маска подсети (например, 255.255.255.0 или /24)'),
  mac: z
    .string()
    .max(32)
    .default('')
    .refine(isValidMac, 'Некорректный MAC-адрес (например, AA:BB:CC:DD:EE:FF)'),
  vlan: z
    .string()
    .max(64)
    .default('')
    .refine(isValidVlan, 'VLAN должен быть числом от 1 до 4094 (или списком через запятую)'),
  portsCount: z.coerce.number().int().min(1).max(128).default(4),
  status: z.enum(DEVICE_STATUSES).default('active'),
  posX: z.coerce.number().finite().default(0),
  posY: z.coerce.number().finite().default(0),
  props: devicePropsSchema,
});

export const linkInputSchema = z
  .object({
    id: z.string().min(1).max(128),
    sourceDeviceId: z.string().min(1).max(128),
    targetDeviceId: z.string().min(1).max(128),
    sourcePort: z.string().trim().min(1, 'Укажите порт источника').max(40),
    targetPort: z.string().trim().min(1, 'Укажите порт назначения').max(40),
    medium: z.enum(LINK_MEDIA).default('copper'),
    bandwidthMbps: z.coerce.number().int().min(1).max(1000000).default(1000),
    latencyMs: z.coerce.number().min(0).max(60000).default(1),
    lengthM: z.coerce.number().min(0).max(1000000).default(10),
    status: z.enum(LINK_STATUSES).default('active'),
    label: z.string().max(120).default(''),
  })
  .refine((l) => l.sourceDeviceId !== l.targetDeviceId, {
    message: 'Нельзя соединить устройство само с собой',
  });

export const diagramCreateSchema = z.object({
  title: z.string().trim().min(1, 'Укажите название схемы').max(160),
  description: z.string().max(1000).default(''),
});

export const diagramSaveSchema = z.object({
  title: z.string().trim().min(1, 'Укажите название схемы').max(160).optional(),
  description: z.string().max(1000).optional(),
  devices: z.array(deviceInputSchema).max(1000),
  links: z.array(linkInputSchema).max(3000),
});

export const diagramImportSchema = z.object({
  version: z.string().optional(),
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().max(1000).optional(),
  devices: z.array(deviceInputSchema).max(1000),
  links: z.array(linkInputSchema).max(3000),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Введите корректный email'),
  password: z.string().min(1, 'Введите пароль').max(128),
});

export const createUserSchema = z.object({
  email: z.string().trim().email('Введите корректный email').max(160),
  name: z.string().trim().min(2, 'Имя должно содержать минимум 2 символа').max(120),
  password: z.string().min(8, 'Пароль должен содержать минимум 8 символов').max(128),
  role: z.enum(USER_ROLES).default('viewer'),
  isActive: z.boolean().default(true),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  role: z.enum(USER_ROLES).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8).max(128).optional(),
});

export const deviceTypeCreateSchema = z.object({
  code: deviceTypeCodeSchema,
  label: z.string().trim().min(1, 'Укажите название типа').max(120),
  defaultPorts: z.coerce.number().int().min(1).max(128).default(4),
  defaultModel: z.string().trim().max(120).default(''),
  defaultVendor: z.string().trim().max(120).default(''),
  description: z.string().trim().max(500).default(''),
});

export const deviceTypeUpdateSchema = z.object({
  label: z.string().trim().min(1, 'Укажите название типа').max(120),
  defaultPorts: z.coerce.number().int().min(1).max(128),
  defaultModel: z.string().trim().max(120).default(''),
  defaultVendor: z.string().trim().max(120).default(''),
  description: z.string().trim().max(500).default(''),
});

export type DeviceInput = z.infer<typeof deviceInputSchema>;
export type LinkInput = z.infer<typeof linkInputSchema>;

export interface LinkValidationResult {
  valid: boolean;
  error?: string;
}

export function validateNewLink(
  candidate: {
    id?: string;
    sourceDeviceId: string;
    targetDeviceId: string;
    sourcePort: string;
    targetPort: string;
  },
  existingLinks: Array<{
    id: string;
    sourceDeviceId: string;
    targetDeviceId: string;
    sourcePort: string;
    targetPort: string;
  }>,
  devicesMap?: Map<string, { portsCount: number; name: string }>
): LinkValidationResult {
  if (candidate.sourceDeviceId === candidate.targetDeviceId) {
    return {
      valid: false,
      error: 'Нельзя соединить устройство само с собой.',
    };
  }

  for (const link of existingLinks) {
    if (candidate.id && link.id === candidate.id) continue;

    // Duplicate link between same pair of devices (undirected)
    const samePair =
      (link.sourceDeviceId === candidate.sourceDeviceId &&
        link.targetDeviceId === candidate.targetDeviceId) ||
      (link.sourceDeviceId === candidate.targetDeviceId &&
        link.targetDeviceId === candidate.sourceDeviceId);
    if (samePair) {
      return {
        valid: false,
        error: 'Между этими устройствами уже существует связь.',
      };
    }

    // Source port already occupied
    const sourcePortBusy =
      (link.sourceDeviceId === candidate.sourceDeviceId &&
        link.sourcePort === candidate.sourcePort) ||
      (link.targetDeviceId === candidate.sourceDeviceId &&
        link.targetPort === candidate.sourcePort);
    if (sourcePortBusy) {
      return {
        valid: false,
        error: `Порт ${candidate.sourcePort} на исходном устройстве уже занят.`,
      };
    }

    // Target port already occupied
    const targetPortBusy =
      (link.sourceDeviceId === candidate.targetDeviceId &&
        link.sourcePort === candidate.targetPort) ||
      (link.targetDeviceId === candidate.targetDeviceId &&
        link.targetPort === candidate.targetPort);
    if (targetPortBusy) {
      return {
        valid: false,
        error: `Порт ${candidate.targetPort} на целевом устройстве уже занят.`,
      };
    }
  }

  if (devicesMap) {
    const srcDev = devicesMap.get(candidate.sourceDeviceId);
    const tgtDev = devicesMap.get(candidate.targetDeviceId);
    if (!srcDev || !tgtDev) {
      return {
        valid: false,
        error: 'Одно из выбранных устройств не найдено на схеме.',
      };
    }
  }

  return { valid: true };
}

export function validateDiagramGraphIntegrity(
  devices: DeviceInput[],
  links: LinkInput[]
): LinkValidationResult {
  const deviceMap = new Map<string, { portsCount: number; name: string }>();
  for (const d of devices) {
    deviceMap.set(d.id, { portsCount: d.portsCount, name: d.name });
  }

  const seenLinks: LinkInput[] = [];
  for (const link of links) {
    const check = validateNewLink(link, seenLinks, deviceMap);
    if (!check.valid) {
      return check;
    }
    seenLinks.push(link);
  }
  return { valid: true };
}

export function getNextAvailablePort(
  deviceId: string,
  portsCount: number,
  existingLinks: Array<{
    sourceDeviceId: string;
    targetDeviceId: string;
    sourcePort: string;
    targetPort: string;
  }>,
  prefix = 'eth'
): string | null {
  const used = new Set<string>();
  for (const l of existingLinks) {
    if (l.sourceDeviceId === deviceId) used.add(l.sourcePort);
    if (l.targetDeviceId === deviceId) used.add(l.targetPort);
  }
  for (let i = 1; i <= Math.max(1, portsCount); i++) {
    const port = `${prefix}${i}`;
    if (!used.has(port)) return port;
  }
  return null;
}
