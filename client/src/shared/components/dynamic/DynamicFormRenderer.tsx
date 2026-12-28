import { FormRenderer } from "@/features/form-builder/components/FormRenderer";
import type { FormSchema } from "@/features/form-builder/types/schema";

interface DynamicFormRendererProps {
  schema: FormSchema;
  mode?: "preview" | "public" | "canvas";
  onSubmit?: (values: Record<string, unknown>) => Promise<void>;
}

export function DynamicFormRenderer({
  schema,
  mode = "public",
  onSubmit,
}: DynamicFormRendererProps) {
  return <FormRenderer schema={schema} mode={mode} onSubmit={onSubmit} />;
}
