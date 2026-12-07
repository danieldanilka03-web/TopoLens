import type {
  DeviceStatus,
  DeviceTypeCode,
  LinkMedium,
  LinkStatus,
  UserRole,
} from '../src/db/schema';

export interface DeviceTypeMeta {
  code: DeviceTypeCode;
  label: string;
  shortLabel: string;
  defaultPorts: number;
  portPrefix: string;
  defaultModel: string;
  defaultVendor: string;
  accentHex: string;
  description: string;
}

export const DEVICE_CATALOG: Record<DeviceTypeCode, DeviceTypeMeta> = {
  router: {
    code: 'router',
    label: 'Маршрутизатор',
    shortLabel: 'Маршрутизатор',
    defaultPorts: 6,
    portPrefix: 'gi0/',
    defaultModel: 'ISR 4331',
    defaultVendor: 'Cisco',
    accentHex: '#2563EB',
    description: 'Устройство L3-маршрутизации между сегментами сети и WAN.',
  },
  switch: {
    code: 'switch',
    label: 'Коммутатор',
    shortLabel: 'Коммутатор',
    defaultPorts: 24,
    portPrefix: 'fa0/',
    defaultModel: 'Catalyst 9200L',
    defaultVendor: 'Cisco',
    accentHex: '#0D9488',
    description: 'Коммутатор L2/L3 доступа или распределения с поддержкой VLAN.',
  },
  server: {
    code: 'server',
    label: 'Сервер',
    shortLabel: 'Сервер',
    defaultPorts: 4,
    portPrefix: 'eth',
    defaultModel: 'PowerEdge R750',
    defaultVendor: 'Dell',
    accentHex: '#4F46E5',
    description: 'Вычислительный узел приложений, СУБД или инфраструктурных служб.',
  },
  workstation: {
    code: 'workstation',
    label: 'Рабочая станция',
    shortLabel: 'Станция',
    defaultPorts: 1,
    portPrefix: 'eth',
    defaultModel: 'ThinkStation P3',
    defaultVendor: 'Lenovo',
    accentHex: '#475569',
    description: 'Клиентский ПК или терминал конечного пользователя.',
  },
  firewall: {
    code: 'firewall',
    label: 'Межсетевой экран',
    shortLabel: 'Экран (FW)',
    defaultPorts: 8,
    portPrefix: 'port',
    defaultModel: 'FortiGate 100F',
    defaultVendor: 'Fortinet',
    accentHex: '#DC2626',
    description: 'Периметровая фильтрация трафика, NAT, VPN и защита DMZ.',
  },
  access_point: {
    code: 'access_point',
    label: 'Точка доступа',
    shortLabel: 'Точка Wi-Fi',
    defaultPorts: 2,
    portPrefix: 'wlan',
    defaultModel: 'UniFi U6 Pro',
    defaultVendor: 'Ubiquiti',
    accentHex: '#0284C7',
    description: 'Беспроводная точка доступа Wi-Fi для мобильных клиентов.',
  },
  cloud: {
    code: 'cloud',
    label: 'Облако / Интернет',
    shortLabel: 'Интернет',
    defaultPorts: 4,
    portPrefix: 'wan',
    defaultModel: 'ISP Uplink / Cloud',
    defaultVendor: 'External',
    accentHex: '#64748B',
    description: 'Внешняя сеть провайдера, Интернет или облачная инфраструктура.',
  },
};

export const DEVICE_TYPE_LIST: DeviceTypeMeta[] = Object.values(DEVICE_CATALOG);

export const LINK_MEDIUM_META: Record<
  LinkMedium,
  { label: string; color: string; dashArray?: string; defaultBandwidth: number; defaultLatency: number }
> = {
  copper: {
    label: 'Медь (UTP)',
    color: '#3B82F6',
    defaultBandwidth: 1000,
    defaultLatency: 0.8,
  },
  fiber: {
    label: 'Оптика (Fiber)',
    color: '#0D9488',
    defaultBandwidth: 10000,
    defaultLatency: 0.3,
  },
  wifi: {
    label: 'Wi-Fi',
    color: '#D97706',
    dashArray: '6 4',
    defaultBandwidth: 600,
    defaultLatency: 3.5,
  },
};

export const DEVICE_STATUS_LABEL: Record<DeviceStatus, string> = {
  active: 'Активно',
  disabled: 'Отключено',
};

export const LINK_STATUS_LABEL: Record<LinkStatus, string> = {
  active: 'Активна',
  faulty: 'Неисправна',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Администратор',
  engineer: 'Инженер',
  viewer: 'Наблюдатель',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  admin: 'Полный доступ: управление пользователями, справочником типов и любыми схемами.',
  engineer: 'Создание и редактирование своих схем, импорт/экспорт, запуск анализа.',
  viewer: 'Просмотр схем, поиск, фильтрация и просмотр отчётов анализа без права правки.',
};
