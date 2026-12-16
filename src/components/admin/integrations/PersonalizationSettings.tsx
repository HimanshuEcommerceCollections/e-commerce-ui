"use client";
import { useId, useState } from "react";
import dynamic from "next/dynamic";
import type { ScalablePressPersonalization, ScalablePressPrintLayout } from "@/types/api/scalablepress.types";

const DesignerPreview = dynamic(() => import("@/components/daylora/shop/PersonalizeDesigner").then((m) => m.PersonalizeDesigner), { ssr: false });
export const MODES = { PHOTO: "Photo only", TEXT: "Text only", BOTH: "Both" } as const;

export function PersonalizationSettings({ mode, onChange, layout, uploadsEnabled, hasDefault, name, image, saving, ink }: {
  ink?: "black" | "white";
  mode: ScalablePressPersonalization;
  onChange: (value: ScalablePressPersonalization) => void;
  layout: ScalablePressPrintLayout | null;
  uploadsEnabled: boolean;
  hasDefault: boolean;
  name: string;
  image?: string;
  saving: boolean;
}) {
  const [preview, setPreview] = useState(false);
  const group = useId();
  return (
    <fieldset className="sp-personalize" disabled={saving}>
      <legend className="sr-only">Customer personalization</legend>
      <label className="switch sp-toggle">
        <input type="checkbox" checked={mode !== "OFF"} disabled={!layout}
          onChange={(e) => { onChange(e.target.checked ? "BOTH" : "OFF"); setPreview(false); }} />
        Allow customer personalization
      </label>
      {!layout ? <p className="sub">A confirmed front print area is required.</p> : mode === "OFF" ? (
        <p className="sub">Off for all variants. Shoppers won’t see a design editor.</p>
      ) : (
        <>
          <div className="sp-inputs" role="radiogroup" aria-label="What can shoppers add?">
            {(Object.keys(MODES) as Array<keyof typeof MODES>).map((option) => (
              <label key={option} className={mode === option ? "chosen" : undefined}>
                <input type="radio" name={group} value={option} checked={mode === option} onChange={() => onChange(option)} />
                {ink && option === "PHOTO" ? "Image only" : MODES[option]}
              </label>
            ))}
          </div>
          <p className="sub">
            {ink ? <>One-color front print in <strong>{ink} ink</strong>. Check contrast on every variant.
              {hasDefault && " Remove the fixed file in Scalable Press settings first."} </> : null}
            {mode === "BOTH" ? "Shoppers can add an image, text or both. " : ""}
            {hasDefault && !ink ? "If they skip personalization, the default artwork will print." : "Shoppers must add a design before adding this item to the cart."}
          </p>
          {!uploadsEnabled ? (
            <p className="note">Image storage is off. You can preview designs here, but shoppers can’t save them until storage is enabled.</p>
          ) : null}
          <button type="button" className="btn btn-secondary btn-sm" aria-expanded={preview} onClick={() => setPreview(!preview)}>
            {preview ? "Close preview" : "Preview customer options"}
          </button>
          {preview ? (
            <div className="sp-preview">
              <p className="sub">Preview only. Nothing is uploaded or saved.{!image ? " Showing the print area without a product photo." : ""}</p>
              <DesignerPreview key={mode + ink} productName={name} fallbackImageUrl={image ?? null} previewOnly spec={{
                enabled: true, parentProductId: "", vendor: "SCALABLE_PRESS", mode, requiresDesign: !!ink || !hasDefault,
                printMethod: ink ? "screenprint" : "dtg", ink,
                uploadsEnabled: false, maxUploadBytes: 0, printWidth: layout.width, printHeight: layout.height,
                dpi: layout.dpi, mockupUrl: null, area: layout.area,
              }} />
            </div>
          ) : null}
        </>
      )}
    </fieldset>
  );
}
