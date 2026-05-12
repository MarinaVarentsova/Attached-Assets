import React, { useState, useRef, useEffect } from "react";
import { useRoute, Link, useLocation } from "wouter";
import { usePhotos } from "@/components/PhotoContext";
import { DefectClient } from "@/components/PhotoContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { defectTypeMap } from "@/lib/utils2";
import { ChevronLeft, Save, Trash2, Plus, AlertCircle } from "lucide-react";

export default function PhotoDetail() {
  const [, params] = useRoute("/photo/:id");
  const { photos, updateDefect, addDefect, removeDefect } = usePhotos();
  const [, setLocation] = useLocation();
  
  const photo = photos.find(p => p.id === params?.id);
  const [selectedDefectId, setSelectedDefectId] = useState<string | null>(null);
  
  const svgRef = useRef<SVGSVGElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!photo && params?.id) {
      setLocation("/");
    }
  }, [photo, params, setLocation]);

  if (!photo) return null;

  const handleSvgClick = (e: React.MouseEvent) => {
    if (isDragging) return;
    if ((e.target as any).tagName === "circle") return;

    if (svgRef.current) {
      const rect = svgRef.current.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;

      const newDefect: DefectClient = {
        id: crypto.randomUUID(),
        type: "other" as any,
        title: "Новый дефект",
        description: "",
        x,
        y,
        radius: 0.05,
        confidence: 1,
        editedByUser: true,
      };

      addDefect(photo.id, newDefect);
      setSelectedDefectId(newDefect.id);
    }
  };

  const handleCircleMouseDown = (e: React.MouseEvent, defectId: string) => {
    e.stopPropagation();
    setSelectedDefectId(defectId);
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (isDragging && selectedDefectId && svgRef.current) {
      const rect = svgRef.current.getBoundingClientRect();
      const dx = (e.clientX - dragStart.x) / rect.width;
      const dy = (e.clientY - dragStart.y) / rect.height;

      const defect = photo.defects.find(d => d.id === selectedDefectId);
      if (defect) {
        updateDefect(photo.id, selectedDefectId, {
          x: Math.max(0, Math.min(1, defect.x + dx)),
          y: Math.max(0, Math.min(1, defect.y + dy)),
        });
      }
      setDragStart({ x: e.clientX, y: e.clientY });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  useEffect(() => {
    if (isDragging) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    } else {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    }
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging, dragStart, selectedDefectId]);

  const selectedDefect = photo.defects.find(d => d.id === selectedDefectId);

  return (
    <div className="flex h-screen overflow-hidden bg-slate-900">
      {/* Left sidebar - Tools & List */}
      <div className="w-80 border-r border-slate-800 bg-slate-900 flex flex-col">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <Link href="/">
            <Button variant="ghost" size="sm" className="font-mono text-xs text-slate-400 hover:text-amber-500">
              <ChevronLeft className="w-4 h-4 mr-1" /> НАЗАД
            </Button>
          </Link>
          <div className="font-mono text-xs text-slate-500 truncate ml-4" title={photo.fileName}>
            {photo.fileName}
          </div>
        </div>

        <div className="p-4 border-b border-slate-800 bg-slate-800/30">
          <h2 className="font-mono text-sm font-bold text-amber-500 mb-2 uppercase">Дефекты ({photo.defects.length})</h2>
          <p className="text-xs text-slate-400 font-mono">Нажмите на фото, чтобы добавить новый. Перетащите круги для изменения позиции.</p>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {photo.defects.map(d => (
            <div 
              key={d.id} 
              className={`p-3 border cursor-pointer transition-colors ${selectedDefectId === d.id ? 'border-amber-500 bg-slate-800' : 'border-slate-800 bg-slate-900/50 hover:border-slate-600'}`}
              onClick={() => setSelectedDefectId(d.id)}
            >
              <div className="flex justify-between items-start mb-1">
                <span className="font-mono font-bold text-sm text-slate-200">{d.title}</span>
                <span className="text-xs font-mono text-slate-500 px-1.5 py-0.5 bg-slate-950 rounded">
                  {(d.confidence * 100).toFixed(0)}%
                </span>
              </div>
              <div className="text-xs text-slate-400 mb-2">{defectTypeMap[d.type] || d.type}</div>
              {d.editedByUser && (
                <div className="text-[10px] text-amber-500/70 font-mono">Изменено вручную</div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Main Image Area */}
      <div className="flex-1 relative bg-black flex items-center justify-center overflow-hidden p-8">
        {photo.isMock && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-amber-500 text-slate-900 text-sm py-2 px-4 font-mono font-bold flex items-center z-50">
            <AlertCircle className="w-4 h-4 mr-2" /> ⚠️ Тестовые данные — AI API недоступен
          </div>
        )}
        
        <div className="relative inline-block shadow-2xl" style={{ maxHeight: '100%', maxWidth: '100%' }}>
          <img src={photo.objectUrl} alt={photo.fileName} className="block object-contain" style={{ maxHeight: '80vh', maxWidth: '100%' }} />
          <svg 
            ref={svgRef}
            className="absolute top-0 left-0 w-full h-full cursor-crosshair"
            onClick={handleSvgClick}
            preserveAspectRatio="none"
          >
            {photo.defects.map(d => {
              const isSelected = selectedDefectId === d.id;
              return (
                <circle
                  key={d.id}
                  cx={`${d.x * 100}%`}
                  cy={`${d.y * 100}%`}
                  r={`${d.radius * 100}%`}
                  stroke={isSelected ? "#f59e0b" : "#ef4444"}
                  strokeWidth={isSelected ? 4 : 2}
                  fill={isSelected ? "rgba(245, 158, 11, 0.2)" : "rgba(239, 68, 68, 0.15)"}
                  onMouseDown={(e) => handleCircleMouseDown(e, d.id)}
                  className={`transition-all ${isDragging && isSelected ? 'cursor-grabbing' : 'cursor-grab'}`}
                />
              );
            })}
          </svg>
        </div>
      </div>

      {/* Right Sidebar - Edit Panel */}
      {selectedDefect && (
        <div className="w-80 border-l border-slate-800 bg-slate-900 flex flex-col p-4">
          <h2 className="font-mono text-sm font-bold text-amber-500 mb-6 uppercase border-b border-slate-800 pb-2">Редактирование</h2>
          
          <div className="space-y-6">
            <div className="space-y-2">
              <Label className="text-slate-400 font-mono text-xs uppercase">Тип дефекта</Label>
              <Select 
                value={selectedDefect.type} 
                onValueChange={(val) => updateDefect(photo.id, selectedDefect.id, { type: val as any })}
              >
                <SelectTrigger className="bg-slate-950 border-slate-700 font-mono text-sm">
                  <SelectValue placeholder="Выберите тип" />
                </SelectTrigger>
                <SelectContent className="bg-slate-900 border-slate-700">
                  {Object.entries(defectTypeMap).map(([key, val]) => (
                    <SelectItem key={key} value={key} className="font-mono text-sm text-slate-300 focus:bg-slate-800 focus:text-amber-500">
                      {val}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-slate-400 font-mono text-xs uppercase">Название</Label>
              <Input 
                value={selectedDefect.title} 
                onChange={(e) => updateDefect(photo.id, selectedDefect.id, { title: e.target.value })}
                className="bg-slate-950 border-slate-700 font-mono text-sm text-slate-200"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-slate-400 font-mono text-xs uppercase">Описание</Label>
              <Textarea 
                value={selectedDefect.description || ""} 
                onChange={(e) => updateDefect(photo.id, selectedDefect.id, { description: e.target.value })}
                className="bg-slate-950 border-slate-700 font-mono text-sm text-slate-200 h-24"
              />
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <Label className="text-slate-400 font-mono text-xs uppercase">Размер области</Label>
                <span className="text-amber-500 font-mono text-xs">{(selectedDefect.radius * 100).toFixed(1)}%</span>
              </div>
              <Slider 
                value={[selectedDefect.radius]} 
                min={0.01} max={0.3} step={0.01}
                onValueChange={([val]) => updateDefect(photo.id, selectedDefect.id, { radius: val })}
                className="py-4"
              />
            </div>

            <div className="pt-8 border-t border-slate-800">
              <Button 
                variant="destructive" 
                className="w-full font-mono uppercase text-xs tracking-wider bg-red-950 text-red-500 hover:bg-red-900 hover:text-red-400 border border-red-900/50"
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
