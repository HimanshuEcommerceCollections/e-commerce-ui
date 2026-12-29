import api from "@/lib/Axios";
import type { ApiResponse } from "@/types/api/common.types";
import type { DesignPlacement, DesignSummary, PersonalizeSpec, UploadedImage } from "@/types/api/personalize.types";

/** Print-on-demand personalization (public: guests personalize too). */
const personalizeService = {
  /** `productId` is the chosen variant: print sizes can differ between them. */
  spec: (parentId: string, productId?: string) =>
    api.get<ApiResponse<PersonalizeSpec>>(`/api/personalize/products/${parentId}`, { params: productId ? { productId } : undefined }),

  upload: (file: Blob, name = "design.png") => {
    const form = new FormData();
    form.append("file", file, name);
    return api.post<ApiResponse<UploadedImage>>("/api/personalize/uploads", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },

  /** Uploads a print PNG straight to storage, past the API's request size cap. Returns its URL. */
  uploadPrint: async (file: Blob, width: number, height: number): Promise<string> => {
    const start = (
      await api.post<ApiResponse<{ storageKey: string; pathname: string; clientToken: string }>>("/api/personalize/uploads/direct", {
        fileSizeBytes: file.size,
        width,
        height,
      })
    ).data.data!;
    const { put } = await import("@vercel/blob/client");
    await put(start.pathname, file, { access: "public", token: start.clientToken, contentType: "image/png" });
    const done = await api.post<ApiResponse<UploadedImage>>("/api/personalize/uploads/direct/complete", { storageKey: start.storageKey });
    return done.data.data!.url;
  },

  createDesign: (body: { parentProductId: string; productId?: string; printFileUrl: string; previewUrl: string; placement: DesignPlacement }) =>
    api.post<ApiResponse<DesignSummary>>("/api/personalize/designs", body),

  getDesign: (id: string) => api.get<ApiResponse<DesignSummary>>(`/api/personalize/designs/${id}`),
};

export default personalizeService;
