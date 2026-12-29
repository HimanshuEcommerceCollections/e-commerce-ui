/** Print area on the mockup, as fractions (0–1) of the mockup image. */
export interface PrintArea {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type DesignMode = "PHOTO" | "TEXT" | "BOTH";

/** GET /api/personalize/products/:parentId */
export type PersonalizeSpec =
  | {
      enabled: false;
      parentProductId: string;
      /** The supplier has nothing it could print for this option, so it can't be ordered. */
      unavailable?: boolean;
    }
  | {
      enabled: true;
      parentProductId: string;
      /** The variant this print area is for (Gooten: each has its own). */
      productId?: string | null;
      vendor: string;
      mode?: DesignMode;
      printMethod?: "dtg" | "screenprint";
      ink?: "black" | "white";
      /** No standard artwork: a design is needed to buy it. */
      requiresDesign: boolean;
      uploadsEnabled: boolean;
      maxUploadBytes: number;
      /** Largest print file that may go straight to storage; absent or null = through the API. */
      directUploadBytes?: number | null;
      /** Print files below this are refused. */
      minPrintDpi?: number;
      /** Pixel size of the print-ready file the vendor expects. */
      printWidth: number;
      printHeight: number;
      dpi: number | null;
      mockupUrl: string | null;
      area: PrintArea;
    };

export interface UploadedImage {
  url: string;
  width: number;
  height: number;
  contentType: string;
}

/** How the artwork sits in the print area: scale 1 = fit; x/y offsets as fractions of the area. */
export interface DesignPlacement {
  scale: number;
  x: number;
  y: number;
  rotation?: number;
  text?: string;
  artworkWidth?: number;
  artworkHeight?: number;
}

export interface DesignSummary {
  id: string;
  parentProductId: string;
  previewUrl: string;
  vendorPreviewUrl: string | null;
  printFileUrl: string;
  printWidth: number;
  printHeight: number;
  lowResolution: boolean;
  createdAt: string;
}
