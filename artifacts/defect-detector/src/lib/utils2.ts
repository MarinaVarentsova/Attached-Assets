const MAX_EDGE_PX = 1280;
const JPEG_QUALITY = 0.82;

/**
 * Resize and compress a photo before encoding to base64.
 * Keeps the longest edge at MAX_EDGE_PX and encodes as JPEG.
 * This ensures the payload stays well under infrastructure body-size limits
 * (~4.5 MB) even for large RAW construction site photos.
 */
export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      let { naturalWidth: w, naturalHeight: h } = img;
      if (w > MAX_EDGE_PX || h > MAX_EDGE_PX) {
        const scale = MAX_EDGE_PX / Math.max(w, h);
        w = Math.round(w * scale);
        h = Math.round(h * scale);
      }

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) { reject(new Error("No 2D context")); return; }
      ctx.drawImage(img, 0, 0, w, h);

      canvas.toBlob(
        blob => {
          if (!blob) { reject(new Error("canvas.toBlob returned null")); return; }
          const reader = new FileReader();
          reader.onload = () => {
            const dataUrl = reader.result as string;
            resolve(dataUrl.split(",")[1]);
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        },
        "image/jpeg",
        JPEG_QUALITY,
      );
    };

    img.onerror = reject;
    img.src = objectUrl;
  });
};

export const defectTypeMap: Record<string, string> = {
  crack: "Трещина",
  chip: "Скол",
  stain: "Пятно",
  leak: "Протечка",
  finish_damage: "Повреждение отделки",
  uneven_surface: "Неровная поверхность",
  moisture: "Влага",
  tile_damage: "Повреждение плитки",
  deformation: "Деформация",
  installation_defect: "Дефект монтажа",
  other: "Другое",
};
