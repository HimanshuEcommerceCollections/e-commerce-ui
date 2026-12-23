import api from "@/lib/Axios";
import type { ApiResponse } from "@/types/api/common.types";
import type {
  CjCatalog,
  CjCatalogQuery,
  CjCategories,
  CjImportRequest,
  CjLink,
  CjOrderRow,
  CjProductDetail,
  CjParcel,
  CjShipOption,
  CjStatus,
  CjSubmission,
  CjSyncRun,
} from "@/types/api/cj.types";

const BASE = "/api/admin/vendors/cj";
const product = (id: string) => `${BASE}/catalog/${encodeURIComponent(id)}`;

/** Admin › Vendors › CJdropshipping. */
const cjService = {
  status: () => api.get<ApiResponse<CjStatus>>(`${BASE}/status`),
  categories: () => api.get<ApiResponse<CjCategories>>(`${BASE}/categories`),
  catalog: (params: CjCatalogQuery) => api.get<ApiResponse<CjCatalog>>(`${BASE}/catalog`, { params }),
  product: (id: string) => api.get<ApiResponse<CjProductDetail>>(product(id)),
  quote: (id: string, body: { vid: string; quantity: number; zip?: string }) =>
    api.post<ApiResponse<{ zip: string; quantity: number; options: CjShipOption[] }>>(`${product(id)}/shipping`, body),
  importProduct: (id: string, body: CjImportRequest) =>
    api.post<ApiResponse<{ parentId: string; name: string; variants: number }>>(`${product(id)}/import`, body),
  links: () => api.get<ApiResponse<CjLink[]>>(`${BASE}/products`),
  syncProduct: (id: string) =>
    api.post<ApiResponse<{ changes: { stock: number; cost: number; price: number }; alerts: string[] }>>(`${BASE}/products/${id}/sync`),
  /** As many products as fit in one request; call again with its `before` while `remaining` is above 0. */
  syncAll: (before?: string) => api.post<ApiResponse<CjSyncRun>>(`${BASE}/sync`, { before }),
  orders: () => api.get<ApiResponse<CjOrderRow[]>>(`${BASE}/orders`),
  shippingOptions: (orderId: string) => api.get<ApiResponse<{ parcels: CjParcel[] }>>(`${BASE}/orders/${orderId}/shipping`),
  submitOrder: (orderId: string, shipMethod?: string) =>
    api.post<ApiResponse<CjSubmission[]>>(`${BASE}/orders/${orderId}/submit`, { shipMethod }),
  submission: (id: string, action: "pay" | "refresh" | "cancel" | "shipment") =>
    api.post<ApiResponse<CjSubmission>>(`${BASE}/submissions/${id}/${action}`),
  setWebhooks: (body: { enabled: boolean; callbackUrl: string }) => api.post<ApiResponse<unknown>>(`${BASE}/webhooks`, body),
};

export default cjService;
