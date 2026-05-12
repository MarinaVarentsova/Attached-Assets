import type { PhotoFile } from "@/components/PhotoContext";

const RED = "#ef4444";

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

function estimateTextWidth(text: string, fontSize: number): number {
  return text.length * fontSize * 0.62;
}

/**
 * Renders a photo with all defect annotations drawn onto a canvas
 * and returns the result as a JPEG Blob. Uses the same geometry
 * as the SVG overlay in PhotoDetail.tsx.
 */
export async function renderAnnotatedPhoto(photo: PhotoFile): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const nw = img.naturalWidth;
      const nh = img.naturalHeight;
      const canvas = document.createElement("canvas");
      canvas.width = nw;
      canvas.height = nh;
      const ctx = canvas.getContext("2d");
      if (!ctx) { reject(new Error("No 2D context")); return; }

      ctx.drawImage(img, 0, 0);

      const defects = photo.defects ?? [];
      const toRender = defects.length === 0
        ? [{ x: 0.5, y: 0.5, radius: 0.1, labelX: 0.5, labelY: 0.25, labelText: "0 дефектов" }]
        : defects;

      // Scale annotation sizes proportionally to image resolution
      const minDim = Math.min(nw, nh);
      const fs = Math.max(14, Math.round(minDim * 0.025));
      const pad = Math.round(fs * 0.43);
      const strokeW = Math.max(2, Math.round(minDim * 0.003));
      const ahLen = Math.max(14, Math.round(minDim * 0.022));
      const ahHalfW = Math.round(ahLen * 0.36);

      for (const d of toRender) {
        const cx = d.x * nw;
        const cy = d.y * nh;
        const r = d.radius * minDim;
        const lx = d.labelX * nw;
        const ly = d.labelY * nh;
        const tip = arrowTip(cx, cy, r, lx, ly);

        const tw = estimateTextWidth(d.labelText, fs);
        const bw = tw + pad * 2;
        const bh = fs + pad * 2;

        const dx = tip.x - lx;
        const dy = tip.y - ly;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const ndx = dist > 1 ? dx / dist : 0;
        const ndy = dist > 1 ? dy / dist : 1;

        const labelBorder = bh / 2 + 2;
        const ahTipX = lx + ndx * labelBorder;
        const ahTipY = ly + ndy * labelBorder;
        const shaftStartX = lx + ndx * (labelBorder + ahLen);
        const shaftStartY = ly + ndy * (labelBorder + ahLen);

        ctx.strokeStyle = RED;
        ctx.fillStyle = RED;
        ctx.lineWidth = strokeW;
        ctx.lineCap = "round";

        // Shaft
        if (dist > labelBorder + ahLen + 4) {
          ctx.beginPath();
          ctx.moveTo(shaftStartX, shaftStartY);
          ctx.lineTo(tip.x, tip.y);
          ctx.stroke();
        }

        // Arrowhead — pointing from label toward circle
        const bx = ahTipX - ndx * ahLen;
        const by = ahTipY - ndy * ahLen;
        const w1x = bx - ndy * ahHalfW;
        const w1y = by + ndx * ahHalfW;
        const w2x = bx + ndy * ahHalfW;
        const w2y = by - ndx * ahHalfW;
        ctx.beginPath();
        ctx.moveTo(ahTipX, ahTipY);
        ctx.lineTo(w1x, w1y);
        ctx.lineTo(w2x, w2y);
        ctx.closePath();
        ctx.fill();

        // Unfilled circle
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        // Label background
        ctx.fillStyle = "rgba(0,0,0,0.72)";
        ctx.beginPath();
        ctx.roundRect(lx - bw / 2, ly - bh / 2, bw, bh, 3);
        ctx.fill();
        ctx.strokeStyle = RED;
        ctx.lineWidth = Math.max(1, Math.round(strokeW * 0.7));
        ctx.beginPath();
        ctx.roundRect(lx - bw / 2, ly - bh / 2, bw, bh, 3);
        ctx.stroke();

        // Label text
        ctx.fillStyle = RED;
        ctx.font = `${fs}px monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(d.labelText, lx, ly);
      }

      canvas.toBlob(
        blob => {
          if (blob) resolve(blob);
          else reject(new Error("canvas.toBlob returned null"));
        },
        "image/jpeg",
        0.92,
      );
    };
    img.onerror = () => reject(new Error(`Failed to load image: ${photo.fileName}`));
    img.src = photo.objectUrl;
  });
}
