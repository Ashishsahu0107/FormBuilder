import { useEffect, useState, useCallback, useRef } from "react";
import { useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { publicService } from "../api/public.service";
import { FormRenderer } from "@/features/form-builder/components/FormRenderer";
import { mergeThemeConfig } from "@/features/form-builder/utils/themes";
import {
  buildBackgroundStyle,
  getFormWidthClass,
} from "@/features/form-builder/utils/theme-tokens";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Input } from "@/shared/components/ui/input";
import {
  cacheFormSchema,
  getCachedFormSchema,
  queueOfflineSubmission,
} from "@/features/offline-forms/utils/offlineStore";
import { useOfflineSync } from "@/features/offline-forms/hooks/useOfflineSync";
import type { FormSchema } from "@/features/form-builder/types/schema";
import type { FormThemeConfig } from "@/features/form-builder/types/theme";

export function PublicFormPage() {
  const searchParams = new URLSearchParams(window.location.search);
  const isEmbed = searchParams.get("embed") === "true";
  const draftTokenParam = searchParams.get("draft");
  const qrParam = searchParams.get("qr");
  const { isOnline, pendingCount, syncing, syncNow } = useOfflineSync();

  const { slug } = useParams<{ slug: string }>();
  const [schema, setSchema] = useState<FormSchema | null>(null);
  const [formMeta, setFormMeta] = useState<any>(null);
  const [themeConfig, setThemeConfig] = useState<FormThemeConfig | null>(null);
  const [referenceNumber, setReferenceNumber] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [draftInitialValues, setDraftInitialValues] = useState<
    Record<string, unknown> | undefined
  >(undefined);
  const [draftInitialStep, setDraftInitialStep] = useState<number>(0);
  const startedAtRef = useRef<number>(0);
  const sessionIdRef = useRef<string>("");

  useEffect(() => {
    startedAtRef.current = Date.now();
    if (!sessionIdRef.current) {
      sessionIdRef.current =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `session_${Date.now().toString(36)}`;
    }
  }, [slug]);

  const loadForm = useCallback(
    async (tokenOverride?: string) => {
      if (!slug) return;
      setLoading(true);
      setError("");
      try {
        const res = await publicService.getForm(slug, {
          qr: qrParam,
          sessionId: sessionIdRef.current,
          accessToken: tokenOverride,
        });
        const data: any = res.data.data;
        setSchema(data.schema);
        setFormMeta(data.form);
        const rawTheme =
          data.form?.themeConfig || data.schema?.settings?.themeConfig;
        const merged = mergeThemeConfig(rawTheme);
        setThemeConfig(merged);
        setNeedsPassword(false);

        await cacheFormSchema({
          slug,
          schema: data.schema,
          formMeta: data.form,
          themeConfig: merged,
          cachedAt: new Date().toISOString(),
        });

        if (draftTokenParam) {
          try {
            const draftRes = await publicService.getDraft(slug, draftTokenParam);
            setDraftInitialValues(draftRes.data.data.values);
            setDraftInitialStep(draftRes.data.data.currentStep || 0);
            toast.success("Restored your saved progress");
          } catch {
            toast.error("Saved draft link is invalid or expired");
          }
        }
      } catch (err: any) {
        if (!navigator.onLine || !err.response) {
          const cached = await getCachedFormSchema(slug);
          if (cached) {
            setSchema(cached.schema);
            setFormMeta(cached.formMeta);
            setThemeConfig(cached.themeConfig);
            toast("Loaded form from offline cache");
            setLoading(false);
            return;
          }
        }
        if (err.response?.data?.reason === "password_required") {
          setNeedsPassword(true);
        } else {
          setError(
            err.response?.data?.message ||
              (err.response?.status === 404
                ? "Form not found or is no longer active."
                : "An error occurred loading the form."),
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [slug, draftTokenParam, qrParam],
  );

  useEffect(() => {
    void Promise.resolve().then(() => loadForm());
  }, [loadForm]);

  const handleVerifyPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slug) return;
    try {
      const res = await publicService.verifyPassword(slug, passwordInput);
      const tok = res.data.data.accessToken;
      setAccessToken(tok);
      await loadForm(tok);
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Incorrect password");
    }
  };

  const handleSaveDraft = async (
    values: Record<string, unknown>,
    currentStep: number,
  ): Promise<string | null> => {
    if (!slug) return null;
    try {
      const res = await publicService.saveDraft(slug, {
        values,
        currentStep,
        token: draftTokenParam || undefined,
      });
      const tok = res.data.data.token;
      return `${window.location.origin}/forms/${slug}?draft=${tok}`;
    } catch {
      toast.error("Failed to save progress");
      return null;
    }
  };

  const handleSubmit = async (
    values: Record<string, unknown>,
    extra?: { captchaToken?: string; _hp_field?: string },
  ) => {
    if (!slug) return;
    if (!navigator.onLine) {
      const clientSubmissionId = `offline_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      await queueOfflineSubmission({
        clientSubmissionId,
        slug,
        formId: formMeta?.id,
        formTitle: formMeta?.title || schema?.title,
        values,
        status: "pending",
        retryCount: 0,
        createdAt: new Date().toISOString(),
      });
      setReferenceNumber(
        `OFFLINE-${clientSubmissionId.slice(-6).toUpperCase()}`,
      );
      toast.success("Saved offline! Will sync automatically when online.");
      return;
    }

    try {
      const res: any = await publicService.submitForm(
        slug,
        {
          values,
          captchaToken: extra?.captchaToken,
          _hp_field: extra?._hp_field,
          draftToken: draftTokenParam || undefined,
          sessionId: sessionIdRef.current,
          durationMs:
            startedAtRef.current > 0
              ? Math.max(0, Date.now() - startedAtRef.current)
              : undefined,
        },
        accessToken,
      );
      setReferenceNumber(res.data?.data?.referenceNumber || null);
      if (schema?.settings?.redirectUrl) {
        setTimeout(() => {
          window.location.href = schema.settings.redirectUrl!;
        }, 1200);
      }
    } catch (err: any) {
      toast.error(
        err.response?.data?.message ||
          "Failed to submit form. Please check your answers.",
      );
      throw err;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 py-10 px-4 flex justify-center">
        <div className="w-full max-w-2xl bg-white rounded-2xl border border-gray-200 shadow-xs p-8 space-y-6 h-fit">
          <div className="space-y-2 border-b border-gray-100 pb-4">
            <Skeleton className="h-7 w-64" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-10 w-full rounded-lg" />
            </div>
          ))}
          <Skeleton className="h-10 w-36 rounded-lg" />
        </div>
      </div>
    );
  }

  if (needsPassword) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
        <form
          onSubmit={handleVerifyPassword}
          className="bg-white p-8 rounded-xl shadow max-w-sm w-full border border-gray-200 space-y-4"
        >
          <h2 className="text-lg font-bold text-gray-900">
            Password Protected Form
          </h2>
          <p className="text-xs text-gray-500">
            Enter the password to access this form.
          </p>
          <Input
            type="password"
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
            placeholder="Enter password..."
            autoFocus
          />
          <Button type="submit" className="w-full">
            Unlock Form
          </Button>
        </form>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
        <div className="bg-white p-8 rounded-xl shadow max-w-md text-center border border-gray-200">
          <h2 className="text-xl font-bold text-gray-900 mb-2">Unavailable</h2>
          <p className="text-sm text-gray-500">{error}</p>
        </div>
      </div>
    );
  }
  if (!schema) return null;

  const theme = themeConfig || mergeThemeConfig(null);
  const bgStyle = isEmbed ? undefined : buildBackgroundStyle(theme);
  const widthClass = getFormWidthClass(theme.layout.formWidth);

  return (
    <div
      className={
        isEmbed
          ? "min-h-screen bg-transparent p-4"
          : "min-h-screen py-12 px-4 sm:px-6 lg:px-8 relative"
      }
      style={bgStyle}
    >
      {!isEmbed &&
        theme.branding.bgType === "image" &&
        theme.branding.overlayOpacity > 0 && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundColor: theme.branding.overlayColor,
              opacity: theme.branding.overlayOpacity,
            }}
          />
        )}

      <div
        className={`relative z-10 ${widthClass} ${
          theme.layout.contentAlign === "center" ? "mx-auto" : ""
        } rounded-xl overflow-hidden ${
          theme.layout.style === "minimal"
            ? "border border-gray-200"
            : "shadow-lg"
        }`}
        style={{ backgroundColor: theme.colors.surface }}
      >
        <div
          className="h-2"
          style={{ backgroundColor: theme.colors.primary }}
        />
        {(!isOnline || pendingCount > 0) && (
          <div
            className={`px-4 py-2 text-xs flex items-center justify-between gap-2 ${
              !isOnline
                ? "bg-amber-50 text-amber-800 border-b border-amber-200"
                : "bg-blue-50 text-blue-800 border-b border-blue-200"
            }`}
          >
            <span>
              {!isOnline
                ? "You are offline. Your submission will be saved locally and synced automatically when online."
                : `${pendingCount} offline submission(s) waiting to sync.`}
            </span>
            {isOnline && pendingCount > 0 && (
              <button
                type="button"
                disabled={syncing}
                onClick={() => syncNow()}
                className="px-2.5 py-1 rounded bg-blue-600 text-white font-medium hover:bg-blue-700 disabled:opacity-50"
              >
                {syncing ? "Syncing..." : "Sync Now"}
              </button>
            )}
          </div>
        )}
        <div className="p-6 sm:p-10">
          <FormRenderer
            schema={schema}
            themeConfig={theme}
            mode="public"
            saveAndContinueEnabled={!!formMeta?.saveAndContinue?.enabled}
            captchaEnabled={!!formMeta?.captchaEnabled}
            honeypotEnabled={formMeta?.honeypotEnabled ?? true}
            initialValues={draftInitialValues}
            initialStep={draftInitialStep}
            onSaveDraft={handleSaveDraft}
            onSubmit={handleSubmit}
          />
          {referenceNumber && (
            <div className="mt-4 text-center">
              <span className="inline-block px-3 py-1 bg-gray-100 border border-gray-200 rounded-full text-xs font-mono text-gray-700">
                Reference ID: {referenceNumber}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
