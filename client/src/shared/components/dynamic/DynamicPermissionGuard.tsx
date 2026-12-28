import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import {
  useUiConfig,
  type UiConfigData,
} from "@/shared/hooks/useUiConfig";

interface DynamicPermissionGuardProps {
  permission?: string;
  capability?: keyof UiConfigData["capabilities"];
  redirectTo?: string;
  fallback?: ReactNode;
  children: ReactNode;
}

export function DynamicPermissionGuard({
  permission,
  capability,
  redirectTo,
  fallback = null,
  children,
}: DynamicPermissionGuardProps) {
  const { isLoading, hasPermission, can } = useUiConfig();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const allowed =
    (!permission || hasPermission(permission)) &&
    (!capability || can(capability));

  if (!allowed) {
    if (redirectTo) return <Navigate to={redirectTo} replace />;
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
