import api from "@/shared/api/client";

export const templatesService = {
  getAll: (params?: {
    category?: string;
    search?: string;
    favorite?: boolean;
  }) => api.get("/templates", { params }),
  create: (data: any) => api.post("/templates", data),
  update: (id: string, data: any) => api.patch(`/templates/${id}`, data),
  toggleFavorite: (id: string) => api.post(`/templates/${id}/favorite`),
  duplicate: (id: string) => api.post(`/templates/${id}/duplicate`),
  useTemplate: (id: string, title?: string) =>
    api.post(`/templates/${id}/use`, { title }),
  delete: (id: string) => api.delete(`/templates/${id}`),
};
