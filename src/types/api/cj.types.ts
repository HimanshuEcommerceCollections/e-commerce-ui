import type { ProductStatus } from "./common.types";

export interface CjStatus {
  vendor: "CJ_DROPSHIPPING";
  /** The Settings › API integrations entry; null until CJ is connected. */
  integration: { slug: string; name: string } | null;
  apiKeyConfigured: boolean;
  /** Orders are created as CJ sandbox orders. */
  testMode: boolean;
  /** Live orders may be paid from the CJ balance here. */
  walletPayments: boolean;
  stockSource: "cj" | "total";
  /** Null: automatic sync is off. */
  syncHours: number | null;
  quoteZip: string | null;
  currency: string;
  connection: { ok: boolean; error?: string };
  importedProducts: number;
  liveProducts: number;
  ordersSent: number;
  syncErrors: number;
  lastSyncAt: string | null;
}

export interface CjCategories {
  /** Our target departments, with the slugs of the subcategories they usually go to. */
  targets: Array<{ id: string; label: string; sections: string[] }>;
  categories: Array<{ id: string; name: string; path: string; targets: string[] }>;
}

export interface CjCatalogQuery {
  search?: string;
  target?: string;
  categoryId?: string;
  minPrice?: string;
  maxPrice?: string;
  verified?: "true";
  page?: number;
}

export interface CjCatalogRow {
  id: string;
  name: string;
  sku: string;
  imageUrl: string | null;
  /** USD, possibly a range ("2.86 – 3.35"). */
  price: string | null;
  category: string | null;
  listedNum: number | null;
  inventory: number | null;
  importedParentId: string | null;
  live: boolean;
}

export interface CjCatalog {
  products: CjCatalogRow[];
  total: number;
  /** 1-based. */
  page: number;
  pages: number;
}

export interface CjVariant {
  vid: string;
  sku: string;
  ourSku: string;
  name: string;
  color: string | null;
  size: string | null;
  cost: number | null;
  weight: number | null;
  imageUrl: string | null;
  usStock: { cj: number; total: number } | null;
  /** US units we would sell, by the integration's stock setting. */
  available: number;
}

export interface CjProductDetail {
  id: string;
  name: string;
  sku: string;
  description: string | null;
  category: string | null;
  images: string[];
  onSale: boolean;
  currency: string;
  stockChecked: boolean;
  stockSource: "cj" | "total";
  importedParentId: string | null;
  variants: CjVariant[];
}

export interface CjShipOption {
  name: string;
  price: number;
  days: string | null;
}

/** What CJ ships from one warehouse. */
export interface CjParcel {
  items: string[];
  options: CjShipOption[];
}

export interface CjImportRequest {
  subcategoryId: string;
  markupPercent: number;
  includeShipping: boolean;
  status: ProductStatus;
  vids: string[];
  name?: string;
  brand?: string;
}

export interface CjLink {
  id: string;
  parentId: string;
  name: string;
  code: string;
  imageUrl: string | null;
  vendorProductId: string;
  variants: number;
  price: { min: number; max: number } | null;
  /** Goods plus CJ shipping. */
  cost: { min: number; max: number } | null;
  stock: number;
  statuses: ProductStatus[];
  markupPercent: number;
  shipping: { price: number; method: string; days: string | null; included: boolean } | null;
  alerts: string[];
  syncError: string | null;
  syncedAt: string | null;
  importedBy: string | null;
  createdAt: string;
}

export interface CjSyncRun {
  synced: number;
  failed: number;
  remaining: number;
  error: string | null;
  /** Send it back to continue the same run. */
  before: string;
}

export interface CjSubmission {
  id: string;
  createdAt: string;
  status: string;
  vendorOrderId: string | null;
  testMode: boolean;
  shipMethod: string;
  error: string | null;
  submittedBy: string | null;
  syncedAt: string | null;
  /** 1, 2… when CJ ships the order from several warehouses. */
  parcel: number;
  itemIds: string[];
  orderNumber?: string;
  orderAmount?: number | null;
  trackingNumber?: string;
  trackingUrl?: string;
  carrier?: string;
  trackingStatus?: string;
  notes?: string[];
}

export interface CjOrderRow {
  orderId: string;
  orderNumber: string;
  createdAt: string;
  status: string;
  paymentStatus: string | null;
  /** What the customer paid for: STANDARD or EXPRESS. */
  shippingMethod: string | null;
  total: number;
  recipient: string;
  shipTo: string;
  items: Array<{ id: string; productName: string; variantName: string | null; sku: string; quantity: number; imageUrl: string | null }>;
  /** The open CJ orders by parcel, else the last attempt. */
  submissions: CjSubmission[];
  /** Something in it is still to be sent to CJ. */
  unsent: boolean;
}
