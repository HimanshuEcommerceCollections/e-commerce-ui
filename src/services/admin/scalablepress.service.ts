import api from "@/lib/Axios";
import type { ApiResponse } from "@/types/api/common.types";
import type {
  ScalablePressCatalog,
  ScalablePressCatalogShow,
  ScalablePressCatalogRow,
  ScalablePressImportReadiness,
  ScalablePressImportRequest,
  ScalablePressLink,
  ScalablePressPersonalization,
  ScalablePressQuotedPrice,
  ScalablePressOrderRow,
  ScalablePressProductDetail,
  ScalablePressShipMethod,
  ScalablePressStatus,
  ScalablePressUnitQuote,
  PrintChoice,
} from "@/types/api/scalablepress.types";

const BASE = "/api/admin/vendors/scalablepress";

type Filters = { search?: string; category?: string; show?: ScalablePressCatalogShow };
type StockProgress = { checked: number; candidates: number; unverified: number; product?: ScalablePressCatalogRow };

// The final line is the regular catalog envelope. A non-streaming API can still
// return that envelope alone, so the UI can roll out independently.
async function stockPage(
  params: Filters & { stockOffset: number },
  signal: AbortSignal,
  onProgress: (event: StockProgress) => void,
) {
  const response = await api.get<ReadableStream<Uint8Array>>(`${BASE}/catalog`, {
    params: { ...params, stream: 1 }, signal, adapter: "fetch", responseType: "stream",
  });
  const reader = response.data.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let page: ScalablePressCatalog | undefined;
  try {
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split("\n");
      buffer = done ? "" : lines.pop()!;
      for (const line of lines) {
        if (!line.trim()) continue;
        const event: { progress?: StockProgress; data?: ScalablePressCatalog } = JSON.parse(line);
        if (event.progress) onProgress(event.progress);
        if (event.data) page = event.data;
      }
      if (done) break;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  if (!page?.stockScan) throw new Error("The stock check was interrupted. Retry to finish scanning.");
  return { ...page, stockScan: page.stockScan };
}

/** Admin › Vendors › Scalable Press (print-on-demand). */
const scalablePressService = {
  status: () => api.get<ApiResponse<ScalablePressStatus>>(`${BASE}/status`),
  stockPage,
  catalog: (params: Filters & { stockOffset?: number } = {}, signal?: AbortSignal) =>
    api.get<ApiResponse<ScalablePressCatalog>>(`${BASE}/catalog`, { params, signal }),
  product: (id: string) => api.get<ApiResponse<ScalablePressProductDetail>>(`${BASE}/catalog/${encodeURIComponent(id)}`),
  importReadiness: (id: string, signal: AbortSignal) =>
    api.post<ApiResponse<ScalablePressImportReadiness>>(`${BASE}/catalog/${encodeURIComponent(id)}/import-readiness`, undefined, { signal }),
  quoteVariant: (id: string, body: PrintChoice & { sku: string; printFileUrl?: string }, signal?: AbortSignal) =>
    api.post<ApiResponse<ScalablePressUnitQuote>>(`${BASE}/catalog/${encodeURIComponent(id)}/unit-quote`, body, { signal }),
  importProduct: (id: string, body: ScalablePressImportRequest) =>
    api.post<ApiResponse<{ parentId: string; name: string; variants: number }>>(`${BASE}/catalog/${encodeURIComponent(id)}/import`, body, { timeout: 120_000 }),
  links: () => api.get<ApiResponse<ScalablePressLink[]>>(`${BASE}/products`),
  updateLink: (id: string, body: { printFileUrl?: string; personalization?: ScalablePressPersonalization;
    screenQuote?: ScalablePressQuotedPrice & { ink: "black" | "white" } }) =>
    api.patch<ApiResponse<Pick<ScalablePressLink, "id" | "printFileUrl" | "customizable" | "personalization">>>(`${BASE}/products/${id}`, body),
  orders: () => api.get<ApiResponse<ScalablePressOrderRow[]>>(`${BASE}/orders`),
  submitOrder: (orderId: string, shipMethod: ScalablePressShipMethod) =>
    api.post<ApiResponse<{ id: string; vendorOrderId: string; status: string; testMode: boolean }>>(`${BASE}/orders/${orderId}/submit`, {
      shipMethod,
    }),
  refresh: (submissionId: string) =>
    api.post<ApiResponse<{ id: string; status: string; tracking: string[] }>>(`${BASE}/submissions/${submissionId}/refresh`),
};

export default scalablePressService;
