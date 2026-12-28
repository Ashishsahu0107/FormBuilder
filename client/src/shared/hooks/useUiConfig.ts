import { useQuery } from "@tanstack/react-query";
import api from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types/api.types";
import { useAuth } from "@/features/auth/hooks/useAuth";

export interface DynamicNavItem {
  id: string;
  label: string;
  icon: string;
  route: string;
  order: number;
  end?: boolean;
  permission?: string;
  badge?: string;
}

export interface DynamicStatusMeta {
  label: string;
  badgeClass: string;
  allowedTransitions?: string[];
}

export interface DynamicTableColumn {
  key: string;
  label: string;
  sortable?: boolean;
}

export interface DynamicActionConfig {
  id: string;
  label: string;
  variant?: "default" | "outline" | "ghost" | "destructive";
  icon?: string;
  disabled?: boolean;
}

export interface UiConfigData {
  role: string;
  permissions: string[];
  capabilities: {
    canAccessAdmin: boolean;
    canCreateForm: boolean;
    canEditForm: boolean;
    canDeleteForm: boolean;
    canPublishForm: boolean;
    canApproveForm: boolean;
    canExportData: boolean;
    canManageRetention: boolean;
    canManageWorkflows: boolean;
  };
  navigation: DynamicNavItem[];
  adminNavigation: DynamicNavItem[];
  statuses: {
    form: Record<string, DynamicStatusMeta>;
    submission: Record<string, DynamicStatusMeta>;
  };
  tables: {
    forms: {
      columns: DynamicTableColumn[];
      filterTabs: { value: string; label: string }[];
      toolbarActions: DynamicActionConfig[];
    };
    auditLogs: {
      columns: DynamicTableColumn[];
    };
  };
  fieldCatalog: {
    type: string;
    label: string;
    category: string;
    description: string;
  }[];
}

export function useUiConfig() {
  const { user } = useAuth();

  const query = useQuery({
    queryKey: ["ui-config", user?.id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<UiConfigData>>("/ui-config");
      return res.data.data;
    },
    enabled: Boolean(user?.id),
    staleTime: 5 * 60 * 1000,
  });

  const config = query.data;

  const hasPermission = (perm: string): boolean => {
    if (!config) return false;
    return config.permissions.includes(perm);
  };

  const can = (
    cap: keyof UiConfigData["capabilities"],
  ): boolean => {
    if (!config) return false;
    return Boolean(config.capabilities[cap]);
  };

  const getFormStatusMeta = (status: string): DynamicStatusMeta => {
    return (
      config?.statuses?.form?.[status] || {
        label: status,
        badgeClass: "bg-gray-100 text-gray-700 border-gray-200",
        allowedTransitions: [],
      }
    );
  };

  return {
    config,
    isLoading: query.isLoading,
    isError: query.isError,
    navigation: config?.navigation || [],
    adminNavigation: config?.adminNavigation || [],
    capabilities: config?.capabilities,
    statuses: config?.statuses,
    tables: config?.tables,
    fieldCatalog: config?.fieldCatalog || [],
    hasPermission,
    can,
    getFormStatusMeta,
  };
}
