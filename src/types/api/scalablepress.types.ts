import type { ProductStatus } from "./common.types";
import type { DesignMode, PrintArea } from "./personalize.types";

export type ScalablePressPersonalization = "OFF" | DesignMode;
export interface ScalablePressPrintLayout {
  width: number;
  height: number;
  dpi: number;
  area: PrintArea;
}

export interface ScalablePressStatus {
  vendor: "SCALABLE_PRESS";
  integration: { slug: string; name: string } | null;
  testKeyConfigured: boolean;
  liveKeyConfigured: boolean;
  testMode: boolean;
  currency: string;
  connection: { ok: boolean; categories?: number; error?: string };
  importedProducts: number;
  liveProducts: number;
  ordersSent: number;
}

export type ScalablePressCatalogShow = "all" | "imported" | "not-imported";

export interface ScalablePressVerifiedVariant {
  status: "ready";
  variant: { color: string; size: string };
  quote: ScalablePressUnitQuote;
}

export type ScalablePressImportReadiness = ScalablePressVerifiedVariant | { status: "unsupported" | "no-stock" | "unverified" };

export interface ScalablePressCatalogRow {
  id: string;
  name: string;
  style: string | null;
  categoryId: string;
  importedParentId: string | null;
  live: boolean;
  inStockVariants?: number;
  verifiedVariant?: ScalablePressVerifiedVariant;
}

export interface ScalablePressCatalog {
  products: ScalablePressCatalogRow[];
  selectedCategory: string;
  categories: Array<{ id: string; name: string; type: string | null }>;
  total: number;
  counts: { all: number; inCatalog: number; notImported: number };
  stockScan?: {
    offset: number;
    end: number;
    candidates: number;
    previousOffset: number | null;
    nextOffset: number | null;
    unverified: number;
  };
}

export interface ScalablePressVariant {
  sku: string;
  ourSku: string;
  cost: number | null;
  color: string;
  size: string;
  name: string;
  imageUrl: string | null;
  colorHex?: string | null;
  supplierStock: number | null;
}

export type PrintMethod = "dtg" | "screenprint" | "poster";
export type PrintChoice = { printMethod?: PrintMethod; ink?: "black" | "white" };

export interface ScalablePressProductDetail {
  printMethods?: PrintMethod[];
  id: string;
  name: string;
  description?: string;
  brand: string | null;
  style: string | null;
  type: string | null;
  startingAtPrice: number | null;
  currency: string;
  images: string[];
  available: boolean;
  stockChecked: boolean;
  uploadsEnabled: boolean;
  printLayout: ScalablePressPrintLayout | null;
  importedParentId: string | null;
  variants: ScalablePressVariant[];
}

export interface ScalablePressImportRequest extends PrintChoice {
  subcategoryId: string;
  markupPercent: number;
  status: ProductStatus;
  skus?: string[];
  name?: string;
  brand?: string;
  printFileUrl?: string;
  quotedPrices?: ScalablePressQuotedPrice[];
  personalization?: ScalablePressPersonalization;
}

export interface ScalablePressQuotedPrice {
  sku: string;
  total: number;
  shipping?: number;
  expiresAt: number;
  proof: string;
  sellingPrice?: number;
}

export interface ScalablePressUnitQuote extends ScalablePressQuotedPrice, PrintChoice {
  supplierDefault?: boolean;
  pricingProof: string;
  quantity: 1;
  mode: "test" | "live";
  blank: number | null;
  printing: number | null;
  subtotal: number;
  shipping: number;
  fees: number;
  tax: number;
  destination: { city: string; state: string; zip: string };
  referenceArtwork: boolean;
}

export interface ScalablePressLink extends PrintChoice {
  id: string;
  parentId: string;
  name: string;
  code: string;
  vendorProductId: string;
  vendorName: string;
  variants: number;
  minPrice: number | null;
  maxPrice: number | null;
  statuses: ProductStatus[];
  markupPercent: number;
  printFileUrl: string | null;
  customizable: boolean;
  personalization: ScalablePressPersonalization;
  uploadsEnabled: boolean;
  printLayout: ScalablePressPrintLayout | null;
  vendorSkus: string[];
  importedBy: string | null;
  createdAt: string;
}

export type ScalablePressShipMethod = "STANDARD" | "EXPEDITED" | "OVERNIGHT" | "SUPPLIER_DEFAULT";

export interface ScalablePressOrderAttempt {
  id: string;
  createdAt: string;
  status: string;
  vendorOrderId: string | null;
  testMode: boolean;
  shipMethod: string;
  error: string | null;
  submittedBy: string | null;
}

export interface ScalablePressOrderRow {
  orderId: string;
  orderNumber: string;
  createdAt: string;
  status: string;
  paymentStatus: string;
  recipient: string;
  shipTo: string;
  items: Array<{ productName: string; sku: string; quantity: number; designId: string | null; imageUrl: string | null }>;
  submission: ScalablePressOrderAttempt | null;
  attempts: ScalablePressOrderAttempt[];
}
