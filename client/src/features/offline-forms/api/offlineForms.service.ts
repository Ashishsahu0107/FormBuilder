import api from "@/shared/api/client";

export const offlineFormsService = {
  syncSubmission: (
    publicId: string,
    payload: { data: Record<string, unknown>; clientSubmissionId: string },
  ) => api.post(`/public/forms/${publicId}/submit`, payload),
};
