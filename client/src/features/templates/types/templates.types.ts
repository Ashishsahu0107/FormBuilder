export interface FormTemplate {
  id: string;
  name: string;
  description?: string;
  category: string;
  isPublic?: boolean;
  isFeatured?: boolean;
  isFavorite?: boolean;
  usageCount?: number;
  schema: Record<string, unknown>;
}
