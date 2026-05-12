import React, { useState } from "react";
import { Link } from "wouter";
import { usePhotos, type DefectClient } from "@/components/PhotoContext";
import { detectDefects } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  AlertCircle,
  UploadCloud,
  Download,
  CheckCircle,
  Clock,
  Loader2,
  Play,
  RotateCcw,
} from "lucide-react";
import { fileToBase64 } from "@/lib/utils2";
import { renderAnnotatedPhoto } from "@/lib/renderAnnotatedPhoto";
import JSZip from "jszip";
import { saveAs } from "file-saver";
import { motion } from "framer-motion";

function defaultLabelPos(
  x: number,
  y: number,
  index: number,
): { labelX: number; labelY: number } {
  const angles = [315, 45, 225, 135, 0, 270, 90, 180];
  const angleDeg = angles[index % angles.length];
  const rad = (angleDeg * Math.PI) / 180;
  const dist = 0.22;
  return {
    labelX: Math.max(0.05, Math.min(0.88, x + Math.cos(rad) * dist)),
    labelY: Math.max(0.05, Math.min(0.90, y + Math.sin(rad) * dist)),
  };
}

export default function Home() {
  const { photos, addPhotos, updatePhoto, clearPhotos } = usePhotos();
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const files = Array.from(e.dataTransfer.files).filter(f =>
        f.type.startsWith("image/"),
      );
      addPhotos(files);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const files = Array.from(e.target.files).filter(f =>
        f.type.startsWith("image/"),
      );
      addPhotos(files);
      e.target.value = "";
    }
  };

  const processPhotos = async () => {
    console.log("[processPhotos] Button clicked");
    setIsProcessing(true);

    const waitingPhotos = photos.filter(
      p => p.status === "waiting" || p.status === "error",
    );
    console.log(
      "[processPhotos] Files to process:",
      waitingPhotos.map(p => p.fileName),
    );

    for (const photo of waitingPhotos) {
      updatePhoto(photo.id, { status: "processing", errorMessage: undefined });
      console.log(`[processPhotos] Processing: ${photo.fileName}`);

      try {
        const base64 = await fileToBase64(photo.file);
        const apiBase = import.meta.env.VITE_API_URL ?? "(same-origin)";
        const finalUrl = `${import.meta.env.VITE_API_URL ?? ""}/api/detect-defects`;
        console.log(
          `[processPhotos] Sending request for: ${photo.fileName}`,
          `\n  VITE_API_URL = ${apiBase}`,
          `\n  Final URL    = ${finalUrl}`,
          `\n  Payload size = ${Math.round(base64.length * 0.75 / 1024)} KB (approx)`,
        );

        let result;
        try {
          result = await detectDefects({
            imageBase64: base64,
            mimeType: "image/jpeg",
          });
        } catch (fetchErr: unknown) {
          const e = fetchErr as { status?: number; statusText?: string; message?: string };
          console.error(
            `[processPhotos] Request FAILED for ${photo.fileName}`,
            `\n  Status      = ${e?.status ?? "?"}`,
            `\n  StatusText  = ${e?.statusText ?? "?"}`,
            `\n  Message     = ${e?.message ?? String(fetchErr)}`,
          );
          throw fetchErr;
        }

        console.log(
          `[processPhotos] API response for ${photo.fileName}:`,
          { defectsCount: result?.defects?.length ?? 0, isMock: result?.isMock },
        );

        const rawDefects = Array.isArray(result?.defects) ? result.defects : [];

        const defects: DefectClient[] = rawDefects.map((d, i) => ({
          ...d,
          editedByUser: false,
          labelText: "дефект",
          ...defaultLabelPos(d.x ?? 0.5, d.y ?? 0.5, i),
        }));

        updatePhoto(photo.id, {
          status: "done",
          defects,
          isMock: result?.isMock ?? false,
          errorMessage: result?.error ?? undefined,
        });

        console.log(
          `[processPhotos] State updated: ${photo.fileName}, ${defects.length} defects`,
        );
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : "Ошибка при обработке фото";
        console.error(`[processPhotos] Error for ${photo.fileName}:`, err);
        updatePhoto(photo.id, {
          status: "error",
          errorMessage: message,
          defects: [],
        });
      }
    }

    setIsProcessing(false);
    console.log("[processPhotos] Done");
  };

  const downloadResults = async () => {
    const zip = new JSZip();
    const resultsJson: { images: { fileName: string; defects: object[] }[] } =
      { images: [] };

    for (const photo of photos) {
      if (photo.status !== "done") continue;

      try {
        const annotatedBlob = await renderAnnotatedPhoto(photo);
        const baseName = photo.fileName.replace(/\.[^.]+$/, "");
        zip.file(`${baseName}_annotated.jpg`, annotatedBlob);
      } catch {
        try {
          const response = await fetch(photo.objectUrl);
          const blob = await response.blob();
          zip.file(photo.fileName, blob);
        } catch {
          // skip
        }
      }

      resultsJson.images.push({
        fileName: photo.fileName,
        defects: (photo.defects ?? []).map(d => ({
          type: d.type,
          title: d.title,
          description: d.description,
          x: d.x,
          y: d.y,
          radius: d.radius,
          confidence: d.confidence,
          editedByUser: d.editedByUser,
          labelText: d.labelText,
        })),
      });
    }

    zip.file("results.json", JSON.stringify(resultsJson, null, 2));
    const content = await zip.generateAsync({ type: "blob" });
    saveAs(content, "inspection_results.zip");
  };

  const hasWaiting = photos.some(
    p => p.status === "waiting" || p.status === "error",
  );
  const hasDone = photos.some(p => p.status === "done");

  return (
    <div className="max-w-6xl mx-auto p-8 space-y-12">
      <header className="flex justify-between items-center pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-3xl font-mono uppercase tracking-tighter font-bold text-amber-500">
            DEFECT DETECTOR
          </h1>
          <p className="text-slate-400 font-mono text-sm mt-1">
            ОБРАБОТКА И АНАЛИЗ ДЕФЕКТОВ
          </p>
        </div>
        <div className="flex items-center gap-3">
          {photos.length > 0 && (
            <Button
              onClick={clearPhotos}
              variant="ghost"
              data-testid="button-reset"
              className="font-mono text-xs tracking-wider text-slate-500 hover:text-red-400"
            >
              <RotateCcw className="w-4 h-4 mr-2" /> НАЧАТЬ ЗАНОВО
            </Button>
          )}
          {hasDone && (
            <Button
              onClick={downloadResults}
              variant="outline"
              data-testid="button-download-zip"
              className="font-mono text-xs tracking-wider border-slate-600 text-slate-300 hover:text-amber-500 hover:border-amber-500"
            >
              <Download className="w-4 h-4 mr-2" /> СКАЧАТЬ ZIP
            </Button>
          )}
        </div>
      </header>

      <section className="space-y-6">
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`border-2 border-dashed transition-colors duration-200 p-12 text-center bg-slate-800/50 cursor-pointer hover:bg-slate-800 ${
            isDragging ? "border-amber-500 bg-slate-800" : "border-slate-700"
          }`}
        >
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            id="file-upload"
            onChange={handleFileSelect}
            data-testid="input-upload-photos"
          />
          <label
            htmlFor="file-upload"
            className="cursor-pointer flex flex-col items-center justify-center space-y-4"
          >
            <UploadCloud className="w-12 h-12 text-slate-500" />
            <div>
              <p className="text-lg font-medium text-slate-200 font-mono uppercase">
                ПЕРЕТАЩИТЕ ФОТОГРАФИИ СЮДА
              </p>
              <p className="text-sm text-slate-400 mt-1 font-mono">
                или нажмите чтобы выбрать (JPG, PNG, WEBP)
              </p>
            </div>
          </label>
        </div>

        {photos.length > 0 && (
          <div className="space-y-4">
            <div className="flex justify-between items-end">
              <h2 className="text-lg font-mono text-slate-300">
                ОЧЕРЕДЬ ({photos.length})
              </h2>
              {hasWaiting && !isProcessing && (
                <Button
                  onClick={processPhotos}
                  disabled={isProcessing}
                  data-testid="button-process-photos"
                  className="bg-amber-600 hover:bg-amber-500 text-slate-900 font-bold font-mono"
                >
                  <Play className="w-4 h-4 mr-2" />
                  Анализировать
                </Button>
              )}
              {isProcessing && (
                <div className="flex items-center gap-2 text-amber-400 font-mono text-sm">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Обрабатывается...
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {photos.map((photo, i) => (
                <motion.div
                  key={photo.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i * 0.05, 0.3) }}
                  data-testid={`card-photo-${photo.id}`}
                >
                  <Card className="bg-slate-800 border-slate-700 overflow-hidden">
                    <div className="h-48 relative border-b border-slate-700">
                      <img
                        src={photo.objectUrl}
                        alt={photo.fileName}
                        className="w-full h-full object-cover"
                      />
                      {photo.isMock && (
                        <div className="absolute top-0 left-0 w-full bg-amber-500/90 text-slate-900 text-xs py-1 px-2 font-mono font-bold flex items-center">
                          <AlertCircle className="w-3 h-3 mr-1" /> ⚠️ Тестовые
                          данные
                        </div>
                      )}
                      <div className="absolute bottom-2 right-2">
                        {photo.status === "waiting" && (
                          <Badge
                            variant="secondary"
                            className="bg-slate-900/80 font-mono text-xs"
                          >
                            <Clock className="w-3 h-3 mr-1" /> Ждет
                          </Badge>
                        )}
                        {photo.status === "processing" && (
                          <Badge
                            variant="secondary"
                            className="bg-amber-500/80 text-slate-900 font-mono text-xs"
                          >
                            <Loader2 className="w-3 h-3 mr-1 animate-spin" />{" "}
                            Анализ...
                          </Badge>
                        )}
                        {photo.status === "done" && (
                          <Badge className="bg-emerald-500/90 hover:bg-emerald-500 text-slate-900 font-mono text-xs">
                            <CheckCircle className="w-3 h-3 mr-1" />
                            {(photo.defects ?? []).length} Найдено
                          </Badge>
                        )}
                        {photo.status === "error" && (
                          <Badge
                            variant="destructive"
                            className="font-mono text-xs"
                          >
                            <AlertCircle className="w-3 h-3 mr-1" /> Ошибка
                          </Badge>
                        )}
                      </div>
                    </div>
                    <CardContent className="p-3 space-y-2">
                      <div
                        className="truncate text-xs font-mono text-slate-300"
                        title={photo.fileName}
                      >
                        {photo.fileName}
                      </div>
                      {photo.status === "error" && photo.errorMessage && (
                        <p className="text-xs text-red-400 font-mono leading-snug">
                          {photo.errorMessage}
                        </p>
                      )}
                      {photo.status === "done" && (
                        <Link href={`/photo/${photo.id}`}>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 w-full text-xs font-mono border-slate-600 text-slate-300 hover:text-amber-500 hover:border-amber-500"
                            data-testid={`link-photo-${photo.id}`}
                          >
                            Смотреть
                          </Button>
                        </Link>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {photos.length === 0 && (
          <p className="text-center text-slate-600 font-mono text-sm pt-4">
            Загрузите фотографии для начала анализа
          </p>
        )}
      </section>
    </div>
  );
}
