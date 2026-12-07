import type {
  DeviceStatus,
  DeviceTypeCode,
  LinkMedium,
  LinkStatus,
} from '../src/db/schema';

export interface GraphDevice {
  id: string;
  type: DeviceTypeCode;
  name: string;
  ip?: string;
  vlan?: string;
  status: DeviceStatus;
  portsCount?: number;
}

export interface GraphLink {
  id: string;
  sourceDeviceId: string;
  targetDeviceId: string;
  sourcePort: string;
  targetPort: string;
  medium: LinkMedium;
  bandwidthMbps: number;
  latencyMs: number;
  status: LinkStatus;
  label?: string;
}

export type IssueSeverity = 'error' | 'warning';

export type IssueCategory =
  | 'isolated'
  | 'disconnected_segments'
  | 'missing_link'
  | 'bottleneck'
  | 'faulty_link'
  | 'disabled_device';

export interface TopologyIssue {
  id: string;
  severity: IssueSeverity;
  category: IssueCategory;
  title: string;
  description: string;
  deviceIds: string[];
  linkIds: string[];
}

export interface ConnectedComponentInfo {
  index: number;
  deviceIds: string[];
  deviceNames: string[];
  size: number;
}

export interface BridgeInfo {
  linkId: string;
  sourceDeviceId: string;
  targetDeviceId: string;
  sourceName: string;
  targetName: string;
}

export interface EquipmentStat {
  type: DeviceTypeCode;
  count: number;
  percentage: number;
}

export interface MediumStat {
  medium: LinkMedium;
  count: number;
  percentage: number;
}

export interface DeviceDegreeInfo {
  deviceId: string;
  name: string;
  type: DeviceTypeCode;
  degree: number;
  activeDegree: number;
}

export interface ShortestPathResult {
  reachable: boolean;
  deviceIds: string[];
  linkIds: string[];
  hops: number;
  totalLatencyMs: number;
  minBandwidthMbps: number;
  reason?: string;
}

export interface TopologyAnalysisReport {
  analyzedAt: string;
  summary: {
    totalDevices: number;
    activeDevices: number;
    disabledDevices: number;
    totalLinks: number;
    activeLinks: number;
    faultyLinks: number;
    isolatedCount: number;
    componentsCount: number;
    articulationPointsCount: number;
    bridgesCount: number;
    errorsCount: number;
    warningsCount: number;
    avgDegree: number;
  };
  isolatedDeviceIds: string[];
  components: ConnectedComponentInfo[];
  articulationPointIds: string[];
  bridges: BridgeInfo[];
  equipmentStats: EquipmentStat[];
  mediumStats: MediumStat[];
  deviceDegrees: DeviceDegreeInfo[];
  issues: TopologyIssue[];
}

const ALL_DEVICE_TYPES: DeviceTypeCode[] = [
  'router',
  'switch',
  'server',
  'workstation',
  'firewall',
  'access_point',
  'cloud',
];

const ALL_MEDIA: LinkMedium[] = ['copper', 'fiber', 'wifi'];

const UPLINK_TARGETS: Set<DeviceTypeCode> = new Set([
  'router',
  'firewall',
  'cloud',
  'switch',
]);

export function analyzeTopology(
  devices: GraphDevice[],
  links: GraphLink[]
): TopologyAnalysisReport {
  const deviceMap = new Map<string, GraphDevice>();
  for (const d of devices) {
    deviceMap.set(d.id, d);
  }

  // Adjacency lists: all valid links (structural) and active operational links
  const allAdj = new Map<string, Array<{ neighborId: string; link: GraphLink }>>();
  const activeAdj = new Map<string, Array<{ neighborId: string; link: GraphLink }>>();

  for (const d of devices) {
    allAdj.set(d.id, []);
    activeAdj.set(d.id, []);
  }

  const validLinks: GraphLink[] = [];
  for (const link of links) {
    if (
      link.sourceDeviceId === link.targetDeviceId ||
      !deviceMap.has(link.sourceDeviceId) ||
      !deviceMap.has(link.targetDeviceId)
    ) {
      continue;
    }
    validLinks.push(link);
    allAdj.get(link.sourceDeviceId)!.push({ neighborId: link.targetDeviceId, link });
    allAdj.get(link.targetDeviceId)!.push({ neighborId: link.sourceDeviceId, link });

    const src = deviceMap.get(link.sourceDeviceId)!;
    const tgt = deviceMap.get(link.targetDeviceId)!;
    if (
      link.status === 'active' &&
      src.status === 'active' &&
      tgt.status === 'active'
    ) {
      activeAdj.get(link.sourceDeviceId)!.push({ neighborId: link.targetDeviceId, link });
      activeAdj.get(link.targetDeviceId)!.push({ neighborId: link.sourceDeviceId, link });
    }
  }

  const issues: TopologyIssue[] = [];
  let issueSeq = 1;
  const pushIssue = (issue: Omit<TopologyIssue, 'id'>) => {
    issues.push({ id: `issue-${issueSeq++}`, ...issue });
  };

  // 1. Degrees & Isolated devices (degree === 0)
  const isolatedDeviceIds: string[] = [];
  const deviceDegrees: DeviceDegreeInfo[] = devices.map((d) => {
    const degree = allAdj.get(d.id)?.length ?? 0;
    const activeDegree = activeAdj.get(d.id)?.length ?? 0;
    if (degree === 0) {
      isolatedDeviceIds.push(d.id);
      pushIssue({
        severity: 'error',
        category: 'isolated',
        title: `Изолированное устройство: ${d.name}`,
        description: `Устройство «${d.name}» не имеет ни одного соединения с другими узлами сети (степень вершины = 0).`,
        deviceIds: [d.id],
        linkIds: [],
      });
    }
    return {
      deviceId: d.id,
      name: d.name,
      type: d.type,
      degree,
      activeDegree,
    };
  });

  // 2. Disabled devices & faulty links warnings
  let activeDevices = 0;
  let disabledDevices = 0;
  for (const d of devices) {
    if (d.status === 'active') {
      activeDevices++;
    } else {
      disabledDevices++;
      pushIssue({
        severity: 'warning',
        category: 'disabled_device',
        title: `Отключённое устройство: ${d.name}`,
        description: `Устройство «${d.name}» переведено в статус «Отключено» и исключено из активной маршрутизации.`,
        deviceIds: [d.id],
        linkIds: [],
      });
    }
  }

  let activeLinks = 0;
  let faultyLinks = 0;
  for (const link of validLinks) {
    if (link.status === 'active') {
      activeLinks++;
    } else {
      faultyLinks++;
      const srcName = deviceMap.get(link.sourceDeviceId)?.name ?? link.sourceDeviceId;
      const tgtName = deviceMap.get(link.targetDeviceId)?.name ?? link.targetDeviceId;
      pushIssue({
        severity: 'error',
        category: 'faulty_link',
        title: `Неисправный канал связи: ${srcName} ↔ ${tgtName}`,
        description: `Линия между «${srcName}» (${link.sourcePort}) и «${tgtName}» (${link.targetPort}) имеет статус «Неисправна».`,
        deviceIds: [link.sourceDeviceId, link.targetDeviceId],
        linkIds: [link.id],
      });
    }
  }

  // 3. Connected Components (BFS on structural graph)
  const visited = new Set<string>();
  const components: ConnectedComponentInfo[] = [];

  for (const d of devices) {
    if (visited.has(d.id)) continue;
    const queue: string[] = [d.id];
    visited.add(d.id);
    const compIds: string[] = [];

    while (queue.length > 0) {
      const curr = queue.shift()!;
      compIds.push(curr);
      for (const edge of allAdj.get(curr) ?? []) {
        if (!visited.has(edge.neighborId)) {
          visited.add(edge.neighborId);
          queue.push(edge.neighborId);
        }
      }
    }

    components.push({
      index: components.length + 1,
      deviceIds: compIds,
      deviceNames: compIds.map((id) => deviceMap.get(id)?.name ?? id),
      size: compIds.length,
    });
  }

  components.sort((a, b) => b.size - a.size);
  components.forEach((c, idx) => {
    c.index = idx + 1;
  });

  if (components.length > 1) {
    const secondarySegments = components.slice(1);
    const disconnectedDeviceIds = secondarySegments.flatMap((c) => c.deviceIds);
    pushIssue({
      severity: 'error',
      category: 'disconnected_segments',
      title: `Сеть разделена на ${components.length} несвязных сегментов`,
      description: `Обнаружено ${components.length} компонент связности. Основной сегмент содержит ${components[0].size} узл., остальные сегменты изолированы друг от друга.`,
      deviceIds: disconnectedDeviceIds,
      linkIds: [],
    });
  }

  // 4. Structural Missing Links Rules
  const hasCoreOrRouter = devices.some(
    (d) => d.type === 'router' || d.type === 'firewall' || d.type === 'cloud'
  );

  for (const d of devices) {
    const neighbors = allAdj.get(d.id) ?? [];
    const neighborDevices = neighbors
      .map((n) => deviceMap.get(n.neighborId))
      .filter((x): x is GraphDevice => Boolean(x));

    if (d.type === 'workstation') {
      const linkedToSwitch = neighborDevices.some((n) => n.type === 'switch');
      if (!linkedToSwitch && neighbors.length > 0) {
        pushIssue({
          severity: 'warning',
          category: 'missing_link',
          title: `Рабочая станция «${d.name}» не подключена к коммутатору`,
          description: `По правилам проектирования рабочая станция должна подключаться к коммутатору доступа.`,
          deviceIds: [d.id],
          linkIds: [],
        });
      }
    } else if (d.type === 'switch') {
      const hasHigherUplink = neighborDevices.some(
        (n) => n.type === 'router' || n.type === 'firewall' || n.type === 'cloud'
      );
      const hasSwitchUplink = neighborDevices.some((n) => n.type === 'switch');
      if (!hasHigherUplink && !hasSwitchUplink && neighbors.length > 0) {
        pushIssue({
          severity: 'warning',
          category: 'missing_link',
          title: `У коммутатора «${d.name}» отсутствует uplink`,
          description: `Коммутатор «${d.name}» не имеет восходящего соединения (uplink) с маршрутизатором, межсетевым экраном или вышестоящим коммутатором.`,
          deviceIds: [d.id],
          linkIds: [],
        });
      }
    } else if (d.type === 'server') {
      const hasActiveLink = (activeAdj.get(d.id)?.length ?? 0) >= 1;
      if (neighbors.length > 0 && !hasActiveLink) {
        pushIssue({
          severity: 'warning',
          category: 'missing_link',
          title: `У сервера «${d.name}» нет активного рабочего подключения`,
          description: `Все подключённые каналы сервера «${d.name}» неисправны или отключены — требуется минимум одна активная связь.`,
          deviceIds: [d.id],
          linkIds: [],
        });
      }
    } else if (d.type === 'router') {
      if (neighbors.length < 2) {
        pushIssue({
          severity: 'warning',
          category: 'missing_link',
          title: `У маршрутизатора «${d.name}» недостаточно связей (${neighbors.length} из 2+)`,
          description: `Маршрутизатор «${d.name}» должен соединять минимум два сетевых сегмента или устройства (требуется ≥ 2 связей).`,
          deviceIds: [d.id],
          linkIds: [],
        });
      }
    }
  }

  // 5. Tarjan's Algorithm for Articulation Points & Bridges (Single Points of Failure)
  // Run on structural graph (or active graph when operational links exist; structural graph catches topology SPOFs reliably)
  const disc = new Map<string, number>();
  const low = new Map<string, number>();
  const parent = new Map<string, string | null>();
  const articulationSet = new Set<string>();
  const bridges: BridgeInfo[] = [];
  let time = 0;

  function dfsTarjan(u: string) {
    disc.set(u, ++time);
    low.set(u, time);
    let children = 0;

    for (const { neighborId: v, link } of allAdj.get(u) ?? []) {
      if (!disc.has(v)) {
        children++;
        parent.set(v, u);
        dfsTarjan(v);

        low.set(u, Math.min(low.get(u)!, low.get(v)!));

        // Articulation point check
        if (parent.get(u) === null && children > 1) {
          articulationSet.add(u);
        }
        if (parent.get(u) !== null && low.get(v)! >= disc.get(u)!) {
          articulationSet.add(u);
        }

        // Bridge check
        if (low.get(v)! > disc.get(u)!) {
          bridges.push({
            linkId: link.id,
            sourceDeviceId: link.sourceDeviceId,
            targetDeviceId: link.targetDeviceId,
            sourceName: deviceMap.get(link.sourceDeviceId)?.name ?? link.sourceDeviceId,
            targetName: deviceMap.get(link.targetDeviceId)?.name ?? link.targetDeviceId,
          });
        }
      } else if (v !== parent.get(u)) {
        low.set(u, Math.min(low.get(u)!, disc.get(v)!));
      }
    }
  }

  for (const d of devices) {
    if (!disc.has(d.id)) {
      parent.set(d.id, null);
      dfsTarjan(d.id);
    }
  }

  const articulationPointIds = Array.from(articulationSet);
  for (const apId of articulationPointIds) {
    const dev = deviceMap.get(apId);
    if (!dev) continue;
    pushIssue({
      severity: 'warning',
      category: 'bottleneck',
      title: `Единая точка отказа (узел): ${dev.name}`,
      description: `Устройство «${dev.name}» является точкой сочленения (алгоритм Тарьяна): его отказ разделит сеть на изолированные части.`,
      deviceIds: [apId],
      linkIds: [],
    });
  }

  // Only flag critical non-leaf bridges (bridges connecting two multi-node subnetworks) as warnings to avoid spamming every workstation cable,
  // while keeping ALL bridges in `report.bridges`.
  for (const bridge of bridges) {
    const degA = allAdj.get(bridge.sourceDeviceId)?.length ?? 0;
    const degB = allAdj.get(bridge.targetDeviceId)?.length ?? 0;
    if (degA >= 2 && degB >= 2) {
      pushIssue({
        severity: 'warning',
        category: 'bottleneck',
        title: `Критичный мост без резервирования: ${bridge.sourceName} ↔ ${bridge.targetName}`,
        description: `Канал связи между «${bridge.sourceName}» и «${bridge.targetName}» является мостом графа: при его обрыве сегменты сети потеряют связность.`,
        deviceIds: [bridge.sourceDeviceId, bridge.targetDeviceId],
        linkIds: [bridge.linkId],
      });
    }
  }

  // 6. Equipment statistics (built-in + any custom device types present)
  const typeCounts = new Map<DeviceTypeCode, number>();
  for (const t of ALL_DEVICE_TYPES) typeCounts.set(t, 0);
  for (const d of devices) {
    typeCounts.set(d.type, (typeCounts.get(d.type) ?? 0) + 1);
  }
  const equipmentStats: EquipmentStat[] = Array.from(typeCounts.entries()).map(
    ([type, count]) => ({
      type,
      count,
      percentage:
        devices.length > 0 ? Math.round((count / devices.length) * 1000) / 10 : 0,
    })
  );

  // 7. Medium statistics
  const mediumCounts = new Map<LinkMedium, number>();
  for (const m of ALL_MEDIA) mediumCounts.set(m, 0);
  for (const l of validLinks) {
    mediumCounts.set(l.medium, (mediumCounts.get(l.medium) ?? 0) + 1);
  }
  const mediumStats: MediumStat[] = ALL_MEDIA.map((medium) => {
    const count = mediumCounts.get(medium) ?? 0;
    return {
      medium,
      count,
      percentage:
        validLinks.length > 0
          ? Math.round((count / validLinks.length) * 1000) / 10
          : 0,
    };
  });

  const errorsCount = issues.filter((i) => i.severity === 'error').length;
  const warningsCount = issues.filter((i) => i.severity === 'warning').length;
  const avgDegree =
    devices.length > 0
      ? Math.round(((validLinks.length * 2) / devices.length) * 100) / 100
      : 0;

  return {
    analyzedAt: new Date().toISOString(),
    summary: {
      totalDevices: devices.length,
      activeDevices,
      disabledDevices,
      totalLinks: validLinks.length,
      activeLinks,
      faultyLinks,
      isolatedCount: isolatedDeviceIds.length,
      componentsCount: components.length,
      articulationPointsCount: articulationPointIds.length,
      bridgesCount: bridges.length,
      errorsCount,
      warningsCount,
      avgDegree,
    },
    isolatedDeviceIds,
    components,
    articulationPointIds,
    bridges,
    equipmentStats,
    mediumStats,
    deviceDegrees: deviceDegrees.sort((a, b) => b.degree - a.degree),
    issues,
  };
}

/**
 * Computes shortest operational path between two devices using Dijkstra weighted by latencyMs
 * (respecting both device.status === 'active' and link.status === 'active').
 */
export function findShortestPath(
  devices: GraphDevice[],
  links: GraphLink[],
  sourceId: string,
  targetId: string
): ShortestPathResult {
  const deviceMap = new Map(devices.map((d) => [d.id, d]));
  const src = deviceMap.get(sourceId);
  const tgt = deviceMap.get(targetId);

  if (!src || !tgt) {
    return {
      reachable: false,
      deviceIds: [],
      linkIds: [],
      hops: 0,
      totalLatencyMs: 0,
      minBandwidthMbps: 0,
      reason: 'Выбранные устройства не найдены на схеме.',
    };
  }

  if (src.status !== 'active') {
    return {
      reachable: false,
      deviceIds: [],
      linkIds: [],
      hops: 0,
      totalLatencyMs: 0,
      minBandwidthMbps: 0,
      reason: `Исходное устройство «${src.name}» отключено.`,
    };
  }

  if (tgt.status !== 'active') {
    return {
      reachable: false,
      deviceIds: [],
      linkIds: [],
      hops: 0,
      totalLatencyMs: 0,
      minBandwidthMbps: 0,
      reason: `Целевое устройство «${tgt.name}» отключено.`,
    };
  }

  if (sourceId === targetId) {
    return {
      reachable: true,
      deviceIds: [sourceId],
      linkIds: [],
      hops: 0,
      totalLatencyMs: 0,
      minBandwidthMbps: 0,
    };
  }

  const adj = new Map<string, Array<{ neighborId: string; link: GraphLink }>>();
  for (const d of devices) {
    adj.set(d.id, []);
  }

  for (const link of links) {
    if (link.status !== 'active') continue;
    const a = deviceMap.get(link.sourceDeviceId);
    const b = deviceMap.get(link.targetDeviceId);
    if (!a || !b || a.status !== 'active' || b.status !== 'active') continue;
    adj.get(a.id)!.push({ neighborId: b.id, link });
    adj.get(b.id)!.push({ neighborId: a.id, link });
  }

  // Dijkstra by latency (plus tiny epsilon per hop to break zero-latency ties cleanly)
  const dist = new Map<string, number>();
  const prevNode = new Map<string, string>();
  const prevLink = new Map<string, GraphLink>();
  const unvisited = new Set<string>(devices.map((d) => d.id));

  for (const d of devices) dist.set(d.id, Infinity);
  dist.set(sourceId, 0);

  while (unvisited.size > 0) {
    let u: string | null = null;
    let best = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id)!;
      if (d < best) {
        best = d;
        u = id;
      }
    }

    if (u === null || best === Infinity) break;
    unvisited.delete(u);
    if (u === targetId) break;

    for (const { neighborId: v, link } of adj.get(u) ?? []) {
      if (!unvisited.has(v)) continue;
      const weight = Math.max(0, link.latencyMs) + 0.0001;
      const alt = best + weight;
      if (alt < dist.get(v)!) {
        dist.set(v, alt);
        prevNode.set(v, u);
        prevLink.set(v, link);
      }
    }
  }

  if (!prevNode.has(targetId)) {
    return {
      reachable: false,
      deviceIds: [],
      linkIds: [],
      hops: 0,
      totalLatencyMs: 0,
      minBandwidthMbps: 0,
      reason: 'Активный маршрут между узлами отсутствует (сеть разделена или каналы неисправны).',
    };
  }

  const deviceIds: string[] = [];
  const linkIds: string[] = [];
  let totalLatencyMs = 0;
  let minBandwidthMbps = Infinity;

  let cur: string | undefined = targetId;
  while (cur) {
    deviceIds.unshift(cur);
    const edge = prevLink.get(cur);
    if (edge) {
      linkIds.unshift(edge.id);
      totalLatencyMs += edge.latencyMs;
      minBandwidthMbps = Math.min(minBandwidthMbps, edge.bandwidthMbps);
    }
    cur = prevNode.get(cur);
  }

  return {
    reachable: true,
    deviceIds,
    linkIds,
    hops: linkIds.length,
    totalLatencyMs: Math.round(totalLatencyMs * 100) / 100,
    minBandwidthMbps: minBandwidthMbps === Infinity ? 0 : minBandwidthMbps,
  };
}
