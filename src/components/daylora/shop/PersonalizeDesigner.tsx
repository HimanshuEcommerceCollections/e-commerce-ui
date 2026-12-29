"use client";
import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { getImageProps } from "next/image";
import personalizeService from "@/services/public/personalize.service";
import { getApiErrorMessage } from "@/lib/apiError";
import type { DesignPlacement, DesignSummary, PersonalizeSpec, PrintArea } from "@/types/api/personalize.types";
import "./personalize.css";
import { fitArea, sharpEnough, startScale } from "./printFit";
import { flattenInk, stencil, type Ink } from "./screenInk";

type EnabledSpec = Extract<PersonalizeSpec, { enabled: true }>;

/** What the product page calls when the shopper adds to cart. */
export interface PersonalizeHandle {
  /** True once the shopper has added artwork or text. */
  hasDesign: () => boolean;
  /** Renders and uploads the print file and the preview, saves the design, and returns it. */
  finalize: () => Promise<DesignSummary>;
}

interface Props {
  spec: EnabledSpec;
  /** Shown when the product has no mockup of its own. */
  fallbackImageUrl: string | null;
  productName: string;
  previewOnly?: boolean;
  onChange?: (hasDesign: boolean) => void;
}

const MAX_ARTWORK_BYTES = 25 * 1024 * 1024;
const ACCEPT = ["image/png", "image/jpeg", "image/webp"];
/** API uploads are capped at 4 MB; keep a margin for the multipart wrapper. */
const UPLOAD_LIMIT = 3.8 * 1024 * 1024;
/** Longest side of the print file we render in the browser. */
const MAX_PRINT_SIDE = 4000;
const MIN_PRINT_SIDE = 900;
const PREVIEW_SIZE = 1000;
const TEXT_COLORS = ["#FFFFFF", "#111111", "#C8102E", "#12355B", "#16794C", "#F2A900"];

const DEFAULT_PLACEMENT: DesignPlacement = { scale: 1, x: 0, y: 0, rotation: 0 };

// Legacy Scalable Press photos display normally but lack the CORS headers
// required to export a canvas. Optimize only the known supplier JPEGs.
function mockupSource(src: string): string {
  if (!/^https?:\/\/i1\.ooshirts\.com\/images\/lab_shirts\/[^/?#\\]+\.jpe?g$/i.test(src)) return src;
  const https = src.replace(/^http:/i, "https:");
  return getImageProps({ src: https, alt: "", width: 600, height: 600 }).props.src;
}

function loadImage(src: string, crossOrigin = true): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Couldn't load ${src}`));
    img.src = src;
  });
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't render the image"))), type, quality);
    } catch (e) {
      reject(e); // SecurityError: a cross-origin image tainted the canvas
    }
  });
}

/**
 * Draws the shopper's artwork and text into a print area (pixels on the
 * canvas). The same routine draws the on-screen preview, the mockup preview
 * and the print file, so what the shopper sees is what is printed.
 */
function drawDesign(
  ctx: CanvasRenderingContext2D,
  area: { x: number; y: number; w: number; h: number },
  art: HTMLImageElement | HTMLCanvasElement | null,
  p: DesignPlacement,
  text: { value: string; color: string },
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(area.x, area.y, area.w, area.h);
  ctx.clip();
  if (art) {
    // scale 1 = the artwork fits the area (contain).
    const width = "naturalWidth" in art ? art.naturalWidth : art.width;
    const height = "naturalHeight" in art ? art.naturalHeight : art.height;
    const fit = Math.min(area.w / width, area.h / height);
    const w = width * fit * p.scale;
    const h = height * fit * p.scale;
    ctx.save();
    ctx.translate(area.x + area.w / 2 + p.x * area.w, area.y + area.h / 2 + p.y * area.h);
    ctx.rotate(((p.rotation ?? 0) * Math.PI) / 180);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(art, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  const value = text.value.trim();
  if (value) {
    let size = area.h * (art ? 0.09 : 0.14);
    ctx.font = `700 ${size}px Inter, system-ui, sans-serif`;
    // Shrink long lines to fit the area's width.
    const width = ctx.measureText(value).width;
    if (width > area.w * 0.92) {
      size *= (area.w * 0.92) / width;
      ctx.font = `700 ${size}px Inter, system-ui, sans-serif`;
    }
    ctx.fillStyle = text.color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(value, area.x + area.w / 2, area.y + area.h * (art ? 0.9 : 0.5));
  }
  ctx.restore();
}

function singleInkImage(img: HTMLImageElement, ink: Ink, inverted: boolean) {
  const c = document.createElement("canvas");
  const factor = Math.min(1, 3000 / Math.max(img.naturalWidth, img.naturalHeight));
  c.width = Math.max(1, Math.round(img.naturalWidth * factor));
  c.height = Math.max(1, Math.round(img.naturalHeight * factor));
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const pixels = ctx.getImageData(0, 0, c.width, c.height);
  const count = stencil(pixels.data, ink, inverted);
  ctx.putImageData(pixels, 0, 0);
  return { canvas: c, count };
}

/**
 * Print-on-demand designer (product page): upload artwork, drag and size it
 * inside the print area on the product mockup, add a line of text, and see
 * the result live. Add to cart calls finalize(), which renders the print-ready
 * file at the vendor's print size and a preview, and saves the design.
 */
export const PersonalizeDesigner = forwardRef<PersonalizeHandle, Props>(function PersonalizeDesigner(
  { spec, fallbackImageUrl, productName, onChange, previewOnly = false },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [mockup, setMockup] = useState<HTMLImageElement | null>(null);
  /** The mockup can be drawn but not exported (no CORS): previews fall back to a plain background. */
  const [mockupExportable, setMockupExportable] = useState(true);
  const [art, setArt] = useState<HTMLImageElement | null>(null);
  const [artName, setArtName] = useState<string | null>(null);
  const [placement, setPlacement] = useState<DesignPlacement>(DEFAULT_PLACEMENT);
  const [text, setText] = useState("");
  const [textColor, setTextColor] = useState(spec.mockupUrl || fallbackImageUrl ? TEXT_COLORS[0] : TEXT_COLORS[1]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<DesignSummary | null>(null);
  const [vendorPreview, setVendorPreview] = useState<string | null>(null);

  const allowPhoto = spec.mode !== "TEXT";
  const allowText = spec.mode !== "PHOTO";
  const ink = spec.printMethod === "screenprint" ? spec.ink : undefined;
  const [inverted, setInverted] = useState(false);
  const mask = useMemo(() => ink && art ? singleInkImage(art, ink, inverted) : null, [ink, art, inverted]);
  const artwork = mask?.canvas ?? art;
  const color = ink ?? textColor;
  const hasDesign = (!!art || text.trim() !== "") && mask?.count !== 0;
  useEffect(() => onChange?.(hasDesign), [hasDesign, onChange]);

  // The mockup: the product's own, else the product photo, else a plain panel.
  const mockupSrc = spec.mockupUrl ?? fallbackImageUrl;
  useEffect(() => {
    let live = true;
    setMockup(null);
    if (!mockupSrc) return;
    const source = spec.vendor === "SCALABLE_PRESS" ? mockupSource(mockupSrc) : mockupSrc;
    loadImage(source)
      .then((img) => live && (setMockup(img), setMockupExportable(true)))
      .catch(() =>
        // Without CORS headers it still shows on screen; only the uploaded preview leaves it out.
        loadImage(mockupSrc, false)
          .then((img) => live && (setMockup(img), setMockupExportable(false)))
          .catch(() => live && setMockup(null)),
      );
    return () => {
      live = false;
    };
  }, [mockupSrc, spec.vendor]);

  /** Canvas aspect: the mockup's, or the print area's when there is none. */
  const aspect = mockup ? mockup.naturalWidth / mockup.naturalHeight : spec.printWidth / spec.printHeight;
  /** With no mockup, the print area fills most of the panel. */
  const area: PrintArea = useMemo(() => {
    if (!mockup) return { x: 0.06, y: 0.06, w: 0.88, h: 0.88 };
    // Keep the on-screen guide the same shape as the print, whatever the photo or size chosen.
    return fitArea(spec.area, spec.printWidth, spec.printHeight, aspect, spec.vendor === "SCALABLE_PRESS" ? "top" : "center");
  }, [mockup, aspect, spec]);

  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, opts: { guides: boolean; withMockup: boolean }) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = ink === "white" ? "#374151" : "#F2F4F7";
      ctx.fillRect(0, 0, w, h);
      if (mockup && opts.withMockup) ctx.drawImage(mockup, 0, 0, w, h);
      const px = { x: area.x * w, y: area.y * h, w: area.w * w, h: area.h * h };
      if (ink) {
        // Use a separate canvas so garment pixels never enter the print mask.
        const layer = document.createElement("canvas");
        layer.width = Math.max(1, Math.round(px.w));
        layer.height = Math.max(1, Math.round(px.h));
        const surface = layer.getContext("2d")!;
        drawDesign(surface, { x: 0, y: 0, w: layer.width, h: layer.height }, artwork, placement, { value: text, color });
        const pixels = surface.getImageData(0, 0, layer.width, layer.height);
        flattenInk(pixels.data, ink);
        surface.putImageData(pixels, 0, 0);
        ctx.drawImage(layer, px.x, px.y, px.w, px.h);
      } else {
        drawDesign(ctx, px, artwork, placement, { value: text, color });
      }
      if (opts.guides) {
        ctx.save();
        ctx.setLineDash([6, 5]);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "rgba(18,53,91,.75)";
        ctx.strokeRect(px.x + 0.5, px.y + 0.5, px.w - 1, px.h - 1);
        ctx.restore();
      }
    },
    [mockup, area, artwork, placement, text, color, ink],
  );

  // Live preview on screen.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cssW = canvas.clientWidth || 480;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round((cssW / aspect) * dpr);
    const ctx = canvas.getContext("2d");
    if (ctx) draw(ctx, canvas.width, canvas.height, { guides: true, withMockup: true });
  }, [draw, aspect]);

  // A changed design is a new one.
  useEffect(() => {
    setSaved(null);
    setVendorPreview(null);
  }, [artwork, placement, text, color, mockupSrc, spec.productId, spec.printWidth, spec.printHeight]);

  /* ---- Artwork ---- */
  const pick = async (file: File | undefined) => {
    setError(null);
    if (!file) return;
    if (!ACCEPT.includes(file.type)) return setError("Upload a PNG, JPG or WebP image.");
    if (file.size > MAX_ARTWORK_BYTES) return setError("That image is larger than 25 MB.");
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url, false);
      setInverted(false);
      setArt(img);
      setArtName(file.name);
      setPlacement(DEFAULT_PLACEMENT);
    } catch {
      setError("We couldn't read that image. Try another file.");
    } finally {
      URL.revokeObjectURL(url);
    }
  };
  const clearArt = () => {
    setArt(null);
    setArtName(null);
    setPlacement(DEFAULT_PLACEMENT);
    if (fileRef.current) fileRef.current.value = "";
  };

  /* ---- Drag to move ---- */
  const drag = useRef<{ x: number; y: number; start: DesignPlacement } | null>(null);
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!art) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, start: placement };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (!d) return;
    const r = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - d.x) / (r.width * area.w);
    const dy = (e.clientY - d.y) / (r.height * area.h);
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    setPlacement({ ...d.start, x: clamp(d.start.x + dx), y: clamp(d.start.y + dy) });
  };
  const onPointerUp = () => {
    drag.current = null;
  };
  /** Arrow keys nudge the artwork (keyboard alternative to dragging). */
  const onKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    if (!art) return;
    const step = e.shiftKey ? 0.05 : 0.01;
    const move: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const m = move[e.key];
    if (!m) return;
    e.preventDefault();
    setPlacement((p) => ({ ...p, x: Math.max(-1, Math.min(1, p.x + m[0])), y: Math.max(-1, Math.min(1, p.y + m[1])) }));
  };

  /* ---- Print quality: effective DPI of the artwork at its printed size ---- */
  const quality = useMemo(() => {
    if (!art) return null;
    const fit = Math.min(spec.printWidth / art.naturalWidth, spec.printHeight / art.naturalHeight) * placement.scale;
    // Print pixels per artwork pixel: above 1 the artwork is enlarged.
    const dpi = spec.dpi ?? 300;
    const effective = Math.round(dpi / fit);
    return { effective, level: effective >= dpi * 0.66 ? "good" : effective >= dpi * 0.4 ? "fair" : "low" } as const;
  }, [art, placement.scale, spec.printWidth, spec.printHeight, spec.dpi]);

  /* ---- Render, upload, save ---- */
  const renderPrintFile = async (limit: number): Promise<{ blob: Blob; width: number; height: number }> => {
    let factor = startScale(MAX_PRINT_SIDE, spec.printWidth, spec.printHeight, spec.dpi, spec.minPrintDpi);
    for (;;) {
      const w = Math.round(spec.printWidth * factor);
      const h = Math.round(spec.printHeight * factor);
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d");
      if (!ctx) throw new Error("Your browser can't render the design");
      // Transparent background: only the artwork is printed.
      drawDesign(ctx, { x: 0, y: 0, w, h }, artwork, placement, { value: text, color });
      if (ink) {
        const pixels = ctx.getImageData(0, 0, w, h);
        if (!flattenInk(pixels.data, ink)) throw new Error("Move your design inside the print area or add text.");
        ctx.putImageData(pixels, 0, 0);
      }
      const blob = await toBlob(c, "image/png");
      if (ink && blob.size > UPLOAD_LIMIT) throw new Error("Try a simpler image for single-color printing.");
      const sharp = sharpEnough(w, spec.printWidth, spec.dpi, spec.minPrintDpi);
      if (sharp && (blob.size <= limit || (!spec.minPrintDpi && Math.max(w, h) * 0.8 < MIN_PRINT_SIDE))) return { blob, width: w, height: h };
      if (!sharp) throw new Error("This image is too detailed to print clearly at this size. Try a simpler image or a smaller product.");
      factor *= 0.8;
    }
  };

  const renderPreview = async (): Promise<Blob> => {
    const c = document.createElement("canvas");
    c.width = PREVIEW_SIZE;
    c.height = Math.round(PREVIEW_SIZE / aspect);
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("Your browser can't render the design");
    draw(ctx, c.width, c.height, { guides: false, withMockup: mockupExportable });
    return toBlob(c, "image/jpeg", 0.88);
  };

  useImperativeHandle(ref, () => ({
    hasDesign: () => hasDesign,
    finalize: async () => {
      if (previewOnly || !spec.uploadsEnabled) throw new Error("Saving designs is unavailable.");
      if (saved) return saved;
      if (!hasDesign) throw new Error("Add your artwork or text first.");
      setError(null);
      try {
        // Shrinking a print file to the API's size cap would blur it: large ones go straight to storage.
        const direct = spec.directUploadBytes ?? 0;
        const [print, previewBlob] = await Promise.all([renderPrintFile(Math.max(UPLOAD_LIMIT, direct)), renderPreview()]);
        const [printFileUrl, preview] = await Promise.all([
          print.blob.size > UPLOAD_LIMIT && direct
            ? personalizeService.uploadPrint(print.blob, print.width, print.height)
            : personalizeService.upload(print.blob, "print.png").then((r) => r.data.data!.url),
          personalizeService.upload(previewBlob, "preview.jpg"),
        ]);
        const res = await personalizeService.createDesign({
          parentProductId: spec.parentProductId,
          productId: spec.productId ?? undefined,
          printFileUrl,
          previewUrl: preview.data.data!.url,
          placement: { ...placement, text: text.trim() || undefined, artworkWidth: art?.naturalWidth, artworkHeight: art?.naturalHeight },
        });
        const design = res.data.data!;
        setSaved(design);
        return design;
      } catch (e) {
        const msg = getApiErrorMessage(e, "We couldn't save your design. Please try again.");
        setError(msg);
        throw new Error(msg);
      }
    },
  }));

  // After saving, Gooten renders its own production mockup in the background: show it when ready.
  useEffect(() => {
    if (spec.vendor !== "GOOTEN" || !saved || saved.vendorPreviewUrl) {
      setVendorPreview(saved?.vendorPreviewUrl ?? null);
      return;
    }
    let tries = 0;
    let live = true;
    const timer = setInterval(async () => {
      tries += 1;
      try {
        const d = (await personalizeService.getDesign(saved.id)).data.data;
        if (live && d?.vendorPreviewUrl) {
          setVendorPreview(d.vendorPreviewUrl);
          clearInterval(timer);
        }
      } catch {
        /* keep the browser preview */
      }
      if (tries >= 10) clearInterval(timer);
    }, 2500);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [saved, spec.vendor]);

  if (!previewOnly && !spec.uploadsEnabled) {
    return (
      <section className="pz" aria-label="Personalize">
        <p className="pz-note">Personalization is unavailable right now. Please try again later.</p>
      </section>
    );
  }

  return (
    <section className="pz" aria-labelledby="pz-h">
      <div className="pz-head">
        <h2 id="pz-h">Personalize it</h2>
        <span className="pz-tag">Printed on demand</span>
      </div>
      <p className="pz-sub">
        {ink ? <>This design prints in <strong>{ink} ink only</strong>. {allowPhoto
          ? "Upload a high-contrast logo or photo. Light areas become transparent. Check the preview before adding to cart."
          : "Enter the text to print."}</> : allowPhoto && allowText ? "Upload a photo, add text or use both."
          : allowPhoto ? "Upload a photo and drag it into position." : "Add a name or a short line and choose a color."}
        {spec.requiresDesign ? " A design is required for this product." : ""}
        {spec.vendor === "SCALABLE_PRESS" ? " Front print placement is approximate." : ""}
      </p>

      <div className="pz-stage">
        <canvas
          ref={canvasRef}
          className={art ? "pz-canvas can-drag" : "pz-canvas"}
          style={{ aspectRatio: String(aspect) }}
          role="img"
          tabIndex={art ? 0 : -1}
          aria-label={art ? "Preview of your design. Use the arrow keys to move the artwork." : `Print preview for ${productName}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
        />
        {!hasDesign && <span className="pz-hint">Dashed box = print area</span>}
      </div>

      <div className="pz-controls">
        {allowPhoto && <div className="pz-row">
          <input
            ref={fileRef}
            id="pz-file"
            type="file"
            accept={ACCEPT.join(",")}
            className="sr-only"
            onChange={(e) => pick(e.target.files?.[0])}
          />
          <label htmlFor="pz-file" className="btn btn-secondary pz-upload">
            {ink ? (art ? "Replace image" : "Upload logo or photo") : spec.vendor === "SCALABLE_PRESS" ? (art ? "Replace photo" : "Upload photo") : (art ? "Replace artwork" : "Upload artwork")}
          </label>
          {art && (
            <button type="button" className="pz-link" onClick={clearArt}>
              Remove
            </button>
          )}
          {artName && <span className="pz-file" title={artName}>{artName}</span>}
        </div>}

        {art && (
          <>
            <label className="pz-field">
              <span>Size</span>
              <input
                type="range"
                min={0.2}
                max={2}
                step={0.01}
                value={placement.scale}
                onChange={(e) => setPlacement((p) => ({ ...p, scale: Number(e.target.value) }))}
              />
              <output>{Math.round(placement.scale * 100)}%</output>
            </label>
            <label className="pz-field">
              <span>Rotate</span>
              <input
                type="range"
                min={-180}
                max={180}
                step={1}
                value={placement.rotation ?? 0}
                onChange={(e) => setPlacement((p) => ({ ...p, rotation: Number(e.target.value) }))}
              />
              <output>{placement.rotation ?? 0}°</output>
            </label>
            <div className="pz-row">
              <button type="button" className="pz-link" onClick={() => setPlacement((p) => ({ ...p, x: 0, y: 0 }))}>
                Center
              </button>
              <button type="button" className="pz-link" onClick={() => setPlacement(DEFAULT_PLACEMENT)}>
                Reset
              </button>
              {quality && (
                <span className={`pz-q ${quality.level}`}>
                  {quality.level === "good" ? "Print quality: great" : quality.level === "fair" ? "Print quality: OK" : "Low resolution: may print blurry"}
                  <small> ({quality.effective} DPI)</small>
                </span>
              )}
            </div>
          </>
        )}

        {ink && art && <>
          <label><input type="checkbox" checked={inverted} onChange={(e) => setInverted(e.target.checked)} /> Print light areas instead of dark</label>
          {mask?.count === 0 && <p role="alert" className="pz-error">No visible ink. Switch the light and dark areas or choose another image.</p>}
        </>}
        {allowText && <label className="pz-field pz-text">
          <span>{!allowPhoto && spec.requiresDesign ? "Your text (required)" : "Text (optional)"}</span>
          <input type="text" maxLength={40} value={text} placeholder="Add a name or short line" onChange={(e) => setText(e.target.value)} />
        </label>}
        {!ink && allowText && text.trim() && (
          <div className="pz-colors" role="radiogroup" aria-label="Text color">
            {TEXT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={textColor === c}
                aria-label={c}
                className="pz-swatch"
                style={{ background: c }}
                onClick={() => setTextColor(c)}
              />
            ))}
          </div>
        )}
      </div>

      {vendorPreview && (
        <figure className="pz-vendor">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={vendorPreview} alt="Production preview of your design" />
          <figcaption>Production preview from our print partner</figcaption>
        </figure>
      )}
      {error && (
        <p className="pz-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
});
