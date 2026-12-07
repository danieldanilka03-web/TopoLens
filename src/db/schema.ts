import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export type UserRole = 'admin' | 'engineer' | 'viewer';
export type BuiltInDeviceTypeCode =
  | 'router'
  | 'switch'
  | 'server'
  | 'workstation'
  | 'firewall'
  | 'access_point'
  | 'cloud';
export type DeviceTypeCode = BuiltInDeviceTypeCode | (string & {});
export type DeviceStatus = 'active' | 'disabled';
export type LinkMedium = 'copper' | 'fiber' | 'wifi';
export type LinkStatus = 'active' | 'faulty';
export type AccessLevel = 'viewer' | 'editor';

export interface DeviceSpecificProps {
  routingProtocol?: string;
  routes?: string;
  serverRole?: string;
  os?: string;
  firmware?: string;
  ssid?: string;
  wifiBand?: string;
  firewallPolicy?: string;
  asn?: string;
  notes?: string;
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  name: text('name').notNull(),
  role: text('role').$type<UserRole>().notNull().default('viewer'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const deviceTypes = pgTable('device_types', {
  id: serial('id').primaryKey(),
  code: text('code').$type<DeviceTypeCode>().notNull().unique(),
  label: text('label').notNull(),
  defaultPorts: integer('default_ports').notNull().default(4),
  defaultModel: text('default_model').notNull().default(''),
  defaultVendor: text('default_vendor').notNull().default(''),
  description: text('description').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const diagrams = pgTable(
  'diagrams',
  {
    id: serial('id').primaryKey(),
    ownerId: integer('owner_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('diagrams_owner_id_idx').on(table.ownerId)]
);

export const devices = pgTable(
  'devices',
  {
    id: text('id').primaryKey(),
    diagramId: integer('diagram_id')
      .references(() => diagrams.id, { onDelete: 'cascade' })
      .notNull(),
    type: text('type').$type<DeviceTypeCode>().notNull(),
    name: text('name').notNull(),
    model: text('model').notNull().default(''),
    vendor: text('vendor').notNull().default(''),
    location: text('location').notNull().default(''),
    description: text('description').notNull().default(''),
    hostname: text('hostname').notNull().default(''),
    ip: text('ip').notNull().default(''),
    mask: text('mask').notNull().default(''),
    mac: text('mac').notNull().default(''),
    vlan: text('vlan').notNull().default(''),
    portsCount: integer('ports_count').notNull().default(4),
    status: text('status').$type<DeviceStatus>().notNull().default('active'),
    posX: doublePrecision('pos_x').notNull().default(0),
    posY: doublePrecision('pos_y').notNull().default(0),
    props: jsonb('props').$type<DeviceSpecificProps>().notNull().default({}),
  },
  (table) => [
    index('devices_diagram_id_idx').on(table.diagramId),
    index('devices_ip_idx').on(table.ip),
    index('devices_name_idx').on(table.name),
  ]
);

export const links = pgTable(
  'links',
  {
    id: text('id').primaryKey(),
    diagramId: integer('diagram_id')
      .references(() => diagrams.id, { onDelete: 'cascade' })
      .notNull(),
    sourceDeviceId: text('source_device_id')
      .references(() => devices.id, { onDelete: 'cascade' })
      .notNull(),
    targetDeviceId: text('target_device_id')
      .references(() => devices.id, { onDelete: 'cascade' })
      .notNull(),
    sourcePort: text('source_port').notNull(),
    targetPort: text('target_port').notNull(),
    medium: text('medium').$type<LinkMedium>().notNull().default('copper'),
    bandwidthMbps: integer('bandwidth_mbps').notNull().default(1000),
    latencyMs: doublePrecision('latency_ms').notNull().default(1),
    lengthM: doublePrecision('length_m').notNull().default(10),
    status: text('status').$type<LinkStatus>().notNull().default('active'),
    label: text('label').notNull().default(''),
  },
  (table) => [
    index('links_diagram_id_idx').on(table.diagramId),
    uniqueIndex('links_unique_pair_idx').on(
      table.diagramId,
      table.sourceDeviceId,
      table.targetDeviceId
    ),
    check('links_no_self_loop', sql`${table.sourceDeviceId} <> ${table.targetDeviceId}`),
  ]
);

export const diagramAccess = pgTable(
  'diagram_access',
  {
    diagramId: integer('diagram_id')
      .references(() => diagrams.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    accessLevel: text('access_level').$type<AccessLevel>().notNull().default('viewer'),
  },
  (table) => [primaryKey({ columns: [table.diagramId, table.userId] })]
);

export const analysisReports = pgTable(
  'analysis_reports',
  {
    id: serial('id').primaryKey(),
    diagramId: integer('diagram_id')
      .references(() => diagrams.id, { onDelete: 'cascade' })
      .notNull(),
    createdBy: integer('created_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    result: jsonb('result').$type<Record<string, unknown>>().notNull(),
  },
  (table) => [index('analysis_reports_diagram_id_idx').on(table.diagramId)]
);

export const usersRelations = relations(users, ({ many }) => ({
  diagrams: many(diagrams),
  accessEntries: many(diagramAccess),
  reports: many(analysisReports),
}));

export const diagramsRelations = relations(diagrams, ({ one, many }) => ({
  owner: one(users, {
    fields: [diagrams.ownerId],
    references: [users.id],
  }),
  devices: many(devices),
  links: many(links),
  accessEntries: many(diagramAccess),
  reports: many(analysisReports),
}));

export const devicesRelations = relations(devices, ({ one }) => ({
  diagram: one(diagrams, {
    fields: [devices.diagramId],
    references: [diagrams.id],
  }),
}));

export const linksRelations = relations(links, ({ one }) => ({
  diagram: one(diagrams, {
    fields: [links.diagramId],
    references: [diagrams.id],
  }),
}));

export const diagramAccessRelations = relations(diagramAccess, ({ one }) => ({
  diagram: one(diagrams, {
    fields: [diagramAccess.diagramId],
    references: [diagrams.id],
  }),
  user: one(users, {
    fields: [diagramAccess.userId],
    references: [users.id],
  }),
}));

export const analysisReportsRelations = relations(analysisReports, ({ one }) => ({
  diagram: one(diagrams, {
    fields: [analysisReports.diagramId],
    references: [diagrams.id],
  }),
  author: one(users, {
    fields: [analysisReports.createdBy],
    references: [users.id],
  }),
}));
