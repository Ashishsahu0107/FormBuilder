import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Zap } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { useFormQuery } from "@/features/form-builder/hooks/useFormQuery";
import type { FormField } from "@/features/form-builder/types/schema";
import { AutomationsWorkspace } from "../components/AutomationsModal";

export function FormAutomationsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: form, isLoading, isError } = useFormQuery(id);

  const ver =
    form?.currentVersion ||
    (form && typeof form.currentVersionId === "object"
      ? (form.currentVersionId as any)
      : null);
  const fields: FormField[] = (ver?.schema?.sections || []).flatMap(
    (s: any) => s.fields || [],
  );

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <div className="h-14 bg-white border-b border-gray-200 px-6 flex items-center gap-3">
          <Skeleton className="h-8 w-8 rounded-lg" />
          <Skeleton className="h-5 w-64" />
        </div>
        <div className="p-6 max-w-7xl w-full mx-auto space-y-4">
          <Skeleton className="h-10 w-96 rounded-lg" />
          <Skeleton className="h-[460px] w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (isError || !form) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center gap-3 text-sm text-gray-600">
        <p className="text-red-600 font-medium">
          Failed to load form automations.
        </p>
        <Button variant="outline" size="sm" onClick={() => navigate("/forms")}>
          Back to My Forms
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="h-14 bg-white border-b border-gray-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0 sticky top-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(`/forms/${form.id}/builder`)}
            title="Back to Form Builder"
            className="shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shrink-0">
              <Zap className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <h1 className="text-sm font-bold text-gray-900 truncate">
                Workflows, Automations, Webhooks &amp; Access Control
              </h1>
              <p className="text-[11px] text-gray-500 truncate">
                {form.title}
              </p>
            </div>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate(`/forms/${form.id}/builder`)}
          className="text-xs shrink-0"
        >
          Back to Builder
        </Button>
      </header>

      <main className="flex-1 flex flex-col min-h-0">
        <AutomationsWorkspace
          formId={form.id}
          fields={fields}
          initialForm={form}
        />
      </main>
    </div>
  );
}
