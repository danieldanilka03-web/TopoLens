'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
  type OnEdgesChange,
  type OnNodesChange,
} from '@xyflow/react';
import { toPng, toSvg } from 'html-to-image';
import {
  Activity,
  ArrowLeft,
  Check,
  Download,
  FileJson,
  Grid,
  Image as ImageIcon,
  Loader2,
  Lock,
  Redo2,
  Save,
  Undo2,
  Upload,
} from 'lucide-react';
import {
  getDeviceTypeMeta,
  LINK_MEDIUM_META,
  ROLE_LABELS,
} from '../../lib/device-catalog';
import {
  analyzeTopology,
  type TopologyAnalysisReport,
  type TopologyIssue,
} from '../../lib/topology-analysis';
import {
  getNextAvailablePort,
  isValidIpv4,
  isValidMac,
  isValidSubnetMask,
  isValidVlan,
  validateNewLink,
} from '../../lib/validation';
import type { DeviceTypeCode, UserRole } from '../../src/db/schema';
import { ThemeToggleButton, useTheme } from '../ThemeProvider';
import { AnalysisDrawer } from './AnalysisDrawer';
import { DevicePalette } from './DevicePalette';
import { InspectorPanel } from './InspectorPanel';
import { NetworkEdge } from './NetworkEdge';
import { NetworkNode } from './NetworkNode';
import type {
  DeviceTypeRecord,
  DiagramMeta,
  EditorDevice,
  EditorLink,
  FilterState,
  NetworkEdgeData,
  NetworkNodeData,
} from './types';

interface EditorUser {
  id: number;
  email: string;
  name: string;
  role: UserRole;
}

interface TopologyEditorProps {
  user: EditorUser;
  initialDiagram: DiagramMeta;
  initialDevices: EditorDevice[];
  initialLinks: EditorLink[];
  deviceTypes: DeviceTypeRecord[];
  initialReport: TopologyAnalysisReport | null;
}

interface Snapshot {
  devices: EditorDevice[];
  links: EditorLink[];
}

interface HighlightOverlay {
  kind: 'issue_error' | 'issue_warning' | 'path' | 'component';
  issueId?: string;
  deviceIds: Set<string>;
  linkIds: Set<string>;
}

const NODE_TYPES = { networkDevice: NetworkNode };
const EDGE_TYPES = { networkLink: NetworkEdge };

function TopologyEditorInner({
  user,
  initialDiagram,
  initialDevices,
  initialLinks,
  deviceTypes,
  initialReport,
}: TopologyEditorProps) {
  const { theme } = useTheme();
  const reactFlow = useReactFlow();
  const canvasWrapperRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [diagram, setDiagram] = useState<DiagramMeta>(initialDiagram);
  const [devices, setDevices] = useState<EditorDevice[]>(initialDevices);
  const [links, setLinks] = useState<EditorLink[]>(initialLinks);

  const [selectedDeviceIds, setSelectedDeviceIds] = useState<string[]>([]);
  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(null);

  const [snapToGrid, setSnapToGrid] = useState(true);
  const [isDirty, setIsDirty] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'dirty' | 'error'>('saved');
  const [toast, setToast] = useState<{
    text: string;
    tone: 'info' | 'error' | 'success';
  } | null>(null);

  // Undo / Redo history
  const [past, setPast] = useState<Snapshot[]>([]);
  const [future, setFuture] = useState<Snapshot[]>([]);
  const clipboardRef = useRef<EditorDevice[]>([]);

  // Search & Filter
  const [filter, setFilter] = useState<FilterState>({
    query: '',
    type: 'all',
    status: 'all',
    vlan: '',
    connectivity: 'all',
  });

  // Topology Analysis Panel
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [report, setReport] = useState<TopologyAnalysisReport | null>(
    initialReport
  );
  const [highlight, setHighlight] = useState<HighlightOverlay | null>(null);

  const canEdit = diagram.canEdit;

  const showToast = useCallback(
    (text: string, tone: 'info' | 'error' | 'success' = 'info') => {
      setToast({ text, tone });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);

  const pushHistory = useCallback((currDevices: EditorDevice[], currLinks: EditorLink[]) => {
    setPast((prev) => [
      ...prev.slice(-39),
      {
        devices: currDevices.map((d) => ({ ...d, props: { ...d.props } })),
        links: currLinks.map((l) => ({ ...l })),
      },
    ]);
    setFuture([]);
  }, []);

  const markDirty = useCallback(() => {
    setIsDirty(true);
    setSaveStatus('dirty');
  }, []);

  // Validate all device network fields before saving
  const hasInvalidDeviceFields = useMemo(() => {
    return devices.some(
      (d) =>
        !d.name.trim() ||
        !isValidIpv4(d.ip) ||
        !isValidSubnetMask(d.mask) ||
        !isValidMac(d.mac) ||
        !isValidVlan(d.vlan)
    );
  }, [devices]);

  const saveDiagram = useCallback(
    async (silent = false) => {
      if (!canEdit) return;
      if (hasInvalidDeviceFields) {
        if (!silent) {
          showToast(
            'Исправьте некорректные поля IP, MAC, маски или VLAN перед сохранением.',
            'error'
          );
        }
        return;
      }

      setSaveStatus('saving');
      try {
        const res = await fetch(`/api/diagrams/${diagram.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify({
            title: diagram.title,
            description: diagram.description,
            devices,
            links,
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setSaveStatus('error');
          showToast(data.error || 'Не удалось сохранить схему.', 'error');
          return;
        }

        setIsDirty(false);
        setSaveStatus('saved');
        if (!silent) {
          showToast('Схема сохранена в базе данных.', 'success');
        }
      } catch {
        setSaveStatus('error');
        if (!silent) {
          showToast('Ошибка сети при сохранении схемы.', 'error');
        }
      }
    },
    [canEdit, hasInvalidDeviceFields, diagram.id, diagram.title, diagram.description, devices, links, showToast]
  );

  // Debounced autosave (2.5s after edits)
  useEffect(() => {
    if (!canEdit || !isDirty || hasInvalidDeviceFields) return;
    const timer = setTimeout(() => {
      void saveDiagram(true);
    }, 2500);
    return () => clearTimeout(timer);
  }, [canEdit, isDirty, hasInvalidDeviceFields, saveDiagram]);

  // Degree map for connectivity filter and node port badge
  const degreeMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of devices) map.set(d.id, 0);
    for (const l of links) {
      map.set(l.sourceDeviceId, (map.get(l.sourceDeviceId) ?? 0) + 1);
      map.set(l.targetDeviceId, (map.get(l.targetDeviceId) ?? 0) + 1);
    }
    return map;
  }, [devices, links]);

  const isFilterActive =
    filter.query.trim() !== '' ||
    filter.type !== 'all' ||
    filter.status !== 'all' ||
    filter.vlan !== '' ||
    filter.connectivity !== 'all';

  const matchedDeviceIds = useMemo(() => {
    const q = filter.query.trim().toLowerCase();
    const set = new Set<string>();
    for (const d of devices) {
      if (filter.type !== 'all' && d.type !== filter.type) continue;
      if (filter.status !== 'all' && d.status !== filter.status) continue;
      if (filter.vlan) {
        const vlans = d.vlan
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean);
        if (!vlans.includes(filter.vlan)) continue;
      }
      const deg = degreeMap.get(d.id) ?? 0;
      if (filter.connectivity === 'connected' && deg === 0) continue;
      if (filter.connectivity === 'isolated' && deg > 0) continue;

      if (q) {
        const hay = `${d.name} ${d.ip} ${d.mac} ${d.model} ${d.hostname} ${d.vendor}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      set.add(d.id);
    }
    return set;
  }, [devices, filter, degreeMap]);

  // Build React Flow Nodes
  const rfNodes: Node<NetworkNodeData, 'networkDevice'>[] = useMemo(() => {
    return devices.map((device) => {
      let highlightMode: NetworkNodeData['highlightMode'] = 'none';
      if (highlight) {
        if (highlight.deviceIds.has(device.id)) {
          highlightMode =
            highlight.kind === 'component' ? 'match' : highlight.kind;
        } else {
          highlightMode = 'dimmed';
        }
      } else if (isFilterActive) {
        highlightMode = matchedDeviceIds.has(device.id) ? 'match' : 'dimmed';
      }

      const typeMeta = getDeviceTypeMeta(device.type, deviceTypes);
      return {
        id: device.id,
        type: 'networkDevice',
        position: { x: device.posX, y: device.posY },
        selected: selectedDeviceIds.includes(device.id),
        draggable: canEdit,
        data: {
          device,
          usedPorts: degreeMap.get(device.id) ?? 0,
          highlightMode,
          typeShortLabel: typeMeta.shortLabel,
          typeAccentHex: typeMeta.accentHex,
        },
      };
    });
  }, [
    devices,
    deviceTypes,
    highlight,
    isFilterActive,
    matchedDeviceIds,
    selectedDeviceIds,
    canEdit,
    degreeMap,
  ]);

  // Build React Flow Edges with automatic facing-side port handles
  const deviceById = useMemo(
    () => new Map(devices.map((d) => [d.id, d])),
    [devices]
  );

  const rfEdges: Edge<NetworkEdgeData, 'networkLink'>[] = useMemo(() => {
    return links.map((link) => {
      let highlightMode: NetworkEdgeData['highlightMode'] = 'none';
      if (highlight) {
        if (highlight.linkIds.has(link.id)) {
          highlightMode =
            highlight.kind === 'component' ? 'none' : highlight.kind;
        } else if (
          highlight.kind === 'component' &&
          highlight.deviceIds.has(link.sourceDeviceId) &&
          highlight.deviceIds.has(link.targetDeviceId)
        ) {
          highlightMode = 'none';
        } else {
          highlightMode = 'dimmed';
        }
      } else if (isFilterActive) {
        const bothMatched =
          matchedDeviceIds.has(link.sourceDeviceId) &&
          matchedDeviceIds.has(link.targetDeviceId);
        highlightMode = bothMatched ? 'none' : 'dimmed';
      }

      const src = deviceById.get(link.sourceDeviceId);
      const tgt = deviceById.get(link.targetDeviceId);
      let sourceHandle = 'bottom';
      let targetHandle = 'top';
      if (src && tgt) {
        const dx = tgt.posX - src.posX;
        const dy = tgt.posY - src.posY;
        if (Math.abs(dy) >= Math.abs(dx) * 0.55) {
          if (dy >= 0) {
            sourceHandle = 'bottom';
            targetHandle = 'top';
          } else {
            sourceHandle = 'top';
            targetHandle = 'bottom';
          }
        } else if (dx >= 0) {
          sourceHandle = 'right';
          targetHandle = 'left';
        } else {
          sourceHandle = 'left';
          targetHandle = 'right';
        }
      }

      return {
        id: link.id,
        type: 'networkLink',
        source: link.sourceDeviceId,
        target: link.targetDeviceId,
        sourceHandle,
        targetHandle,
        selected: selectedLinkId === link.id,
        data: {
          link,
          highlightMode,
        },
      };
    });
  }, [links, deviceById, highlight, isFilterActive, matchedDeviceIds, selectedLinkId]);

  // Add device from palette (click or drop)
  const addDeviceAt = useCallback(
    (type: DeviceTypeCode, position?: { x: number; y: number }) => {
      if (!canEdit) return;
      const meta = getDeviceTypeMeta(type, deviceTypes);
      const countOfType = devices.filter((d) => d.type === type).length + 1;
      const prefixMap: Record<string, string> = {
        router: 'RTR',
        switch: 'SW',
        server: 'SRV',
        workstation: 'WS',
        firewall: 'FW',
        access_point: 'AP',
        cloud: 'WAN',
      };
      const namePrefix =
        prefixMap[type] ||
        String(type).replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase() ||
        'DEV';

      const pos = position ?? {
        x: 240 + ((devices.length * 48) % 360),
        y: 160 + ((devices.length * 40) % 280),
      };

      const newDevice: EditorDevice = {
        id: `d${diagram.id}-${crypto.randomUUID().slice(0, 8)}`,
        type,
        name: `${namePrefix}-${String(countOfType).padStart(2, '0')}`,
        model: meta.defaultModel,
        vendor: meta.defaultVendor,
        location: '',
        description: '',
        hostname: '',
        ip: '',
        mask: '255.255.255.0',
        mac: '',
        vlan: '',
        portsCount: meta.defaultPorts,
        status: 'active',
        posX: snapToGrid ? Math.round(pos.x / 20) * 20 : Math.round(pos.x),
        posY: snapToGrid ? Math.round(pos.y / 20) * 20 : Math.round(pos.y),
        props: {},
      };

      pushHistory(devices, links);
      setDevices((prev) => [...prev, newDevice]);
      setSelectedDeviceIds([newDevice.id]);
      setSelectedLinkId(null);
      markDirty();
      showToast(`Добавлено устройство ${newDevice.name}.`, 'info');
    },
    [canEdit, deviceTypes, devices, diagram.id, snapToGrid, pushHistory, links, markDirty, showToast]
  );

  const handleNodesChange: OnNodesChange<
    Node<NetworkNodeData, 'networkDevice'>
  > = useCallback(
    (changes) => {
      let dragged = false;
      for (const ch of changes) {
        if (ch.type === 'position' && ch.position && canEdit) {
          dragged = true;
          const { x, y } = ch.position;
          setDevices((prev) =>
            prev.map((d) =>
              d.id === ch.id
                ? {
                    ...d,
                    posX: Math.round(x),
                    posY: Math.round(y),
                  }
                : d
            )
          );
        }
        if (ch.type === 'select') {
          setSelectedDeviceIds((prev) => {
            if (ch.selected) {
              return prev.includes(ch.id) ? prev : [...prev, ch.id];
            }
            return prev.filter((id) => id !== ch.id);
          });
          if (ch.selected) setSelectedLinkId(null);
        }
      }
      if (dragged) markDirty();
    },
    [canEdit, markDirty]
  );

  const handleEdgesChange: OnEdgesChange<
    Edge<NetworkEdgeData, 'networkLink'>
  > = useCallback((changes) => {
    for (const ch of changes) {
      if (ch.type === 'select') {
        if (ch.selected) {
          setSelectedLinkId(ch.id);
          setSelectedDeviceIds([]);
        } else {
          setSelectedLinkId((prev) => (prev === ch.id ? null : prev));
        }
      }
    }
  }, []);

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!canEdit) return;
      if (!connection.source || !connection.target) return;

      if (connection.source === connection.target) {
        showToast('Нельзя соединить устройство само с собой.', 'error');
        return;
      }

      const srcDev = devices.find((d) => d.id === connection.source);
      const tgtDev = devices.find((d) => d.id === connection.target);
      if (!srcDev || !tgtDev) return;

      const srcPrefix = getDeviceTypeMeta(srcDev.type, deviceTypes).portPrefix;
      const tgtPrefix = getDeviceTypeMeta(tgtDev.type, deviceTypes).portPrefix;

      const sourcePort = getNextAvailablePort(
        srcDev.id,
        srcDev.portsCount,
        links,
        srcPrefix
      );
      if (!sourcePort) {
        showToast(
          `На устройстве «${srcDev.name}» все порты (${srcDev.portsCount}) заняты.`,
          'error'
        );
        return;
      }

      const targetPort = getNextAvailablePort(
        tgtDev.id,
        tgtDev.portsCount,
        links,
        tgtPrefix
      );
      if (!targetPort) {
        showToast(
          `На устройстве «${tgtDev.name}» все порты (${tgtDev.portsCount}) заняты.`,
          'error'
        );
        return;
      }

      const validation = validateNewLink(
        {
          sourceDeviceId: srcDev.id,
          targetDeviceId: tgtDev.id,
          sourcePort,
          targetPort,
        },
        links
      );
      if (!validation.valid) {
        showToast(validation.error || 'Невозможно создать связь.', 'error');
        return;
      }

      const medium =
        srcDev.type === 'access_point' || tgtDev.type === 'access_point'
          ? 'wifi'
          : (srcDev.type === 'router' || srcDev.type === 'firewall') &&
              (tgtDev.type === 'router' ||
                tgtDev.type === 'switch' ||
                tgtDev.type === 'cloud')
            ? 'fiber'
            : 'copper';

      const mediumMeta = LINK_MEDIUM_META[medium];
      const newLink: EditorLink = {
        id: `d${diagram.id}-l-${crypto.randomUUID().slice(0, 8)}`,
        sourceDeviceId: srcDev.id,
        targetDeviceId: tgtDev.id,
        sourcePort,
        targetPort,
        medium,
        bandwidthMbps: mediumMeta.defaultBandwidth,
        latencyMs: mediumMeta.defaultLatency,
        lengthM: 15,
        status: 'active',
        label: '',
      };

      pushHistory(devices, links);
      setLinks((prev) => [...prev, newLink]);
      setSelectedLinkId(newLink.id);
      setSelectedDeviceIds([]);
      markDirty();
      showToast(
        `Создана связь ${srcDev.name} (${sourcePort}) ↔ ${tgtDev.name} (${targetPort}).`,
        'success'
      );
    },
    [canEdit, devices, deviceTypes, links, diagram.id, pushHistory, markDirty, showToast]
  );

  const handleUpdateDevice = useCallback(
    (id: string, patch: Partial<EditorDevice>) => {
      if (!canEdit) return;
      setDevices((prev) =>
        prev.map((d) => (d.id === id ? { ...d, ...patch } : d))
      );
      markDirty();
    },
    [canEdit, markDirty]
  );

  const handleUpdateLink = useCallback(
    (id: string, patch: Partial<EditorLink>) => {
      if (!canEdit) return;
      setLinks((prev) =>
        prev.map((l) => (l.id === id ? { ...l, ...patch } : l))
      );
      markDirty();
    },
    [canEdit, markDirty]
  );

  const handleDeleteDevices = useCallback(
    (ids: string[]) => {
      if (!canEdit || ids.length === 0) return;
      const idSet = new Set(ids);
      pushHistory(devices, links);
      setDevices((prev) => prev.filter((d) => !idSet.has(d.id)));
      setLinks((prev) =>
        prev.filter(
          (l) => !idSet.has(l.sourceDeviceId) && !idSet.has(l.targetDeviceId)
        )
      );
      setSelectedDeviceIds([]);
      markDirty();
    },
    [canEdit, devices, links, pushHistory, markDirty]
  );

  const handleDeleteLink = useCallback(
    (id: string) => {
      if (!canEdit) return;
      pushHistory(devices, links);
      setLinks((prev) => prev.filter((l) => l.id !== id));
      setSelectedLinkId(null);
      markDirty();
    },
    [canEdit, devices, links, pushHistory, markDirty]
  );

  const handleDuplicateDevices = useCallback(
    (ids: string[]) => {
      if (!canEdit || ids.length === 0) return;
      const toClone = devices.filter((d) => ids.includes(d.id));
      if (toClone.length === 0) return;
      pushHistory(devices, links);
      const clones = toClone.map((orig) => ({
        ...orig,
        id: `d${diagram.id}-${crypto.randomUUID().slice(0, 8)}`,
        name: `${orig.name}-copy`,
        posX: orig.posX + 40,
        posY: orig.posY + 40,
        props: { ...orig.props },
      }));
      setDevices((prev) => [...prev, ...clones]);
      setSelectedDeviceIds(clones.map((c) => c.id));
      setSelectedLinkId(null);
      markDirty();
      showToast(`Скопировано устройств: ${clones.length}.`, 'info');
    },
    [canEdit, devices, links, diagram.id, pushHistory, markDirty, showToast]
  );

  const handleUndo = useCallback(() => {
    if (!canEdit || past.length === 0) return;
    const previous = past[past.length - 1];
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [
      {
        devices: devices.map((d) => ({ ...d, props: { ...d.props } })),
        links: links.map((l) => ({ ...l })),
      },
      ...f.slice(0, 39),
    ]);
    setDevices(previous.devices);
    setLinks(previous.links);
    markDirty();
  }, [canEdit, past, devices, links, markDirty]);

  const handleRedo = useCallback(() => {
    if (!canEdit || future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((p) => [
      ...p.slice(-39),
      {
        devices: devices.map((d) => ({ ...d, props: { ...d.props } })),
        links: links.map((l) => ({ ...l })),
      },
    ]);
    setDevices(next.devices);
    setLinks(next.links);
    markDirty();
  }, [canEdit, future, devices, links, markDirty]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saveDiagram(false);
        return;
      }

      if (isInputFocused) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        if (selectedDeviceIds.length > 0) {
          clipboardRef.current = devices.filter((d) =>
            selectedDeviceIds.includes(d.id)
          );
          showToast(
            `Скопировано в буфер: ${clipboardRef.current.length}`,
            'info'
          );
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        if (canEdit && clipboardRef.current.length > 0) {
          e.preventDefault();
          handleDuplicateDevices(clipboardRef.current.map((d) => d.id));
        }
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (!canEdit) return;
        if (selectedDeviceIds.length > 0) {
          e.preventDefault();
          handleDeleteDevices(selectedDeviceIds);
        } else if (selectedLinkId) {
          e.preventDefault();
          handleDeleteLink(selectedLinkId);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    canEdit,
    devices,
    selectedDeviceIds,
    selectedLinkId,
    saveDiagram,
    handleUndo,
    handleRedo,
    handleDuplicateDevices,
    handleDeleteDevices,
    handleDeleteLink,
    showToast,
  ]);

  // Drag & Drop from palette onto canvas
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    const type = e.dataTransfer.getData(
      'application/topolens-device-type'
    ) as DeviceTypeCode;
    if (!type) return;
    const isKnown =
      deviceTypes.some((dt) => dt.code === type) ||
      Boolean(getDeviceTypeMeta(type, deviceTypes));
    if (!isKnown) return;
    const pos = reactFlow.screenToFlowPosition({
      x: e.clientX,
      y: e.clientY,
    });
    addDeviceAt(type, pos);
  };

  const focusDevicesOnCanvas = useCallback(
    (deviceIds: string[]) => {
      if (deviceIds.length === 0) return;
      const targets = devices.filter((d) => deviceIds.includes(d.id));
      if (targets.length === 0) return;
      if (targets.length === 1) {
        void reactFlow.setCenter(targets[0].posX + 94, targets[0].posY + 40, {
          zoom: 1.1,
          duration: 350,
        });
      } else {
        void reactFlow.fitView({
          nodes: targets.map((t) => ({ id: t.id })),
          padding: 0.25,
          duration: 350,
        });
      }
    },
    [devices, reactFlow]
  );

  // Run Topology Analysis (saves if dirty & editable, calls server endpoint, falls back smoothly to live client graph)
  const runAnalysis = useCallback(async () => {
    setAnalysisOpen(true);
    setAnalysisLoading(true);
    try {
      if (canEdit && isDirty && !hasInvalidDeviceFields) {
        await saveDiagram(true);
      }

      const method = canEdit ? 'POST' : 'GET';
      const res = await fetch(`/api/diagrams/${diagram.id}/analysis`, {
        method,
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });

      if (res.ok && !isDirty) {
        const data = await res.json();
        setReport(data.report);
      } else {
        // Live local calculation if unsaved invalid fields exist
        setReport(analyzeTopology(devices, links));
      }
    } catch {
      setReport(analyzeTopology(devices, links));
    } finally {
      setAnalysisLoading(false);
    }
  }, [canEdit, isDirty, hasInvalidDeviceFields, saveDiagram, diagram.id, devices, links]);

  // Export JSON / PNG / SVG
  const handleExportJson = () => {
    const payload = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      title: diagram.title,
      description: diagram.description,
      devices,
      links,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `topology-${diagram.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Схема экспортирована в JSON.', 'success');
  };

  const handleExportImage = async (format: 'png' | 'svg') => {
    const viewportEl = canvasWrapperRef.current?.querySelector(
      '.react-flow__viewport'
    ) as HTMLElement | null;
    const targetEl = viewportEl || canvasWrapperRef.current;
    if (!targetEl) return;

    try {
      const bg = theme === 'dark' ? '#020617' : '#f8fafc';
      const dataUrl =
        format === 'png'
          ? await toPng(canvasWrapperRef.current!, {
              backgroundColor: bg,
              pixelRatio: 2,
            })
          : await toSvg(canvasWrapperRef.current!, {
              backgroundColor: bg,
            });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `topology-${diagram.id}.${format}`;
      a.click();
      showToast(`Изображение сохранено в ${format.toUpperCase()}.`, 'success');
    } catch {
      showToast('Не удалось сформировать изображение схемы.', 'error');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !canEdit) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);

      const res = await fetch(`/api/diagrams/${diagram.id}/import`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify(parsed),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || 'Ошибка импорта JSON.', 'error');
        return;
      }

      pushHistory(devices, links);
      setDevices(data.devices || []);
      setLinks(data.links || []);
      setIsDirty(false);
      setSaveStatus('saved');
      setHighlight(null);
      showToast('Топология успешно импортирована из JSON.', 'success');
      setTimeout(() => void reactFlow.fitView({ padding: 0.2 }), 120);
    } catch {
      showToast('Файл не является корректным JSON.', 'error');
    }
  };

  const selectedDevice =
    selectedDeviceIds.length === 1
      ? devices.find((d) => d.id === selectedDeviceIds[0]) ?? null
      : null;
  const selectedLink = selectedLinkId
    ? links.find((l) => l.id === selectedLinkId) ?? null
    : null;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* Top Editor Toolbar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900">
        {/* Left: Back & Editable Title */}
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/diagrams"
            aria-label="К списку схем"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          <div className="min-w-0">
            {canEdit ? (
              <input
                type="text"
                aria-label="Название схемы"
                value={diagram.title}
                onChange={(e) => {
                  setDiagram((prev) => ({ ...prev, title: e.target.value }));
                  markDirty();
                }}
                className="w-72 xl:w-80 truncate rounded border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-semibold text-slate-900 hover:border-slate-200 focus:border-blue-600 focus:bg-white focus:outline-none dark:text-white dark:hover:border-slate-700 dark:focus:bg-slate-950"
              />
            ) : (
              <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                {diagram.title}
              </div>
            )}
            <div className="flex items-center gap-2 px-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <span>{ROLE_LABELS[user.role]}</span>
              <span aria-hidden="true">·</span>
              {canEdit ? (
                <span className="inline-flex items-center gap-1">
                  {saveStatus === 'saving' && (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Сохранение...
                    </>
                  )}
                  {saveStatus === 'saved' && (
                    <>
                      <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                      Сохранено
                    </>
                  )}
                  {saveStatus === 'dirty' && 'Несохранённые изменения'}
                  {saveStatus === 'error' && (
                    <span className="text-red-600 dark:text-red-400">
                      Ошибка сохранения
                    </span>
                  )}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                  <Lock className="h-3 w-3" />
                  Только просмотр
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Center/Right Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {canEdit && (
            <>
              <div className="flex items-center rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={past.length === 0}
                  title="Отменить (Ctrl+Z)"
                  aria-label="Отменить"
                  className="inline-flex h-8 w-8 items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-35 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={future.length === 0}
                  title="Повторить (Ctrl+Y)"
                  aria-label="Повторить"
                  className="inline-flex h-8 w-8 items-center justify-center border-l border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-35 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSnapToGrid((s) => !s)}
                aria-pressed={snapToGrid}
                title="Привязка к сетке"
                aria-label="Привязка к сетке"
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  snapToGrid
                    ? 'border-blue-600 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                <Grid className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Сетка</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Импорт схемы из JSON"
                aria-label="Импорт JSON"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Upload className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Импорт</span>
              </button>
            </>
          )}

          {/* Export Group */}
          <div className="flex items-center rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={handleExportJson}
              title="Экспорт JSON"
              aria-label="Экспорт JSON"
              className="inline-flex h-8 items-center gap-1 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <FileJson className="h-3.5 w-3.5" />
              <span>JSON</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportImage('png')}
              title="Экспорт PNG"
              aria-label="Экспорт PNG"
              className="inline-flex h-8 items-center gap-1 border-l border-slate-200 px-2 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>PNG</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportImage('svg')}
              title="Экспорт SVG"
              aria-label="Экспорт SVG"
              className="inline-flex h-8 items-center gap-1 border-l border-slate-200 px-2 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span>SVG</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => void runAnalysis()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-600 bg-blue-50 px-3 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100 whitespace-nowrap shrink-0 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-950"
          >
            <Activity className="h-3.5 w-3.5" />
            <span>Анализ топологии</span>
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={() => void saveDiagram(false)}
              disabled={saveStatus === 'saving'}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {saveStatus === 'saving' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>Сохранить</span>
            </button>
          )}

          <ThemeToggleButton />
        </div>
      </header>

      {/* Main Workspace */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* Left Sidebar: Palette & Search/Filters */}
        <DevicePalette
          canEdit={canEdit}
          deviceTypes={deviceTypes}
          devices={devices}
          matchedDeviceIds={matchedDeviceIds}
          isFilterActive={isFilterActive}
          filter={filter}
          onFilterChange={(next) => {
            setHighlight(null);
            setFilter(next);
          }}
          onAddDevice={(type) => addDeviceAt(type)}
          onFocusDevice={(deviceId) => {
            setSelectedDeviceIds([deviceId]);
            setSelectedLinkId(null);
            focusDevicesOnCanvas([deviceId]);
          }}
        />

        {/* Center React Flow Canvas */}
        <div
          ref={canvasWrapperRef}
          data-testid="topology-canvas"
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          className="relative flex-1 bg-slate-50 dark:bg-slate-950"
        >
          <ReactFlow
            className={theme}
            nodes={rfNodes}
            edges={rfEdges}
            nodeTypes={NODE_TYPES}
            edgeTypes={EDGE_TYPES}
            onNodesChange={handleNodesChange}
            onEdgesChange={handleEdgesChange}
            onConnect={handleConnect}
            connectionMode={ConnectionMode.Loose}
            snapToGrid={snapToGrid}
            snapGrid={[20, 20]}
            fitView
            fitViewOptions={{ padding: 0.2 }}
            selectionMode={SelectionMode.Partial}
            nodesDraggable={canEdit}
            nodesConnectable={canEdit}
            elementsSelectable
            onPaneClick={() => {
              setSelectedDeviceIds([]);
              setSelectedLinkId(null);
            }}
            minZoom={0.2}
            maxZoom={2.5}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={20}
              size={1.2}
              color={theme === 'dark' ? '#334155' : '#cbd5e1'}
            />
            <Controls showInteractive={false} />
            <MiniMap
              pannable
              zoomable
              nodeColor={(n) => {
                const data = n.data as NetworkNodeData | undefined;
                if (data?.typeAccentHex) return data.typeAccentHex;
                const dev = data?.device;
                return dev
                  ? getDeviceTypeMeta(dev.type, deviceTypes).accentHex
                  : '#64748b';
              }}
            />
          </ReactFlow>

          {/* Active Highlight Indicator */}
          {highlight && (
            <div className="absolute left-4 top-3 z-20 flex items-center gap-3 rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 text-xs text-slate-800 shadow-xs backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-100">
              <span>
                {highlight.kind === 'path'
                  ? 'Подсвечен кратчайший маршрут'
                  : highlight.kind === 'component'
                    ? 'Подсвечен сегмент связности'
                    : 'Подсвечены элементы проблемы'}
              </span>
              <button
                type="button"
                onClick={() => setHighlight(null)}
                className="font-semibold text-blue-700 hover:underline dark:text-blue-400"
              >
                Сбросить
              </button>
            </div>
          )}

          {/* Toast Notification */}
          {toast && (
            <div
              role="status"
              className={`absolute bottom-4 left-1/2 z-30 -translate-x-1/2 rounded-lg border px-4 py-2 text-xs font-medium shadow-sm ${
                toast.tone === 'error'
                  ? 'border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200'
                  : toast.tone === 'success'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                    : 'border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
              }`}
            >
              {toast.text}
            </div>
          )}
        </div>

        {/* Right Panel: Analysis Drawer OR Property Inspector */}
        {analysisOpen && report ? (
          <AnalysisDrawer
            report={report}
            deviceTypes={deviceTypes}
            devices={devices}
            links={links}
            loading={analysisLoading}
            activeIssueId={highlight?.issueId ?? null}
            onClose={() => {
              setAnalysisOpen(false);
              setHighlight(null);
            }}
            onRerun={() => void runAnalysis()}
            onHighlightIssue={(issue: TopologyIssue) => {
              setHighlight({
                kind:
                  issue.severity === 'error' ? 'issue_error' : 'issue_warning',
                issueId: issue.id,
                deviceIds: new Set(issue.deviceIds),
                linkIds: new Set(issue.linkIds),
              });
              focusDevicesOnCanvas(issue.deviceIds);
            }}
            onHighlightComponent={(deviceIds) => {
              setHighlight({
                kind: 'component',
                deviceIds: new Set(deviceIds),
                linkIds: new Set(),
              });
              focusDevicesOnCanvas(deviceIds);
            }}
            onHighlightPath={(deviceIds, linkIds) => {
              setHighlight({
                kind: 'path',
                deviceIds: new Set(deviceIds),
                linkIds: new Set(linkIds),
              });
              focusDevicesOnCanvas(deviceIds);
            }}
            onClearHighlight={() => setHighlight(null)}
          />
        ) : (
          <InspectorPanel
            canEdit={canEdit}
            diagram={diagram}
            deviceTypes={deviceTypes}
            devices={devices}
            links={links}
            selectedDevice={selectedDevice}
            selectedLink={selectedLink}
            onUpdateDevice={handleUpdateDevice}
            onUpdateLink={handleUpdateLink}
            onDeleteDevice={(id) => handleDeleteDevices([id])}
            onDuplicateDevice={(id) => handleDuplicateDevices([id])}
            onDeleteLink={handleDeleteLink}
            onSelectDevice={(id) => {
              setSelectedDeviceIds([id]);
              setSelectedLinkId(null);
              focusDevicesOnCanvas([id]);
            }}
            onSelectLink={(id) => {
              setSelectedLinkId(id);
              setSelectedDeviceIds([]);
            }}
            onNotify={showToast}
          />
        )}
      </div>
    </div>
  );
}

export function TopologyEditor(props: TopologyEditorProps) {
  return (
    <ReactFlowProvider>
      <TopologyEditorInner {...props} />
    </ReactFlowProvider>
  );
}
