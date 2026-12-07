import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeTopology,
  findShortestPath,
  type GraphDevice,
  type GraphLink,
} from './topology-analysis';
import {
  isValidIpv4,
  isValidMac,
  isValidSubnetMask,
  isValidVlan,
  validateNewLink,
} from './validation';

test('detects isolated device and disconnected network segments', () => {
  const devices: GraphDevice[] = [
    { id: 'r1', type: 'router', name: 'Core-R1', status: 'active' },
    { id: 'sw1', type: 'switch', name: 'SW-1', status: 'active' },
    { id: 'pc1', type: 'workstation', name: 'WS-1', status: 'active' },
    { id: 'srv-iso', type: 'server', name: 'Isolated-SRV', status: 'active' },
    { id: 'sw2', type: 'switch', name: 'Detached-SW', status: 'active' },
    { id: 'pc2', type: 'workstation', name: 'Detached-PC', status: 'active' },
  ];

  const links: GraphLink[] = [
    {
      id: 'l1',
      sourceDeviceId: 'r1',
      targetDeviceId: 'sw1',
      sourcePort: 'eth1',
      targetPort: 'eth1',
      medium: 'fiber',
      bandwidthMbps: 10000,
      latencyMs: 1,
      status: 'active',
    },
    {
      id: 'l2',
      sourceDeviceId: 'sw1',
      targetDeviceId: 'pc1',
      sourcePort: 'eth2',
      targetPort: 'eth1',
      medium: 'copper',
      bandwidthMbps: 1000,
      latencyMs: 0.5,
      status: 'active',
    },
    {
      id: 'l3',
      sourceDeviceId: 'sw2',
      targetDeviceId: 'pc2',
      sourcePort: 'eth1',
      targetPort: 'eth1',
      medium: 'copper',
      bandwidthMbps: 1000,
      latencyMs: 0.5,
      status: 'active',
    },
  ];

  const report = analyzeTopology(devices, links);

  assert.deepEqual(report.isolatedDeviceIds, ['srv-iso']);
  assert.equal(report.summary.isolatedCount, 1);
  assert.equal(report.summary.componentsCount, 3);
  assert.ok(
    report.issues.some((i) => i.category === 'disconnected_segments'),
    'Should flag disconnected network segments'
  );
  assert.ok(
    report.issues.some(
      (i) => i.category === 'missing_link' && i.deviceIds.includes('r1')
    ),
    'Router with only 1 link should trigger missing_link warning'
  );
  assert.ok(
    report.issues.some(
      (i) => i.category === 'missing_link' && i.deviceIds.includes('sw2')
    ),
    'Switch without uplink should trigger missing_link warning'
  );
});

test('Tarjan algorithm identifies articulation points and bridges', () => {
  // Two triangles joined by a single bridge link (r1 -- r2)
  const devices: GraphDevice[] = [
    { id: 'a1', type: 'switch', name: 'A1', status: 'active' },
    { id: 'a2', type: 'switch', name: 'A2', status: 'active' },
    { id: 'r1', type: 'router', name: 'R1', status: 'active' },
    { id: 'r2', type: 'router', name: 'R2', status: 'active' },
    { id: 'b1', type: 'switch', name: 'B1', status: 'active' },
    { id: 'b2', type: 'switch', name: 'B2', status: 'active' },
  ];

  const links: GraphLink[] = [
    { id: 'e1', sourceDeviceId: 'a1', targetDeviceId: 'a2', sourcePort: 'p1', targetPort: 'p1', medium: 'copper', bandwidthMbps: 1000, latencyMs: 1, status: 'active' },
    { id: 'e2', sourceDeviceId: 'a1', targetDeviceId: 'r1', sourcePort: 'p2', targetPort: 'p1', medium: 'fiber', bandwidthMbps: 10000, latencyMs: 1, status: 'active' },
    { id: 'e3', sourceDeviceId: 'a2', targetDeviceId: 'r1', sourcePort: 'p2', targetPort: 'p2', medium: 'fiber', bandwidthMbps: 10000, latencyMs: 1, status: 'active' },
    { id: 'bridge-1', sourceDeviceId: 'r1', targetDeviceId: 'r2', sourcePort: 'p3', targetPort: 'p1', medium: 'fiber', bandwidthMbps: 10000, latencyMs: 4, status: 'active' },
    { id: 'e4', sourceDeviceId: 'r2', targetDeviceId: 'b1', sourcePort: 'p2', targetPort: 'p1', medium: 'fiber', bandwidthMbps: 10000, latencyMs: 1, status: 'active' },
    { id: 'e5', sourceDeviceId: 'r2', targetDeviceId: 'b2', sourcePort: 'p3', targetPort: 'p1', medium: 'fiber', bandwidthMbps: 10000, latencyMs: 1, status: 'active' },
    { id: 'e6', sourceDeviceId: 'b1', targetDeviceId: 'b2', sourcePort: 'p2', targetPort: 'p2', medium: 'copper', bandwidthMbps: 1000, latencyMs: 1, status: 'active' },
  ];

  const report = analyzeTopology(devices, links);

  assert.equal(report.summary.componentsCount, 1);
  assert.deepEqual(report.articulationPointIds.sort(), ['r1', 'r2']);
  assert.equal(report.bridges.length, 1);
  assert.equal(report.bridges[0].linkId, 'bridge-1');
});

test('shortest path respects link latency, faulty links, and disabled devices', () => {
  const devices: GraphDevice[] = [
    { id: 'n1', type: 'workstation', name: 'N1', status: 'active' },
    { id: 'n2', type: 'switch', name: 'N2', status: 'active' },
    { id: 'n3', type: 'router', name: 'N3', status: 'active' },
    { id: 'n4', type: 'server', name: 'N4', status: 'active' },
  ];

  const links: GraphLink[] = [
    { id: 'fast-faulty', sourceDeviceId: 'n1', targetDeviceId: 'n4', sourcePort: 'p1', targetPort: 'p1', medium: 'fiber', bandwidthMbps: 10000, latencyMs: 1, status: 'faulty' },
    { id: 'l1', sourceDeviceId: 'n1', targetDeviceId: 'n2', sourcePort: 'p2', targetPort: 'p1', medium: 'copper', bandwidthMbps: 1000, latencyMs: 2, status: 'active' },
    { id: 'l2', sourceDeviceId: 'n2', targetDeviceId: 'n3', sourcePort: 'p2', targetPort: 'p1', medium: 'fiber', bandwidthMbps: 10000, latencyMs: 3, status: 'active' },
    { id: 'l3', sourceDeviceId: 'n3', targetDeviceId: 'n4', sourcePort: 'p2', targetPort: 'p2', medium: 'fiber', bandwidthMbps: 5000, latencyMs: 1.5, status: 'active' },
  ];

  const path = findShortestPath(devices, links, 'n1', 'n4');
  assert.equal(path.reachable, true);
  assert.deepEqual(path.deviceIds, ['n1', 'n2', 'n3', 'n4']);
  assert.equal(path.hops, 3);
  assert.equal(path.totalLatencyMs, 6.5);
  assert.equal(path.minBandwidthMbps, 1000);

  // Disabling intermediate router breaks reachability
  const brokenDevices = devices.map((d) =>
    d.id === 'n3' ? { ...d, status: 'disabled' as const } : d
  );
  const brokenPath = findShortestPath(brokenDevices, links, 'n1', 'n4');
  assert.equal(brokenPath.reachable, false);
});

test('validates IPv4, MAC, subnet mask, VLAN, and link rules', () => {
  assert.equal(isValidIpv4('192.168.10.1'), true);
  assert.equal(isValidIpv4('999.1.1.1'), false);
  assert.equal(isValidMac('AA:BB:CC:11:22:33'), true);
  assert.equal(isValidMac('ZZ:BB:CC:11:22:33'), false);
  assert.equal(isValidSubnetMask('255.255.255.0'), true);
  assert.equal(isValidSubnetMask('/24'), true);
  assert.equal(isValidSubnetMask('255.0.255.0'), false);
  assert.equal(isValidVlan('10, 20, 4094'), true);
  assert.equal(isValidVlan('5000'), false);

  const existing = [
    {
      id: 'l1',
      sourceDeviceId: 'd1',
      targetDeviceId: 'd2',
      sourcePort: 'eth1',
      targetPort: 'eth1',
    },
  ];

  assert.equal(
    validateNewLink(
      { sourceDeviceId: 'd1', targetDeviceId: 'd1', sourcePort: 'eth2', targetPort: 'eth3' },
      existing
    ).valid,
    false
  );
  assert.equal(
    validateNewLink(
      { sourceDeviceId: 'd2', targetDeviceId: 'd1', sourcePort: 'eth2', targetPort: 'eth2' },
      existing
    ).valid,
    false
  );
  assert.equal(
    validateNewLink(
      { sourceDeviceId: 'd1', targetDeviceId: 'd3', sourcePort: 'eth1', targetPort: 'eth1' },
      existing
    ).valid,
    false
  );
  assert.equal(
    validateNewLink(
      { sourceDeviceId: 'd1', targetDeviceId: 'd3', sourcePort: 'eth2', targetPort: 'eth1' },
      existing
    ).valid,
    true
  );
});
