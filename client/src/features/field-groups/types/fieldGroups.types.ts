import type { FormField } from "@/features/form-builder/types/schema";

export interface FieldGroup {
  id: string;
  name: string;
  description?: string;
  fields: FormField[];
  usageCount: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateFieldGroupInput {
  name: string;
  description?: string;
  fields: FormField[];
}

export interface UpdateFieldGroupInput {
  name?: string;
  description?: string;
  fields?: FormField[];
}
