"use client";

import React, { useState } from "react";
import Image from "next/image";
import { RESIZABLE_IMAGE_HOSTS } from "@/lib/imageHosts.mjs";
import { DayloraIcon } from "./DayloraIcons";

const canResize = (src: string) => {
  try {
    const url = new URL(src);
    return url.protocol === "https:" && RESIZABLE_IMAGE_HOSTS.includes(url.hostname);
  } catch {
    return false;
  }
};

interface ProductImageProps {
  src: string | null;
  /** Shown when there is no photo, or it can't be loaded. */
  icon: string;
  alt?: string;
  /** Rendered width, so the browser picks the smallest file that fits. */
  sizes: string;
}

/**
 * A product photo filling its (positioned) parent, lazy-loaded. Supplier photos
 * are resized and re-encoded by Next.js when their host is allowed; if that
 * fails the original is tried before falling back to the department icon.
 */
export function ProductImage({ src, icon, alt = "", sizes }: ProductImageProps) {
  const [failed, setFailed] = useState<"none" | "resized" | "all">("none");
  // Until it has loaded the photo is marked, and its tile shows the placeholder shimmer (CSS).
  const [loaded, setLoaded] = useState(false);
  const settle = {
    className: loaded ? undefined : "is-loading",
    onLoad: () => setLoaded(true),
    ref: (el: HTMLImageElement | null) => {
      if (el?.complete && el.naturalWidth && !loaded) setLoaded(true); // already in the browser's cache
    },
  };
  if (!src || failed === "all") return <DayloraIcon name={icon} />;
  if (canResize(src) && failed === "none") {
    return <Image src={src} alt={alt} fill sizes={sizes} {...settle} onError={() => setFailed("resized")} />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- hosts outside the allow-list can't go through next/image
    <img src={src} alt={alt} loading="lazy" decoding="async" {...settle} onError={() => setFailed("all")} />
  );
}
