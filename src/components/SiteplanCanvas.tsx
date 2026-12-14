import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Grid3x3,
  Hand,
  ImageDown,
  Maximize2,
  MousePointer,
  Redo2,
  Ruler,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ColorMode,
  isRenovationUnit,
  normalizeRenovationStatus,
  PALETTE_ITEMS,
  PaletteItemTemplate,
  SiteElement,
  SiteplanProject,
} from '../types/siteplan';

interface SiteplanCanvasProps {
  project: SiteplanProject;
  elements: SiteElement[];
  selectedId: string | null;
  onSelectElement: (id: string | null) => void;
  onDropNewElement: (
    template: PaletteItemTemplate,
    xMeters: number,
    yMeters: number
  ) => void;
  onCommitElementGeometry: (
    id: string,
    updates: Partial<Pick<SiteElement, 'x' | 'y' | 'width' | 'height' | 'rotation' | 'landArea'>>
  ) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onDeleteSelected: () => void;
  onDuplicateSelected: () => void;
}

const PIXELS_PER_METER = 12;

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

function getElementStyle(el: SiteElement, colorMode: ColorMode) {
  if (el.category === 'jalan_koridor' || (el.category as string) === 'jalan') {
    return { fill: '#E2E8F0', stroke: '#64748B', text: '#1E293B' };
  }
  if (el.category === 'taman') {
    return { fill: '#DCFCE7', stroke: '#15803D', text: '#14532D' };
  }
  if (el.category === 'label') {
    return { fill: '#FFFFFF', stroke: '#94A3B8', text: '#0F172A' };
  }

  if (colorMode === 'condition') {
    if (el.buildingCondition === 'Rusak') {
      return { fill: '#FEF2F2', stroke: '#DC2626', text: '#7F1D1D' };
    }
    if (el.buildingCondition === 'Baik') {
      return { fill: '#ECFDF5', stroke: '#059669', text: '#065F46' };
    }
    return { fill: '#F1F5F9', stroke: '#64748B', text: '#1E293B' };
  }

  if (colorMode === 'renovation') {
    const status = normalizeRenovationStatus(String(el.status));
    switch (status) {
      case 'Belum Dimulai':
        return { fill: '#FFFBEB', stroke: '#D97706', text: '#78350F' };
      case 'Dalam Pengerjaan':
        return { fill: '#E0F2FE', stroke: '#0284C7', text: '#0C4A6E' };
      case 'Selesai':
        return { fill: '#ECFDF5', stroke: '#059669', text: '#065F46' };
      case 'Tidak Perlu':
      default:
        return { fill: '#F1F5F9', stroke: '#64748B', text: '#334155' };
    }
  }

  // colorMode === 'category'
  switch (el.category) {
    case 'gedung_kelas':
      return { fill: '#CCFBF1', stroke: '#0F766E', text: '#134E4A' };
    case 'kantor_guru':
      return { fill: '#E0E7FF', stroke: '#4338CA', text: '#1E1B4B' };
    case 'lab_perpustakaan':
      return { fill: '#FEF3C7', stroke: '#B45309', text: '#78350F' };
    case 'toilet_sanitasi':
      return { fill: '#E0F2FE', stroke: '#0369A1', text: '#0C4A6E' };
    case 'mushola_uks':
      return { fill: '#FAE8FF', stroke: '#A21CAF', text: '#701A75' };
    case 'pagar':
      return { fill: '#FFEDD5', stroke: '#C2410C', text: '#7C2D12' };
    case 'gerbang':
      return { fill: '#F3E8FF', stroke: '#7E22CE', text: '#581C87' };
    case 'lapangan':
      return { fill: '#D1FAE5', stroke: '#047857', text: '#064E3B' };
    default:
      return { fill: '#F1F5F9', stroke: '#64748B', text: '#1E293B' };
  }
}

export function SiteplanCanvas({
  project,
  elements,
  selectedId,
  onSelectElement,
  onDropNewElement,
  onCommitElementGeometry,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onDeleteSelected,
  onDuplicateSelected,
}: SiteplanCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [tool, setTool] = useState<'select' | 'pan'>('select');
  const [spacePressed, setSpacePressed] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 36, y: 36 });
  const [colorMode, setColorMode] = useState<ColorMode>('condition');
  const [showGrid, setShowGrid] = useState(true);
  const [showDimensions, setShowDimensions] = useState(true);
  const [snapStep, setSnapStep] = useState<number>(0.5);
  const [isDragOverCanvas, setIsDragOverCanvas] = useState(false);

  const [liveGeometry, setLiveGeometry] = useState<{
    id: string;
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
  } | null>(null);

  const [alignGuides, setAlignGuides] = useState<{ x: number | null; y: number | null }>({
    x: null,
    y: null,
  });

  const canvasPixelWidth = project.canvasWidthMeters * PIXELS_PER_METER;
  const canvasPixelHeight = project.canvasHeightMeters * PIXELS_PER_METER;

  const snapValue = useCallback(
    (val: number) => {
      if (snapStep <= 0) return Math.round(val * 10) / 10;
      return Math.round(val / snapStep) * snapStep;
    },
    [snapStep]
  );

  const fitToScreen = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 64;
    const scaleX = (rect.width - pad) / canvasPixelWidth;
    const scaleY = (rect.height - pad) / canvasPixelHeight;
    const nextZoom = Math.min(1.5, Math.max(0.35, Math.min(scaleX, scaleY)));
    const nextPanX = Math.max(24, (rect.width - canvasPixelWidth * nextZoom) / 2);
    const nextPanY = Math.max(24, (rect.height - canvasPixelHeight * nextZoom) / 2);
    setZoom(Math.round(nextZoom * 100) / 100);
    setPan({ x: nextPanX, y: nextPanY });
  }, [canvasPixelWidth, canvasPixelHeight]);

  useEffect(() => {
    fitToScreen();
  }, [fitToScreen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput =
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT';
      if (isInput) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setSpacePressed(true);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          onRedo();
        } else {
          onUndo();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        onRedo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        onDuplicateSelected();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedId) {
          e.preventDefault();
          onDeleteSelected();
        }
      } else if (e.key === 'Escape') {
        onSelectElement(null);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [selectedId, onUndo, onRedo, onDeleteSelected, onDuplicateSelected, onSelectElement]);

  const handleContainerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const shouldPan = tool === 'pan' || spacePressed || e.button === 1;
    if (!shouldPan) {
      if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.canvasBg === 'true') {
        onSelectElement(null);
      }
      return;
    }

    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const origPanX = pan.x;
    const origPanY = pan.y;

    const onMove = (ev: PointerEvent) => {
      setPan({
        x: origPanX + (ev.clientX - startX),
        y: origPanY + (ev.clientY - startY),
      });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.08 : 0.92;
      setZoom((prev) => Math.min(2.5, Math.max(0.3, Math.round(prev * factor * 100) / 100)));
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (e.dataTransfer.types.includes('application/kavling-template')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      setIsDragOverCanvas(true);
    }
  };

  const handleDragLeave = () => {
    setIsDragOverCanvas(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOverCanvas(false);
    const tplId = e.dataTransfer.getData('application/kavling-template');
    const template = PALETTE_ITEMS.find((t) => t.id === tplId);
    if (!template || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const canvasPxX = (e.clientX - rect.left - pan.x) / zoom;
    const canvasPxY = (e.clientY - rect.top - pan.y) / zoom;

    const rawX = canvasPxX / PIXELS_PER_METER - template.defaultWidth / 2;
    const rawY = canvasPxY / PIXELS_PER_METER - template.defaultHeight / 2;

    const x = Math.max(0, Math.min(project.canvasWidthMeters - template.defaultWidth, snapValue(rawX)));
    const y = Math.max(0, Math.min(project.canvasHeightMeters - template.defaultHeight, snapValue(rawY)));

    onDropNewElement(template, x, y);
  };

  const handleElementPointerDown = (
    e: React.PointerEvent<SVGGElement>,
    el: SiteElement
  ) => {
    if (tool === 'pan' || spacePressed || e.button === 1) return;
    e.stopPropagation();
    onSelectElement(el.id);

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const origX = el.x;
    const origY = el.y;

    let latestX = origX;
    let latestY = origY;
    let moved = false;

    const otherElements = elements.filter((other) => other.id !== el.id);

    const onMove = (ev: PointerEvent) => {
      const dxMeters = (ev.clientX - startClientX) / (PIXELS_PER_METER * zoom);
      const dyMeters = (ev.clientY - startClientY) / (PIXELS_PER_METER * zoom);
      if (Math.abs(dxMeters) > 0.05 || Math.abs(dyMeters) > 0.05) {
        moved = true;
      }

      let nextX = snapValue(origX + dxMeters);
      let nextY = snapValue(origY + dyMeters);

      let guideX: number | null = null;
      let guideY: number | null = null;
      const threshold = 0.6;

      for (const other of otherElements) {
        if (Math.abs(nextX - other.x) < threshold) {
          nextX = other.x;
          guideX = other.x;
        } else if (Math.abs(nextX - (other.x + other.width)) < threshold) {
          nextX = other.x + other.width;
          guideX = other.x + other.width;
        } else if (Math.abs(nextX + el.width - other.x) < threshold) {
          nextX = other.x - el.width;
          guideX = other.x;
        }

        if (Math.abs(nextY - other.y) < threshold) {
          nextY = other.y;
          guideY = other.y;
        } else if (Math.abs(nextY - (other.y + other.height)) < threshold) {
          nextY = other.y + other.height;
          guideY = other.y + other.height;
        } else if (Math.abs(nextY + el.height - other.y) < threshold) {
          nextY = other.y - el.height;
          guideY = other.y;
        }
      }

      latestX = Math.max(-20, Math.min(project.canvasWidthMeters + 20, nextX));
      latestY = Math.max(-20, Math.min(project.canvasHeightMeters + 20, nextY));

      setAlignGuides({ x: guideX, y: guideY });
      setLiveGeometry({
        id: el.id,
        x: latestX,
        y: latestY,
        width: el.width,
        height: el.height,
        rotation: el.rotation,
      });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setLiveGeometry(null);
      setAlignGuides({ x: null, y: null });

      if (moved && (latestX !== origX || latestY !== origY)) {
        onCommitElementGeometry(el.id, { x: latestX, y: latestY });
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleResizePointerDown = (
    e: React.PointerEvent<SVGRectElement>,
    el: SiteElement,
    handle: ResizeHandle
  ) => {
    e.stopPropagation();
    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const orig = { x: el.x, y: el.y, width: el.width, height: el.height };
    const rad = (el.rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const minDim = el.category === 'pagar' ? 1 : 2;

    let latest = { ...orig };
    let changed = false;

    const onMove = (ev: PointerEvent) => {
      const dxWorld = (ev.clientX - startClientX) / (PIXELS_PER_METER * zoom);
      const dyWorld = (ev.clientY - startClientY) / (PIXELS_PER_METER * zoom);

      const localDx = dxWorld * cos + dyWorld * sin;
      const localDy = -dxWorld * sin + dyWorld * cos;

      let nextW = orig.width;
      let nextH = orig.height;
      let nextX = orig.x;
      let nextY = orig.y;

      if (handle.includes('e')) {
        nextW = Math.max(minDim, snapValue(orig.width + localDx));
      }
      if (handle.includes('w')) {
        const w = Math.max(minDim, snapValue(orig.width - localDx));
        const deltaW = orig.width - w;
        nextW = w;
        nextX = orig.x + deltaW * cos;
        nextY = orig.y + deltaW * sin;
      }
      if (handle.includes('s')) {
        nextH = Math.max(minDim, snapValue(orig.height + localDy));
      }
      if (handle.includes('n')) {
        const h = Math.max(minDim, snapValue(orig.height - localDy));
        const deltaH = orig.height - h;
        nextH = h;
        nextX = nextX - deltaH * sin;
        nextY = nextY + deltaH * cos;
      }

      changed = true;
      latest = {
        x: Math.round(nextX * 10) / 10,
        y: Math.round(nextY * 10) / 10,
        width: Math.round(nextW * 10) / 10,
        height: Math.round(nextH * 10) / 10,
      };

      setLiveGeometry({
        id: el.id,
        ...latest,
        rotation: el.rotation,
      });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setLiveGeometry(null);

      if (changed) {
        const area = Math.round(latest.width * latest.height * 10) / 10;
        onCommitElementGeometry(el.id, {
          ...latest,
          landArea: area,
        });
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleExportSvg = () => {
    if (!svgRef.current) return;
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    clone.querySelectorAll('[data-selection-ui="true"]').forEach((n) => n.remove());
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const serialized = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/\s+/g, '-')}-siteplan.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPng = () => {
    if (!svgRef.current) return;
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    clone.querySelectorAll('[data-selection-ui="true"]').forEach((n) => n.remove());
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const serialized = new XMLSerializer().serializeToString(clone);
    const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const c = document.createElement('canvas');
      c.width = canvasPixelWidth * scale;
      c.height = canvasPixelHeight * scale;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const pngUrl = c.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `${project.name.toLowerCase().replace(/\s+/g, '-')}-siteplan.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const sortedElements = useMemo(() => {
    return [...elements].sort((a, b) => a.zIndex - b.zIndex);
  }, [elements]);

  const majorGridMeters = Math.max(5, project.scaleMetersPerGrid * 5);

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-slate-100 overflow-hidden">
      {/* Workspace Canvas Toolbar */}
      <div className="h-12 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-4 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-3 min-w-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-900 truncate max-w-[200px]">
                {project.name}
              </span>
              {project.location && (
                <>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="text-slate-500 truncate max-w-[160px]">
                    {project.location}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="h-5 w-px bg-slate-200 shrink-0" />

          {/* Tool Selector */}
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md shrink-0">
            <button
              type="button"
              onClick={() => setTool('select')}
              title="Alat Pilih & Geser (V)"
              className={`px-2 py-1 rounded text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                tool === 'select'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MousePointer className="w-3.5 h-3.5" />
              Pilih
            </button>
            <button
              type="button"
              onClick={() => setTool('pan')}
              title="Geser Kanvas (Spasi + Seret)"
              className={`px-2 py-1 rounded text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                tool === 'pan'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Hand className="w-3.5 h-3.5" />
              Geser
            </button>
          </div>

          {/* Undo / Redo */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title="Urungkan (Ctrl+Z)"
              className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-35 transition-colors"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              title="Ulangi (Ctrl+Y)"
              className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-35 transition-colors"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>

          <div className="h-5 w-px bg-slate-200 shrink-0" />

          {/* Color Mode */}
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md shrink-0">
            {(['condition', 'renovation', 'category'] as ColorMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setColorMode(mode)}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                  colorMode === mode
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {mode === 'condition'
                  ? 'Kondisi'
                  : mode === 'renovation'
                    ? 'Renovasi'
                    : 'Kategori'}
              </button>
            ))}
          </div>
        </div>

        {/* Right Toolbar Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowGrid((v) => !v)}
            className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
              showGrid
                ? 'bg-teal-50 text-teal-800 border-teal-200'
                : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
            }`}
          >
            <Grid3x3 className="w-3.5 h-3.5" />
            Grid
          </button>

          <button
            type="button"
            onClick={() => setShowDimensions((v) => !v)}
            className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
              showDimensions
                ? 'bg-teal-50 text-teal-800 border-teal-200'
                : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
            }`}
          >
            <Ruler className="w-3.5 h-3.5" />
            Ukuran
          </button>

          <select
            aria-label="Snap grid"
            value={snapStep}
            onChange={(e) => setSnapStep(Number(e.target.value))}
            className="h-7 px-2 text-xs font-mono bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:border-teal-600"
          >
            <option value={0.5}>Snap 0.5m</option>
            <option value={1}>Snap 1m</option>
            <option value={0}>Bebas</option>
          </select>

          <div className="h-5 w-px bg-slate-200 shrink-0" />

          <div className="flex items-center gap-1 bg-slate-100 rounded-md p-0.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.3, Math.round((z - 0.15) * 100) / 100))}
              title="Perkecil"
              className="p-1 text-slate-600 hover:text-slate-900 rounded hover:bg-white"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 text-xs font-mono tabular-nums text-slate-700 min-w-[46px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.5, Math.round((z + 0.15) * 100) / 100))}
              title="Perbesar"
              className="p-1 text-slate-600 hover:text-slate-900 rounded hover:bg-white"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={fitToScreen}
              title="Sesuaikan Layar"
              className="p-1 text-slate-600 hover:text-slate-900 rounded hover:bg-white"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-5 w-px bg-slate-200 shrink-0" />

          <button
            type="button"
            onClick={handleExportSvg}
            title="Ekspor Siteplan SVG"
            className="px-2.5 py-1 rounded-md text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            SVG
          </button>
          <button
            type="button"
            onClick={handleExportPng}
            title="Ekspor Gambar PNG"
            className="px-2.5 py-1 rounded-md text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ImageDown className="w-3.5 h-3.5" />
            PNG
          </button>
        </div>
      </div>

      {/* Main Interactive Viewport */}
      <div
        ref={containerRef}
        onPointerDown={handleContainerPointerDown}
        onWheel={handleWheel}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative flex-1 overflow-hidden select-none ${
          tool === 'pan' || spacePressed
            ? 'cursor-grab active:cursor-grabbing'
            : 'cursor-default'
        } ${isDragOverCanvas ? 'ring-2 ring-inset ring-teal-500/60 bg-teal-50/30' : ''}`}
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: '0 0',
            width: canvasPixelWidth,
            height: canvasPixelHeight,
          }}
          className="absolute top-0 left-0 bg-white shadow-sm border border-slate-300"
        >
          <svg
            ref={svgRef}
            width={canvasPixelWidth}
            height={canvasPixelHeight}
            viewBox={`0 0 ${canvasPixelWidth} ${canvasPixelHeight}`}
            className="block"
            data-canvas-bg="true"
          >
            <defs>
              <pattern
                id="minor-grid"
                width={project.scaleMetersPerGrid * PIXELS_PER_METER}
                height={project.scaleMetersPerGrid * PIXELS_PER_METER}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d={`M ${project.scaleMetersPerGrid * PIXELS_PER_METER} 0 L 0 0 0 ${
                    project.scaleMetersPerGrid * PIXELS_PER_METER
                  }`}
                  fill="none"
                  stroke="#F1F5F9"
                  strokeWidth="1"
                />
              </pattern>
              <pattern
                id="major-grid"
                width={majorGridMeters * PIXELS_PER_METER}
                height={majorGridMeters * PIXELS_PER_METER}
                patternUnits="userSpaceOnUse"
              >
                <rect
                  width={majorGridMeters * PIXELS_PER_METER}
                  height={majorGridMeters * PIXELS_PER_METER}
                  fill="url(#minor-grid)"
                />
                <path
                  d={`M ${majorGridMeters * PIXELS_PER_METER} 0 L 0 0 0 ${
                    majorGridMeters * PIXELS_PER_METER
                  }`}
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
              </pattern>
            </defs>

            <rect
              width={canvasPixelWidth}
              height={canvasPixelHeight}
              fill="#FFFFFF"
              data-canvas-bg="true"
            />
            {showGrid && (
              <rect
                width={canvasPixelWidth}
                height={canvasPixelHeight}
                fill="url(#major-grid)"
                data-canvas-bg="true"
              />
            )}

            {/* Outer Site Boundary Frame */}
            <rect
              x={1}
              y={1}
              width={canvasPixelWidth - 2}
              height={canvasPixelHeight - 2}
              fill="none"
              stroke="#CBD5E1"
              strokeWidth="1.5"
              strokeDasharray="6 4"
              data-canvas-bg="true"
            />

            {/* Compass / Arah Mata Angin */}
            <g transform={`translate(${canvasPixelWidth - 46}, 42)`} pointerEvents="none">
              <circle cx="0" cy="0" r="18" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
              <polygon points="0,-13 4,2 0,-1 -4,2" fill="#0F766E" />
              <polygon points="0,13 4,2 0,-1 -4,2" fill="#CBD5E1" />
              <text
                x="0"
                y="-21"
                textAnchor="middle"
                fontSize="9"
                fontWeight="700"
                fill="#0F172A"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                U
              </text>
            </g>

            {/* Siteplan Elements */}
            {sortedElements.map((rawEl) => {
              const el =
                liveGeometry && liveGeometry.id === rawEl.id
                  ? { ...rawEl, ...liveGeometry }
                  : rawEl;

              const px = el.x * PIXELS_PER_METER;
              const py = el.y * PIXELS_PER_METER;
              const pw = el.width * PIXELS_PER_METER;
              const ph = el.height * PIXELS_PER_METER;
              const isSelected = selectedId === el.id;
              const style = getElementStyle(el, colorMode);
              const isUnit = isRenovationUnit(el.category);
              const isCorridor =
                el.category === 'jalan_koridor' || (el.category as string) === 'jalan';
              const isFence = el.category === 'pagar';
              const isHorizontalFence = isFence && pw >= ph;
              const fenceLengthMeters = Math.round(Math.max(el.width, el.height) * 10) / 10;
              const fencePostStepPx = 36; // pillar every 3m
              const fencePostCount = isFence
                ? Math.max(2, Math.floor(Math.max(pw, ph) / fencePostStepPx) + 1)
                : 0;

              const renStatus = normalizeRenovationStatus(String(el.status));

              return (
                <g
                  key={el.id}
                  transform={`translate(${px}, ${py}) rotate(${el.rotation})`}
                  onPointerDown={(e) => handleElementPointerDown(e, rawEl)}
                  className={tool === 'select' && !spacePressed ? 'cursor-move' : ''}
                >
                  {/* Base Shape */}
                  <rect
                    x={0}
                    y={0}
                    width={pw}
                    height={ph}
                    rx={el.category === 'label' ? 4 : isFence ? 1 : 2}
                    fill={style.fill}
                    stroke={isSelected ? '#0F766E' : style.stroke}
                    strokeWidth={isSelected ? 2 : isFence ? 1.5 : 1.25}
                    strokeDasharray={el.category === 'label' ? '4 3' : undefined}
                  />

                  {/* Architectural Fence (Pagar) Rail & Pillars */}
                  {isFence && (
                    <g pointerEvents="none">
                      {isHorizontalFence ? (
                        <>
                          <line
                            x1={0}
                            y1={ph * 0.35}
                            x2={pw}
                            y2={ph * 0.35}
                            stroke={style.stroke}
                            strokeWidth="1.2"
                            opacity={0.75}
                          />
                          <line
                            x1={0}
                            y1={ph * 0.65}
                            x2={pw}
                            y2={ph * 0.65}
                            stroke={style.stroke}
                            strokeWidth="1.2"
                            opacity={0.75}
                          />
                          {Array.from({ length: fencePostCount }).map((_, idx) => {
                            const postX =
                              idx === fencePostCount - 1
                                ? Math.max(0, pw - 5)
                                : Math.min(pw - 5, idx * fencePostStepPx);
                            return (
                              <rect
                                key={idx}
                                x={postX}
                                y={0}
                                width={5}
                                height={ph}
                                fill={style.stroke}
                                opacity={0.9}
                              />
                            );
                          })}
                        </>
                      ) : (
                        <>
                          <line
                            x1={pw * 0.35}
                            y1={0}
                            x2={pw * 0.35}
                            y2={ph}
                            stroke={style.stroke}
                            strokeWidth="1.2"
                            opacity={0.75}
                          />
                          <line
                            x1={pw * 0.65}
                            y1={0}
                            x2={pw * 0.65}
                            y2={ph}
                            stroke={style.stroke}
                            strokeWidth="1.2"
                            opacity={0.75}
                          />
                          {Array.from({ length: fencePostCount }).map((_, idx) => {
                            const postY =
                              idx === fencePostCount - 1
                                ? Math.max(0, ph - 5)
                                : Math.min(ph - 5, idx * fencePostStepPx);
                            return (
                              <rect
                                key={idx}
                                x={0}
                                y={postY}
                                width={pw}
                                height={5}
                                fill={style.stroke}
                                opacity={0.9}
                              />
                            );
                          })}
                        </>
                      )}
                    </g>
                  )}

                  {/* Gerbang (Main Gate) Pillars & Gate Leaves */}
                  {el.category === 'gerbang' && (
                    <g pointerEvents="none">
                      <rect x={0} y={0} width={8} height={ph} fill={style.stroke} />
                      <rect x={Math.max(0, pw - 8)} y={0} width={8} height={ph} fill={style.stroke} />
                      <line
                        x1={8}
                        y1={ph / 2}
                        x2={Math.max(8, pw - 8)}
                        y2={ph / 2}
                        stroke={style.stroke}
                        strokeWidth="2"
                        strokeDasharray="5 3"
                      />
                    </g>
                  )}

                  {/* Corridor / Walkway Markings */}
                  {isCorridor && (
                    <>
                      {pw >= ph ? (
                        <line
                          x1={10}
                          y1={ph / 2}
                          x2={Math.max(10, pw - 10)}
                          y2={ph / 2}
                          stroke="#94A3B8"
                          strokeWidth="1.25"
                          strokeDasharray="8 6"
                          pointerEvents="none"
                        />
                      ) : (
                        <line
                          x1={pw / 2}
                          y1={10}
                          x2={pw / 2}
                          y2={Math.max(10, ph - 10)}
                          stroke="#94A3B8"
                          strokeWidth="1.25"
                          strokeDasharray="8 6"
                          pointerEvents="none"
                        />
                      )}
                    </>
                  )}

                  {/* Lapangan (School Court Markings) */}
                  {el.category === 'lapangan' && pw >= 80 && ph >= 60 && (
                    <g pointerEvents="none" opacity={0.45}>
                      <rect
                        x={12}
                        y={12}
                        width={pw - 24}
                        height={ph - 24}
                        fill="none"
                        stroke={style.stroke}
                        strokeWidth="1.2"
                      />
                      <line
                        x1={pw / 2}
                        y1={12}
                        x2={pw / 2}
                        y2={ph - 12}
                        stroke={style.stroke}
                        strokeWidth="1.2"
                      />
                      <circle
                        cx={pw / 2}
                        cy={ph / 2}
                        r={Math.min(pw, ph) * 0.16}
                        fill="none"
                        stroke={style.stroke}
                        strokeWidth="1.2"
                      />
                    </g>
                  )}

                  {/* Gedung Kelas Interior Classroom Bays */}
                  {el.category === 'gedung_kelas' && Math.max(pw, ph) >= 180 && (
                    <g pointerEvents="none" opacity={0.28}>
                      {pw >= ph ? (
                        <>
                          <line x1={pw / 3} y1={0} x2={pw / 3} y2={ph} stroke={style.stroke} strokeWidth="1" strokeDasharray="3 3" />
                          <line x1={(pw * 2) / 3} y1={0} x2={(pw * 2) / 3} y2={ph} stroke={style.stroke} strokeWidth="1" strokeDasharray="3 3" />
                        </>
                      ) : (
                        <>
                          <line x1={0} y1={ph / 3} x2={pw} y2={ph / 3} stroke={style.stroke} strokeWidth="1" strokeDasharray="3 3" />
                          <line x1={0} y1={(ph * 2) / 3} x2={pw} y2={(ph * 2) / 3} stroke={style.stroke} strokeWidth="1" strokeDasharray="3 3" />
                        </>
                      )}
                    </g>
                  )}

                  {/* Taman Foliage Motifs */}
                  {el.category === 'taman' && pw >= 60 && ph >= 60 && (
                    <g pointerEvents="none" opacity={0.4}>
                      <circle cx={26} cy={26} r={12} fill="#15803D" />
                      <circle cx={pw - 26} cy={28} r={10} fill="#16A34A" />
                      <circle cx={30} cy={ph - 26} r={10} fill="#16A34A" />
                      <circle cx={pw - 28} cy={ph - 26} r={13} fill="#15803D" />
                    </g>
                  )}

                  {/* Element Text Content */}
                  {isFence ? (
                    <g
                      pointerEvents="none"
                      transform={
                        !isHorizontalFence
                          ? `rotate(-90, ${pw / 2}, ${ph / 2})`
                          : undefined
                      }
                    >
                      <rect
                        x={pw / 2 - 44}
                        y={ph / 2 - 8}
                        width={88}
                        height={16}
                        rx={3}
                        fill="#FFFFFF"
                        fillOpacity={0.92}
                        stroke={style.stroke}
                        strokeWidth={0.8}
                      />
                      <text
                        x={pw / 2}
                        y={ph / 2 + 3}
                        textAnchor="middle"
                        fontSize="8.5"
                        fontWeight="700"
                        fill={style.text}
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {el.code} · {fenceLengthMeters}m
                      </text>
                    </g>
                  ) : isCorridor ? (
                    <text
                      x={pw / 2}
                      y={ph / 2 + 3.5}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="600"
                      fill={style.text}
                      fontFamily="Public Sans, sans-serif"
                      pointerEvents="none"
                      transform={
                        ph > pw * 1.4
                          ? `rotate(-90, ${pw / 2}, ${ph / 2})`
                          : undefined
                      }
                    >
                      {el.label || el.code}
                    </text>
                  ) : isUnit ? (
                    <g pointerEvents="none">
                      <text
                        x={pw / 2}
                        y={ph / 2 - (ph > 75 ? 12 : ph > 42 ? 4 : -3)}
                        textAnchor="middle"
                        fontSize={pw < 65 ? '10' : '11.5'}
                        fontWeight="700"
                        fill={style.text}
                        fontFamily="Plus Jakarta Sans, sans-serif"
                      >
                        {el.label || el.code}
                      </text>
                      {ph > 42 && (
                        <text
                          x={pw / 2}
                          y={ph / 2 + (ph > 75 ? 4 : 11)}
                          textAnchor="middle"
                          fontSize="9"
                          fill={style.text}
                          opacity={0.85}
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {el.code} · {el.landArea} m²
                        </text>
                      )}
                      {ph > 75 && (
                        <text
                          x={pw / 2}
                          y={ph / 2 + 20}
                          textAnchor="middle"
                          fontSize="8.5"
                          fontWeight="600"
                          fill={style.text}
                          opacity={0.9}
                          fontFamily="Public Sans, sans-serif"
                        >
                          {el.buildingCondition} · {renStatus}
                        </text>
                      )}
                      {showDimensions && pw >= 60 && ph >= 50 && (
                        <>
                          <text
                            x={pw / 2}
                            y={11}
                            textAnchor="middle"
                            fontSize="8"
                            fill={style.text}
                            opacity={0.6}
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {el.width}m
                          </text>
                          <text
                            x={8}
                            y={ph / 2}
                            textAnchor="middle"
                            fontSize="8"
                            fill={style.text}
                            opacity={0.6}
                            fontFamily="JetBrains Mono, monospace"
                            transform={`rotate(-90, 8, ${ph / 2})`}
                          >
                            {el.height}m
                          </text>
                        </>
                      )}
                    </g>
                  ) : (
                    <g pointerEvents="none">
                      <text
                        x={pw / 2}
                        y={ph / 2 - (ph > 45 ? 4 : -3.5)}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="600"
                        fill={style.text}
                        fontFamily="Plus Jakarta Sans, sans-serif"
                      >
                        {el.label || el.code}
                      </text>
                      {ph > 45 && el.category !== 'label' && (
                        <text
                          x={pw / 2}
                          y={ph / 2 + 12}
                          textAnchor="middle"
                          fontSize="9"
                          fill={style.text}
                          opacity={0.75}
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {el.width} × {el.height} m
                        </text>
                      )}
                    </g>
                  )}

                  {/* Selection Overlay + Resize Handles */}
                  {isSelected && (
                    <g data-selection-ui="true">
                      <rect
                        x={-2}
                        y={-2}
                        width={pw + 4}
                        height={ph + 4}
                        fill="none"
                        stroke="#0F766E"
                        strokeWidth="1.5"
                        strokeDasharray="4 2"
                        pointerEvents="none"
                      />
                      <text
                        x={pw / 2}
                        y={-7}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="600"
                        fill="#0F766E"
                        fontFamily="JetBrains Mono, monospace"
                        pointerEvents="none"
                      >
                        {isFence
                          ? `Pagar ${fenceLengthMeters} m (tebal ${Math.min(el.width, el.height)} m)`
                          : `${el.width} × ${el.height} m (${el.landArea} m²)`}
                      </text>

                      {(
                        [
                          { id: 'nw', x: -4, y: -4, cursor: 'nwse-resize' },
                          { id: 'n', x: pw / 2 - 4, y: -4, cursor: 'ns-resize' },
                          { id: 'ne', x: pw - 4, y: -4, cursor: 'nesw-resize' },
                          { id: 'e', x: pw - 4, y: ph / 2 - 4, cursor: 'ew-resize' },
                          { id: 'se', x: pw - 4, y: ph - 4, cursor: 'nwse-resize' },
                          { id: 's', x: pw / 2 - 4, y: ph - 4, cursor: 'ns-resize' },
                          { id: 'sw', x: -4, y: ph - 4, cursor: 'nesw-resize' },
                          { id: 'w', x: -4, y: ph / 2 - 4, cursor: 'ew-resize' },
                        ] as { id: ResizeHandle; x: number; y: number; cursor: string }[]
                      ).map((h) => (
                        <rect
                          key={h.id}
                          x={h.x}
                          y={h.y}
                          width={8}
                          height={8}
                          rx={1.5}
                          fill="#FFFFFF"
                          stroke="#0F766E"
                          strokeWidth="1.5"
                          style={{ cursor: h.cursor }}
                          onPointerDown={(ev) => handleResizePointerDown(ev, rawEl, h.id)}
                        />
                      ))}
                    </g>
                  )}
                </g>
              );
            })}

            {/* Magnetic Alignment Guides */}
            {alignGuides.x !== null && (
              <line
                x1={alignGuides.x * PIXELS_PER_METER}
                y1={0}
                x2={alignGuides.x * PIXELS_PER_METER}
                y2={canvasPixelHeight}
                stroke="#0F766E"
                strokeWidth="1"
                strokeDasharray="4 4"
                pointerEvents="none"
              />
            )}
            {alignGuides.y !== null && (
              <line
                x1={0}
                y1={alignGuides.y * PIXELS_PER_METER}
                x2={canvasPixelWidth}
                y2={alignGuides.y * PIXELS_PER_METER}
                stroke="#0F766E"
                strokeWidth="1"
                strokeDasharray="4 4"
                pointerEvents="none"
              />
            )}
          </svg>
        </div>

        {/* Bottom-Left Canvas Legend & Scale Info */}
        <div className="absolute bottom-4 left-4 bg-white/95 backdrop-blur-xs border border-slate-200 rounded-lg px-3.5 py-2 flex items-center gap-4 text-xs text-slate-600 pointer-events-none">
          {colorMode === 'condition' ? (
            <>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-100 border border-emerald-600 inline-block" />
                <span>Kondisi Baik</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-100 border border-rose-600 inline-block" />
                <span>Kondisi Rusak</span>
              </div>
            </>
          ) : colorMode === 'renovation' ? (
            <>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-amber-100 border border-amber-600 inline-block" />
                <span>Belum Dimulai</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-sky-100 border border-sky-600 inline-block" />
                <span>Dalam Pengerjaan</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-100 border border-emerald-600 inline-block" />
                <span>Selesai</span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-teal-100 border border-teal-700 inline-block" />
                <span>Gedung</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-orange-100 border border-orange-700 inline-block" />
                <span>Pagar</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-100 border border-emerald-700 inline-block" />
                <span>Lapangan & Taman</span>
              </div>
            </>
          )}
          <span className="text-slate-300" aria-hidden="true">|</span>
          <span className="font-mono tabular-nums text-[11px] text-slate-500">
            Lahan {project.canvasWidthMeters}×{project.canvasHeightMeters} m · Grid {project.scaleMetersPerGrid} m
          </span>
        </div>
      </div>
    </div>
  );
}
