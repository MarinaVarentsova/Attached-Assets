import React, { useState, useRef, useEffect, useCallback } from "react";
import { useRoute, Link, useLocation } from "wouter";
import { usePhotos, type DefectClient } from "@/components/PhotoContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { defectTypeMap } from "@/lib/utils2";
import { ChevronLeft, Trash2, AlertCircle } from "lucide-react";

const RED = "#ef4444";
const AMBER = "#f59e0b";

type DragKind =
  | { type: "circle"; id: string }
  | { type: "label"; id: string }
  | { type: "zero-circle" }
  | { type: "zero-label" }
  | null;

interface ZeroAnnotation {
  x: number;
  y: number;
  radius: number;
  labelX: number;
  labelY: number;
  labelText: string;
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

function arrowTip(
  cx: number, cy: number, r: number,
  lx: number, ly: number,
): { x: number; y: number } {
  const dx = lx - cx;
  const dy = ly - cy;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist <= r + 1) return { x: cx, y: cy };
  return { x: cx + (dx / dist) * r, y: cy + (dy / dist) * r };
}

function arrowheadPoints(
  tipX: number, tipY: number,
  tailX: number, tailY: number,
  len = 14, halfWidth = 5,
): string {
  const dx = tipX - tailX;
  const dy = tipY - tailY;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < 1) return `${tipX},${tipY}`;
  const ndx = dx / dist;
  const ndy = dy / dist;
  const bx = tipX - ndx * len;
  const by = tipY - ndy * len;
  const w1x = bx - ndy * halfWidth;
  const w1y = by + ndx * halfWidth;
  const w2x = bx + ndy * halfWidth;
  const w2y = by - ndx * halfWidth;
  return `${tipX},${tipY} ${w1x},${w1y} ${w2x},${w2y}`;
}

function estimateTextWidth(text: string, fontSize: number): number {
  return text.length * fontSize * 0.62;
}

export default function PhotoDetail() {
  const [, params] = useRoute("/photo/:id");
  const { photos, updateDefect, addDefect, removeDefect } = usePhotos();
  const [, setLocation] = useLocation();

  const photo = photos.find(p => p.id === params?.id);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const svgRef = useRef<SVGSVGElement>(null);
  const [svgSize, setSvgSize] = useState({ w: 800, h: 600 });

  const dragKindRef = useRef<DragKind>(null);
  const dragPosRef = useRef({ x: 0, y: 0 });
  const didDragRef = useRef(false);
  const [dragging, setDragging] = useState(false);

  const [zeroAnn, setZeroAnn] = useState<ZeroAnnotation>({
    x: 0.5, y: 0.5, radius: 0.1,
    labelX: 0.72, labelY: 0.28,
    labelText: "0 дефектов",
  });

  useEffect(() => {
    if (!photo && params?.id) setLocation("/");
  }, [photo, params, setLocation]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const obs = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      if (width > 0 && height > 0) setSvgSize({ w: width, h: height });
    });
    obs.observe(svg);
    setSvgSize({ w: svg.clientWidth || 800, h: svg.clientHeight || 600 });
    return () => obs.disconnect();
  }, []);

  const photoRef = useRef(photo);
  photoRef.current = photo;

  const handleMouseMove = useCallback((e: MouseEvent) => {
    const svg = svgRef.current;
    const kind = dragKindRef.current;
    if (!svg || !kind) return;
    const rect = svg.getBoundingClientRect();
    const dx = (e.clientX - dragPosRef.current.x) / rect.width;
    const dy = (e.clientY - dragPosRef.current.y) / rect.height;
    if (Math.abs(dx) > 0.001 || Math.abs(dy) > 0.001) didDragRef.current = true;
    dragPosRef.current = { x: e.clientX, y: e.clientY };

    const ph = photoRef.current;
    if (!ph) return;

    if (kind.type === "circle") {
      updateDefect(ph.id, kind.id, prev => ({
        x: clamp(prev.x + dx, 0.02, 0.98),
        y: clamp(prev.y + dy, 0.02, 0.98),
      }));
    } else if (kind.type === "label") {
      updateDefect(ph.id, kind.id, prev => ({
        labelX: clamp(prev.labelX + dx, 0.02, 0.96),
        labelY: clamp(prev.labelY + dy, 0.02, 0.96),
      }));
    } else if (kind.type === "zero-circle") {
      setZeroAnn(prev => ({
        ...prev,
        x: clamp(prev.x + dx, 0.02, 0.98),
        y: clamp(prev.y + dy, 0.02, 0.98),
      }));
    } else if (kind.type === "zero-label") {
      setZeroAnn(prev => ({
        ...prev,
        labelX: clamp(prev.labelX + dx, 0.02, 0.96),
        labelY: clamp(prev.labelY + dy, 0.02, 0.96),
      }));
    }
  }, [updateDefect]);

  const handleMouseUp = useCallback(() => {
    dragKindRef.current = null;
    setDragging(false);
  }, []);

  useEffect(() => {
    if (!dragging) return;
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [dragging, handleMouseMove, handleMouseUp]);

  if (!photo) return null;

  const defects = photo.defects ?? [];
  const selectedDefect = defects.find(d => d.id === selectedId) ?? null;
  const showZero = defects.length === 0 && photo.status === "done";

  const startDrag = (e: React.MouseEvent, kind: DragKind) => {
    e.stopPropagation();
    dragKindRef.current = kind;
    dragPosRef.current = { x: e.clientX, y: e.clientY };
    didDragRef.current = false;
    setDragging(true);
    if (kind && (kind.type === "circle" || kind.type === "label")) {
      setSelectedId(kind.id);
    }
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (didDragRef.current) { didDragRef.current = false; return; }
    const tag = (e.target as SVGElement).tagName;
    // Don't create new defect when clicking existing annotations
    if (["circle", "line", "text", "tspan", "rect", "polygon"].includes(tag)) {
      return;
    }

    const rect = svgRef.current!.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;

    const newDefect: DefectClient = {
      id: crypto.randomUUID(),
      type: "other",
      title: "Новый дефект",
      description: "",
      x, y,
      radius: 0.07,
      confidence: 1,
      editedByUser: true,
      labelX: clamp(x + 0.18, 0.05, 0.90),
      labelY: clamp(y - 0.18, 0.05, 0.90),
      labelText: "дефект",
    };

    addDefect(photo.id, newDefect);
    setSelectedId(newDefect.id);
  };

  const { w, h } = svgSize;

  function renderAnnotation(
    d: { id?: string; x: number; y: number; radius: number; labelX: number; labelY: number; labelText: string },
    isSelected: boolean,
    isZero: boolean,
    onCircleDown: (e: React.MouseEvent) => void,
    onLabelDown: (e: React.MouseEvent) => void,
  ) {
    const cx = d.x * w;
    const cy = d.y * h;
    const r = d.radius * Math.min(w, h);
    const lx = d.labelX * w;
    const ly = d.labelY * h;
    const tip = arrowTip(cx, cy, r, lx, ly);

    const color = isSelected ? AMBER : RED;
    const fs = 14;
    const tw = estimateTextWidth(d.labelText, fs);
    const pad = 6;
    const bw = tw + pad * 2;
    const bh = fs + pad * 2;
    // Arrow: arrowhead at LABEL side pointing toward circle, shaft runs to circle edge
    const ahLen = 14;
    const dx = tip.x - lx;
    const dy = tip.y - ly;
    const shaftDist = Math.sqrt(dx * dx + dy * dy);
    const ndx = shaftDist > 1 ? dx / shaftDist : 0;
    const ndy = shaftDist > 1 ? dy / shaftDist : 1;
    // Arrowhead tip sits just outside the label rect border
    // Arrowhead tip sits just outside the label rect border,
    // pointing toward the circle. Drawn LAST (after label rect) so it is visible.
    const labelBorder = bh / 2 + 4;
    const ahTipX = lx + ndx * labelBorder;
    const ahTipY = ly + ndy * labelBorder;
    // Shaft starts after the arrowhead body
    const shaftStartX = lx + ndx * (labelBorder + ahLen);
    const shaftStartY = ly + ndy * (labelBorder + ahLen);

    return (
      <g key={d.id ?? "zero"}>
        {/* Arrow shaft from just past arrowhead to circle edge */}
        <line
          x1={shaftStartX} y1={shaftStartY}
          x2={tip.x} y2={tip.y}
          stroke={color}
          strokeWidth={isSelected ? 2.5 : 1.5}
          style={{ cursor: "default", pointerEvents: "none" }}
        />

        {/* Unfilled red circle */}
        <circle
          cx={cx} cy={cy} r={r}
          stroke={color}
          strokeWidth={isSelected ? 3 : 2}
          fill="none"
          style={{ cursor: dragging ? "grabbing" : "grab" }}
          onMouseDown={onCircleDown}
        />

        {/* Label background + text — draggable independently */}
        <g
          style={{ cursor: dragging ? "grabbing" : "grab" }}
          onMouseDown={onLabelDown}
        >
          <rect
            x={lx - bw / 2} y={ly - bh / 2}
            width={bw} height={bh}
            rx={3}
            fill="rgba(0,0,0,0.72)"
            stroke={color}
            strokeWidth={isSelected ? 1.5 : 1}
          />
          <text
            x={lx} y={ly + fs * 0.35}
            textAnchor="middle"
            fill={color}
            fontSize={fs}
            fontFamily="monospace"
            fontWeight={isSelected ? "bold" : "normal"}
            style={{ userSelect: "none", pointerEvents: "none" }}
          >
            {d.labelText}
          </text>
        </g>

        {/* Arrowhead — drawn LAST so it renders on top of the label rect */}
        <polygon
          points={arrowheadPoints(ahTipX, ahTipY, ahTipX - ndx * 100, ahTipY - ndy * 100, ahLen, 7)}
          fill={color}
          style={{ pointerEvents: "none" }}
        />

        {/* Small drag handle dot on circle center */}
        {isSelected && (
          <circle
            cx={cx} cy={cy} r={4}
            fill={AMBER}
            stroke="#000"
            strokeWidth={1}
            style={{ cursor: "grab" }}
            onMouseDown={onCircleDown}
          />
        )}
      </g>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-900">
      {/* Left sidebar */}
      <div className="w-72 border-r border-slate-800 bg-slate-900 flex flex-col shrink-0">
        <div className="p-4 border-b border-slate-800 flex items-center gap-3">
          <Link href="/">
            <Button
              variant="ghost" size="sm"
              data-testid="button-back"
              className="font-mono text-xs text-slate-400 hover:text-amber-500 shrink-0"
            >
              <ChevronLeft className="w-4 h-4 mr-1" /> НАЗАД
            </Button>
          </Link>
          <div className="font-mono text-xs text-slate-500 truncate" title={photo.fileName}>
            {photo.fileName}
          </div>
        </div>

        <div className="p-4 border-b border-slate-800 bg-slate-800/30">
          <h2 className="font-mono text-sm font-bold text-amber-500 mb-1 uppercase">
            Дефекты ({defects.length})
          </h2>
          <p className="text-xs text-slate-500 font-mono leading-snug">
            Перетащите <span className="text-red-400">●</span> круг или <span className="text-red-400">▬</span> метку независимо. Нажмите на фото, чтобы добавить.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {defects.length === 0 && (
            <p className="text-slate-600 font-mono text-xs text-center pt-6">
              Дефектов не найдено
            </p>
          )}
          {defects.map(d => (
            <div
              key={d.id}
              className={`p-3 border cursor-pointer transition-colors ${
                selectedId === d.id
                  ? "border-amber-500 bg-slate-800"
                  : "border-slate-800 bg-slate-900/50 hover:border-slate-600"
              }`}
              onClick={() => setSelectedId(prev => prev === d.id ? null : d.id)}
              data-testid={`defect-item-${d.id}`}
            >
              <div className="flex justify-between items-start">
                <span className="font-mono font-bold text-sm text-slate-200 truncate">
                  {d.labelText || d.title || "Без названия"}
                </span>
                <span className="text-xs font-mono text-slate-500 ml-1 shrink-0">
                  {((d.confidence ?? 0) * 100).toFixed(0)}%
                </span>
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {defectTypeMap[d.type] ?? d.type}
              </div>
              {d.editedByUser && (
                <div className="text-[10px] text-amber-500/60 font-mono mt-1">
                  Изменено вручную
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Main image */}
      <div className="flex-1 relative bg-black flex items-center justify-center overflow-hidden p-6">
        {photo.isMock && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-amber-500 text-slate-900 text-xs py-1.5 px-3 font-mono font-bold flex items-center z-50 whitespace-nowrap">
            <AlertCircle className="w-3.5 h-3.5 mr-2" /> ⚠️ Тестовые данные — AI API недоступен
          </div>
        )}

        <div className="relative inline-block shadow-2xl" style={{ maxHeight: "100%", maxWidth: "100%" }}>
          <img
            src={photo.objectUrl}
            alt={photo.fileName}
            className="block object-contain"
            style={{ maxHeight: "82vh", maxWidth: "100%" }}
            onLoad={() => {
              if (svgRef.current) {
                const r = svgRef.current.getBoundingClientRect();
                if (r.width > 0 && r.height > 0)
                  setSvgSize({ w: r.width, h: r.height });
              }
            }}
          />
          <svg
            ref={svgRef}
            className="absolute top-0 left-0 w-full h-full"
            style={{ cursor: dragging ? "grabbing" : "crosshair", overflow: "visible" }}
            onClick={handleSvgClick}
            data-testid="svg-defect-overlay"
          >
            {defects.map(d =>
              renderAnnotation(
                d,
                selectedId === d.id,
                false,
                e => startDrag(e, { type: "circle", id: d.id }),
                e => startDrag(e, { type: "label", id: d.id }),
              ),
            )}

            {showZero && renderAnnotation(
              zeroAnn,
              false,
              true,
              e => startDrag(e, { type: "zero-circle" }),
              e => startDrag(e, { type: "zero-label" }),
            )}
          </svg>
        </div>
      </div>

      {/* Right sidebar — Edit panel */}
      {selectedDefect && (
        <div className="w-72 border-l border-slate-800 bg-slate-900 flex flex-col p-4 overflow-y-auto shrink-0">
          <h2 className="font-mono text-sm font-bold text-amber-500 mb-5 uppercase border-b border-slate-800 pb-2">
            Редактирование
          </h2>

          <div className="space-y-5">
            {/* Label text */}
            <div className="space-y-2">
              <Label className="text-slate-400 font-mono text-xs uppercase">
                Текст метки
              </Label>
              <Input
                value={selectedDefect.labelText ?? "дефект"}
                onChange={e =>
                  updateDefect(photo.id, selectedDefect.id, () => ({
                    labelText: e.target.value,
                  }))
                }
                className="bg-slate-950 border-slate-700 font-mono text-sm text-red-400"
                data-testid="input-label-text"
              />
            </div>

            {/* Defect type */}
            <div className="space-y-2">
              <Label className="text-slate-400 font-mono text-xs uppercase">
                Тип дефекта
              </Label>
              <Select
                value={selectedDefect.type}
                onValueChange={val =>
                  updateDefect(photo.id, selectedDefect.id, () => ({
                    type: val as DefectClient["type"],
                  }))
                }
              >
                <SelectTrigger
                  className="bg-slate-950 border-slate-700 font-mono text-sm"
                  data-testid="select-defect-type"
                >
                  <SelectValue placeholder="Выберите тип" />
                </SelectTrigger>
                <SelectContent className="bg-slate-900 border-slate-700">
                  {Object.entries(defectTypeMap).map(([key, val]) => (
                    <SelectItem
                      key={key} value={key}
                      className="font-mono text-sm text-slate-300 focus:bg-slate-800 focus:text-amber-500"
                    >
                      {val}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Title */}
            <div className="space-y-2">
              <Label className="text-slate-400 font-mono text-xs uppercase">
                Название
              </Label>
              <Input
                value={selectedDefect.title ?? ""}
                onChange={e =>
                  updateDefect(photo.id, selectedDefect.id, () => ({
                    title: e.target.value,
                  }))
                }
                className="bg-slate-950 border-slate-700 font-mono text-sm text-slate-200"
                data-testid="input-defect-title"
              />
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label className="text-slate-400 font-mono text-xs uppercase">
                Описание
              </Label>
              <Textarea
                value={selectedDefect.description ?? ""}
                onChange={e =>
                  updateDefect(photo.id, selectedDefect.id, () => ({
                    description: e.target.value,
                  }))
                }
                className="bg-slate-950 border-slate-700 font-mono text-sm text-slate-200 h-20"
                data-testid="textarea-defect-description"
              />
            </div>

            {/* Circle size */}
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <Label className="text-slate-400 font-mono text-xs uppercase">
                  Размер круга
                </Label>
                <span className="text-amber-500 font-mono text-xs">
                  {((selectedDefect.radius ?? 0.05) * 100).toFixed(1)}%
                </span>
              </div>
              <Slider
                value={[selectedDefect.radius ?? 0.07]}
                min={0.02}
                max={0.35}
                step={0.01}
                onValueChange={([val]) =>
                  updateDefect(photo.id, selectedDefect.id, () => ({
                    radius: val,
                  }))
                }
                data-testid="slider-defect-radius"
              />
            </div>

            {/* Delete */}
            <div className="pt-4 border-t border-slate-800">
              <Button
                variant="destructive"
                className="w-full font-mono uppercase text-xs tracking-wider bg-red-950 text-red-500 hover:bg-red-900 hover:text-red-400 border border-red-900/50"
                data-testid="button-delete-defect"
                onClick={() => {
                  removeDefect(photo.id, selectedDefect.id);
                  setSelectedId(null);
                }}
              >
                <Trash2 className="w-4 h-4 mr-2" /> Удалить метку
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Zero-defect edit panel */}
      {showZero && !selectedDefect && (
        <div className="w-72 border-l border-slate-800 bg-slate-900 flex flex-col p-4 shrink-0">
          <h2 className="font-mono text-sm font-bold text-red-500 mb-5 uppercase border-b border-slate-800 pb-2">
            Метка "0 дефектов"
          </h2>
          <div className="space-y-5">
            <div className="space-y-2">
              <Label className="text-slate-400 font-mono text-xs uppercase">
                Текст метки
              </Label>
              <Input
                value={zeroAnn.labelText}
                onChange={e =>
                  setZeroAnn(prev => ({ ...prev, labelText: e.target.value }))
                }
                className="bg-slate-950 border-slate-700 font-mono text-sm text-red-400"
              />
            </div>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <Label className="text-slate-400 font-mono text-xs uppercase">
                  Размер круга
                </Label>
                <span className="text-amber-500 font-mono text-xs">
                  {(zeroAnn.radius * 100).toFixed(1)}%
                </span>
              </div>
              <Slider
                value={[zeroAnn.radius]}
                min={0.04}
                max={0.3}
                step={0.01}
                onValueChange={([val]) =>
                  setZeroAnn(prev => ({ ...prev, radius: val }))
                }
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
