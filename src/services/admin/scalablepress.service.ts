import api from "@/lib/Axios";
import type { ApiResponse } from "@/types/api/common.types";
import type {
  ScalablePressCatalog,
  ScalablePressCatalogShow,
  ScalablePressImportRequest,
  ScalablePressLink,
  ScalablePressOrderRow,
  ScalablePressProductDetail,
  ScalablePressShipMethod,
  ScalablePressStatus,
  ScalablePressUnitQuote,
} from "@/types/api/scalablepress.types";

const BASE = "/api/admin/vendors/scalablepress";

/** Admin › Vendors › Scalable Press (print-on-demand). */
const scalablePressService = {
  status: () => api.get<ApiResponse<ScalablePressStatus>>(`${BASE}/status`),
  catalog: (params: { search?: string; category?: string; show?: ScalablePressCatalogShow } = {}) =>
    api.get<ApiResponse<ScalablePressCatalog>>(`${BASE}/catalog`, { params }),
  product: (id: string) => api.get<ApiResponse<ScalablePressProductDetail>>(`${BASE}/catalog/${encodeURIComponent(id)}`),
  quoteVariant: (id: string, body: { sku: string; printFileUrl?: string }, signal?: AbortSignal) =>
    api.post<ApiResponse<ScalablePressUnitQuote>>(`${BASE}/catalog/${encodeURIComponent(id)}/unit-quote`, body, { signal }),
  importProduct: (id: string, body: ScalablePressImportRequest) =>
    api.post<ApiResponse<{ parentId: string; name: string; variants: number }>>(`${BASE}/catalog/${encodeURIComponent(id)}/import`, body),
  links: () => api.get<ApiResponse<ScalablePressLink[]>>(`${BASE}/products`),
  updateLink: (id: string, body: { printFileUrl?: string; customizable?: boolean }) =>
    api.patch<ApiResponse<{ id: string; printFileUrl: string | null; customizable: boolean }>>(`${BASE}/products/${id}`, body),
  orders: () => api.get<ApiResponse<ScalablePressOrderRow[]>>(`${BASE}/orders`),
  submitOrder: (orderId: string, shipMethod: ScalablePressShipMethod) =>
    api.post<ApiResponse<{ id: string; vendorOrderId: string; status: string; testMode: boolean }>>(`${BASE}/orders/${orderId}/submit`, {
      shipMethod,
    }),
  refresh: (submissionId: string) =>
    api.post<ApiResponse<{ id: string; status: string; tracking: string[] }>>(`${BASE}/submissions/${submissionId}/refresh`),
};

export default scalablePressService;
