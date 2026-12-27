import type {
  Form,
  FormSchema,
  FormStatus,
} from "@/features/form-builder/types/schema";

export type { Form, FormSchema, FormStatus };

export interface FormListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface CreateFormRequest {
  title: string;
  description?: string;
  category?: string;
}

export interface UpdateFormRequest {
  title?: string;
  description?: string;
  category?: string;
  tags?: string[];
}
