import api from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types/api.types";

export const publicService = {
  getForm: (
    slug: string,
    params: { qr?: string | null; sessionId: string; accessToken?: string },
  ) =>
    api.get<ApiResponse<any>>(
      `/public/forms/${slug}${params.qr ? `?qr=${encodeURIComponent(params.qr)}` : ""}`,
      {
        headers: {
          "x-analytics-session": params.sessionId,
          ...(params.accessToken
            ? { "x-form-access-token": params.accessToken }
            : {}),
        },
      },
    ),

  getDraft: (slug: string, draftToken: string) =>
    api.get<ApiResponse<{ values: Record<string, unknown>; currentStep?: number }>>(
      `/public/forms/${slug}/draft/${draftToken}`,
    ),

  verifyPassword: (slug: string, password: string) =>
    api.post<ApiResponse<{ accessToken: string }>>(
      `/public/forms/${slug}/verify-password`,
      { password },
    ),

  saveDraft: (
    slug: string,
    payload: {
      values: Record<string, unknown>;
      currentStep: number;
      token?: string;
    },
  ) =>
    api.post<ApiResponse<{ token: string }>>(
      `/public/forms/${slug}/draft`,
      payload,
    ),

  submitForm: (
    slug: string,
    payload: {
      values: Record<string, unknown>;
      captchaToken?: string;
      _hp_field?: string;
      draftToken?: string;
      sessionId: string;
      durationMs?: number;
    },
    accessToken?: string | null,
  ) =>
    api.post<ApiResponse<{ referenceNumber?: string }>>(
      `/public/forms/${slug}/submit`,
      payload,
      {
        headers: accessToken
          ? { "x-form-access-token": accessToken }
          : undefined,
      },
    ),
};
