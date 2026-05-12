import React, { useState, useRef, useEffect } from "react";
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

export default function PhotoDetail() {
  const [, params] = useRoute("/photo/:id");
  const { photos, updateDefect, addDefect, removeDefect } = usePhotos();
  const [, setLocation] = useLocation();

  const photo = photos.find(p => p.id === params?.id);
  const [selectedDefectId, setSelectedDefectId] = useState<string | null>(null);

  const svgRef = useRef<SVGSVGElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (!photo && params?.id) {
      console.log("[PhotoDetail] Photo not found, redirecting to /");
      setLocation("/");
    }
  }, [photo, params, setLocation]);

  // Handle drag events on window level (stable ref, no stale closure)
  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!svgRef.current || !selectedDefectId) return;
      const rect = svgRef.current.getBoundingClientRect();
      const dx = (e.clientX - dragRef.current.x) / rect.width;
      const dy = (e.clientY - dragRef.current.y) / rect.height;

      updateDefect(photo!.id, selectedDefectId, (prev) => ({
        x: Math.max(0, Math.min(1, prev.x + dx)),
        y: Math.max(0, Math.min(1, prev.y + dy)),
      }));

      dragRef.current = { x: e.clientX, y: e.clientY };
    };

    const handleMouseUp = () => setIsDragging(false);

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging, selectedDefectId, photo, updateDefect]);

  if (!photo) return null;

  const defects = photo.defects ?? [];
  const selectedDefect = defects.find(d => d.id === selectedDefectId) ?? null;

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (isDragging) return;
    const target = e.target as SVGElement;
    if (target.tagName === "circle") return;

    const rect = svgRef.current!.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;

    const newDefect: DefectClient = {
      id: crypto.randomUUID(),
      type: "other",
      title: "Новый дефект",
      description: "",
      x,
      y,
      radius: 0.05,
      confidence: 1,
      editedByUser: true,
    };

    console.log("[PhotoDetail] Adding new defect at", { x, y });
    addDefect(photo.id, newDefect);
    setSelectedDefectId(newDefect.id);
  };

  const handleCircleMouseDown = (
    e: React.MouseEvent,
    defectId: string
  ) => {
    e.stopPropagation();
    setSelectedDefectId(defectId);
    setIsDragging(true);
    dragRef.current = { x: e.clientX, y: e.clientY };
    console.log("[PhotoDetail] Starting drag for defect:", defectId);
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-900">
      {/* Left sidebar — Defect list */}
      <div className="w-80 border-r border-slate-800 bg-slate-900 flex flex-col">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <Link href="/">
            <Button
              variant="ghost"
              size="sm"
              data-testid="button-back"
              className="font-mono text-xs text-slate-400 hover:text-amber-500"
            >
              <ChevronLeft className="w-4 h-4 mr-1" /> НАЗАД
            </Button>
          </Link>
          <div
            className="font-mono text-xs text-slate-500 truncate ml-4"
            title={photo.fileName}
          >
            {photo.fileName}
          </div>
        </div>

        <div className="p-4 border-b border-slate-800 bg-slate-800/30">
          <h2 className="font-mono text-sm font-bold text-amber-500 mb-2 uppercase">
            Дефекты ({defects.length})
          </h2>
          <p className="text-xs text-slate-400 font-mono">
            Нажмите на фото, чтобы добавить. Перетащите круги для перемещения.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {defects.length === 0 && (
            <p className="text-slate-600 font-mono text-xs text-center pt-4">
              Дефекты не найдены
            </p>
          )}
          {defects.map(d => (
            <div
              key={d.id}
              className={`p-3 border cursor-pointer transition-colors ${
                selectedDefectId === d.id
                  ? "border-amber-500 bg-slate-800"
                  : "border-slate-800 bg-slate-900/50 hover:border-slate-600"
              }`}
              onClick={() => setSelectedDefectId(d.id)}
              data-testid={`defect-item-${d.id}`}
            >
              <div className="flex justify-between items-start mb-1">
                <span className="font-mono font-bold text-sm text-slate-200">
                  {d.title || "Без названия"}
                </span>
                <span className="text-xs font-mono text-slate-500 px-1.5 py-0.5 bg-slate-950 rounded">
                  {((d.confidence ?? 0) * 100).toFixed(0)}%
                </span>
              </div>
              <div className="text-xs text-slate-400 mb-1">
                {defectTypeMap[d.type] ?? d.type}
              </div>
              {d.editedByUser && (
                <div className="text-[10px] text-amber-500/70 font-mono">
                  Изменено вручную
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Main image area */}
      <div className="flex-1 relative bg-black flex items-center justify-center overflow-hidden p-8">
        {photo.isMock && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-amber-500 text-slate-900 text-sm py-2 px-4 font-mono font-bold flex items-center z-50">
            <AlertCircle className="w-4 h-4 mr-2" /> ⚠️ Тестовые данные — AI API недоступен
          </div>
        )}

        <div
          className="relative inline-block shadow-2xl"
          style={{ maxHeight: "100%", maxWidth: "100%" }}
        >
          <img
            src={photo.objectUrl}
            alt={photo.fileName}
            className="block object-contain"
            style={{ maxHeight: "80vh", maxWidth: "100%" }}
          />
          <svg
            ref={svgRef}
            className="absolute top-0 left-0 w-full h-full cursor-crosshair"
            onClick={handleSvgClick}
            preserveAspectRatio="none"
            data-testid="svg-defect-overlay"
          >
            {defects.map(d => {
              const isSelected = selectedDefectId === d.id;
              return (
                <circle
                  key={d.id}
                  cx={`${(d.x ?? 0.5) * 100}%`}
                  cy={`${(d.y ?? 0.5) * 100}%`}
                  r={`${(d.radius ?? 0.05) * 100}%`}
                  stroke={isSelected ? "#f59e0b" : "#ef4444"}
                  strokeWidth={isSelected ? 4 : 2}
                  fill={
                    isSelected
                      ? "rgba(245, 158, 11, 0.2)"
                      : "rgba(239, 68, 68, 0.15)"
                  }
                  onMouseDown={e => handleCircleMouseDown(e, d.id)}
                  style={{
                    cursor: isDragging && isSelected ? "grabbing" : "grab",
                  }}
                />
              );
            })}
          </svg>
        </div>
      </div>

      {/* Right sidebar — Edit panel */}
      {selectedDefect && (
        <div className="w-80 border-l border-slate-800 bg-slate-900 flex flex-col p-4 overflow-y-auto">
          <h2 className="font-mono text-sm font-bold text-amber-500 mb-6 uppercase border-b border-slate-800 pb-2">
            Редактирование
          </h2>

          <div className="space-y-6">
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
                      key={key}
                      value={key}
                      className="font-mono text-sm text-slate-300 focus:bg-slate-800 focus:text-amber-500"
                    >
                      {val}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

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
                className="bg-slate-950 border-slate-700 font-mono text-sm text-slate-200 h-24"
                data-testid="textarea-defect-description"
              />
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <Label className="text-slate-400 font-mono text-xs uppercase">
                  Размер области
                </Label>
                <span className="text-amber-500 font-mono text-xs">
                  {((selectedDefect.radius ?? 0.05) * 100).toFixed(1)}%
                </span>
              </div>
              <Slider
                value={[selectedDefect.radius ?? 0.05]}
                min={0.01}
                max={0.3}
                step={0.01}
                onValueChange={([val]) =>
                  updateDefect(photo.id, selectedDefect.id, () => ({
                    radius: val,
                  }))
                }
                className="py-4"
                data-testid="slider-defect-radius"
              />
            </div>

            <div className="pt-8 border-t border-slate-800">
              <Button
                variant="destructive"
                className="w-full font-mono uppercase text-xs tracking-wider bg-red-950 text-red-500 hover:bg-red-900 hover:text-red-400 border border-red-900/50"
                data-testid="button-delete-defect"
                onClick={() => {
                  removeDefect(photo.id, selectedDefect.id);
                  setSelectedDefectId(null);
                }}
              >
                <Trash2 className="w-4 h-4 mr-2" /> Удалить метку
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
