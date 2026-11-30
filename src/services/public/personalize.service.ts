import api from "@/lib/Axios";
import type { ApiResponse } from "@/types/api/common.types";
import type { DesignPlacement, DesignSummary, PersonalizeSpec, UploadedImage } from "@/types/api/personalize.types";

/** Print-on-demand personalization (public: guests personalize too). */
const personalizeService = {
  spec: (parentId: string) => api.get<ApiResponse<PersonalizeSpec>>(`/api/personalize/products/${parentId}`),

  upload: (file: Blob, name = "design.png") => {
    const form = new FormData();
    form.append("file", file, name);
    return api.post<ApiResponse<UploadedImage>>("/api/personalize/uploads", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },

  createDesign: (body: { parentProductId: string; printFileUrl: string; previewUrl: string; placement: DesignPlacement }) =>
    api.post<ApiResponse<DesignSummary>>("/api/personalize/designs", body),

  getDesign: (id: string) => api.get<ApiResponse<DesignSummary>>(`/api/personalize/designs/${id}`),
};

export default personalizeService;
