import type { ProductStatus } from "./common.types";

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

export interface ScalablePressCatalogRow {
  id: string;
  name: string;
  style: string | null;
  categoryId: string;
  importedParentId: string | null;
  live: boolean;
}

export interface ScalablePressCatalog {
  products: ScalablePressCatalogRow[];
  selectedCategory: string;
  categories: Array<{ id: string; name: string; type: string | null }>;
  total: number;
  counts: { all: number; inCatalog: number; notImported: number };
}

export interface ScalablePressVariant {
  sku: string;
  ourSku: string;
  cost: number | null;
  color: string;
  size: string;
  name: string;
  imageUrl: string | null;
}

export interface ScalablePressProductDetail {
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
  importedParentId: string | null;
  variants: ScalablePressVariant[];
}

export interface ScalablePressImportRequest {
  subcategoryId: string;
  markupPercent: number;
  status: ProductStatus;
  skus?: string[];
  name?: string;
  brand?: string;
  printFileUrl?: string;
  quotedPrices?: ScalablePressQuotedPrice[];
}

export interface ScalablePressQuotedPrice {
  sku: string;
  total: number;
  shipping?: number;
  expiresAt: number;
  proof: string;
  sellingPrice?: number;
}

export interface ScalablePressUnitQuote extends ScalablePressQuotedPrice {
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

export interface ScalablePressLink {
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
  vendorSkus: string[];
  importedBy: string | null;
  createdAt: string;
}

export type ScalablePressShipMethod = "STANDARD" | "EXPEDITED" | "OVERNIGHT";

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
