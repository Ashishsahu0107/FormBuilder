import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { themesService } from "@/features/form-builder/services/themes.service";
import { FormDesigner } from "@/features/form-builder/components/designer/FormDesigner";
import {
  useFormQuery,
  formQueryKey,
} from "@/features/form-builder/hooks/useFormQuery";
import type { Form } from "@/features/form-builder/types/schema";
import type { FormThemeConfig } from "@/features/form-builder/types/theme";

export function DesignPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: form, isLoading: loading, isError } = useFormQuery(id);

  const { data: themesRes } = useQuery({
    queryKey: ["custom-themes"],
    queryFn: () => themesService.getAll(),
    staleTime: 5 * 60 * 1000,
  });

  const customThemes = themesRes?.data.data || [];

  const handleSaveTheme = async (themeConfig: FormThemeConfig) => {
    if (!id) return;
    await themesService.updateFormTheme(id, themeConfig);
    queryClient.setQueryData<Form | undefined>(formQueryKey(id), (prev) =>
      prev ? { ...prev, themeConfig: themeConfig as any } : prev,
    );
  };

  const handleResetTheme = async () => {
    if (!id) return;
    await themesService.resetFormTheme(id);
    queryClient.invalidateQueries({ queryKey: formQueryKey(id) });
  };

  const handleSaveCustomTheme = async (
    name: string,
    config: FormThemeConfig,
  ) => {
    await themesService.create(name, config);
    queryClient.invalidateQueries({ queryKey: ["custom-themes"] });
    toast.success(`Saved "${name}" to custom themes`);
  };

  const handleDeleteCustomTheme = async (themeId: string) => {
    await themesService.delete(themeId);
    queryClient.invalidateQueries({ queryKey: ["custom-themes"] });
    toast.success("Custom theme deleted");
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center text-sm text-gray-500">
        Loading designer...
      </div>
    );
  }

  if (isError || !form || !form.currentVersion) {
    return (
      <div className="flex h-screen items-center justify-center text-sm text-red-500">
        {isError ? "Failed to load form" : "Form not found"}
      </div>
    );
  }

  const initialTheme =
    (form.themeConfig as Partial<FormThemeConfig>) ||
    (form.currentVersion.schema?.settings
      ?.themeConfig as Partial<FormThemeConfig>) ||
    null;

  return (
    <FormDesigner
      formTitle={form.title}
      schema={form.currentVersion.schema}
      initialTheme={initialTheme}
      customThemes={customThemes}
      onSaveTheme={handleSaveTheme}
      onResetTheme={handleResetTheme}
      onSaveCustomTheme={handleSaveCustomTheme}
      onDeleteCustomTheme={handleDeleteCustomTheme}
      onBack={() => navigate(`/forms/${form.id}/builder`)}
    />
  );
}
