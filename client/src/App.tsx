import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/shared/api/queryClient";
import { AuthProvider, useAuth } from "@/features/auth/hooks/useAuth";
import { ErrorBoundary } from "@/shared/components/common/ErrorBoundary";
import { LoginPage } from "@/features/auth/pages/LoginPage";
import { RegisterPage } from "@/features/auth/pages/RegisterPage";
import { VerifyOtpPage } from "@/features/auth/pages/VerifyOtpPage";
import { ForgotPasswordPage } from "@/features/auth/pages/ForgotPasswordPage";

// Route-based code splitting
const DashboardPage = lazy(() =>
  import("@/features/dashboard/pages/DashboardPage").then((m) => ({
    default: m.DashboardPage,
  })),
);
const FormsManagementPage = lazy(() =>
  import("@/features/forms/pages/FormsManagementPage").then((m) => ({
    default: m.FormsManagementPage,
  })),
);
const ResponsesPage = lazy(() =>
  import("@/features/submissions/pages/ResponsesPage").then((m) => ({
    default: m.ResponsesPage,
  })),
);
const AnalyticsPage = lazy(() =>
  import("@/features/analytics/pages/AnalyticsPage").then((m) => ({
    default: m.AnalyticsPage,
  })),
);
const TemplatesPage = lazy(() =>
  import("@/features/templates/pages/TemplatesPage").then((m) => ({
    default: m.TemplatesPage,
  })),
);
const TeamPage = lazy(() =>
  import("@/features/team/pages/TeamPage").then((m) => ({
    default: m.TeamPage,
  })),
);
const SettingsPage = lazy(() =>
  import("@/features/settings/pages/SettingsPage").then((m) => ({
    default: m.SettingsPage,
  })),
);
const HelpSupportPage = lazy(() =>
  import("@/features/support/pages/HelpSupportPage").then((m) => ({
    default: m.HelpSupportPage,
  })),
);
const FormAccessAutomationPage = lazy(() =>
  import("@/features/access-automation/pages/FormAccessAutomationPage").then(
    (m) => ({
      default: m.FormAccessAutomationPage,
    }),
  ),
);
const BuilderPage = lazy(() =>
  import("@/features/form-builder/pages/BuilderPage").then((m) => ({
    default: m.BuilderPage,
  })),
);
const DesignPage = lazy(() =>
  import("@/features/form-builder/pages/DesignPage").then((m) => ({
    default: m.DesignPage,
  })),
);
const PreviewPage = lazy(() =>
  import("@/features/form-builder/preview/PreviewPage").then((m) => ({
    default: m.PreviewPage,
  })),
);
const PrintDesignerPage = lazy(() =>
  import("@/features/form-builder/pages/PrintDesignerPage").then((m) => ({
    default: m.PrintDesignerPage,
  })),
);
const SubmissionsPage = lazy(() =>
  import("@/features/submissions/pages/SubmissionsPage").then((m) => ({
    default: m.SubmissionsPage,
  })),
);
const SubmissionDetailPage = lazy(() =>
  import("@/features/submissions/pages/SubmissionDetailPage").then((m) => ({
    default: m.SubmissionDetailPage,
  })),
);
const PublicFormPage = lazy(() =>
  import("@/features/public/pages/PublicFormPage").then((m) => ({
    default: m.PublicFormPage,
  })),
);
const LandingPage = lazy(() =>
  import("@/features/public/pages/LandingPage").then((m) => ({
    default: m.LandingPage,
  })),
);
const DemoPage = lazy(() =>
  import("@/features/public/pages/DemoPage").then((m) => ({
    default: m.DemoPage,
  })),
);
const NotFoundPage = lazy(() =>
  import("@/features/public/pages/NotFoundPage").then((m) => ({
    default: m.NotFoundPage,
  })),
);

// Super Admin lazy chunks
const AdminOverviewPage = lazy(() =>
  import("@/features/admin/pages/AdminOverviewPage").then((m) => ({
    default: m.AdminOverviewPage,
  })),
);
const AdminUsersPage = lazy(() =>
  import("@/features/admin/pages/AdminUsersPage").then((m) => ({
    default: m.AdminUsersPage,
  })),
);
const AdminUserDetailPage = lazy(() =>
  import("@/features/admin/pages/AdminUserDetailPage").then((m) => ({
    default: m.AdminUserDetailPage,
  })),
);
const AdminWorkspacesPage = lazy(() =>
  import("@/features/admin/pages/AdminWorkspacesPage").then((m) => ({
    default: m.AdminWorkspacesPage,
  })),
);
const AdminFormsPage = lazy(() =>
  import("@/features/admin/pages/AdminFormsPage").then((m) => ({
    default: m.AdminFormsPage,
  })),
);
const AdminPlansPage = lazy(() =>
  import("@/features/admin/pages/AdminPlansPage").then((m) => ({
    default: m.AdminPlansPage,
  })),
);
const AdminSubscriptionsPage = lazy(() =>
  import("@/features/admin/pages/AdminSubscriptionsPage").then((m) => ({
    default: m.AdminSubscriptionsPage,
  })),
);
const AdminPaymentsPage = lazy(() =>
  import("@/features/admin/pages/AdminPaymentsPage").then((m) => ({
    default: m.AdminPaymentsPage,
  })),
);
const AdminRevenuePage = lazy(() =>
  import("@/features/admin/pages/AdminRevenuePage").then((m) => ({
    default: m.AdminRevenuePage,
  })),
);
const AdminTemplatesPage = lazy(() =>
  import("@/features/admin/pages/AdminTemplatesPage").then((m) => ({
    default: m.AdminTemplatesPage,
  })),
);
const AdminSupportPage = lazy(() =>
  import("@/features/admin/pages/AdminSupportPage").then((m) => ({
    default: m.AdminSupportPage,
  })),
);
const AdminAuditLogsPage = lazy(() =>
  import("@/features/admin/pages/AdminAuditLogsPage").then((m) => ({
    default: m.AdminAuditLogsPage,
  })),
);
const AdminSettingsPage = lazy(() =>
  import("@/features/admin/pages/AdminSettingsPage").then((m) => ({
    default: m.AdminSettingsPage,
  })),
);

function PageLoader() {
  return (
    <div className="flex h-screen items-center justify-center bg-gray-50">
      <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <PageLoader />;
  if (!user) return <Navigate to="/login" />;
  return <>{children}</>;
}

function GuestRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <PageLoader />;
  if (user) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

const ADMIN_ROLES = ["SUPER_ADMIN", "ADMIN", "SUPPORT_ADMIN", "FINANCE_ADMIN"];

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <PageLoader />;
  if (!user) return <Navigate to="/login" />;
  if (!ADMIN_ROLES.includes(user.role)) return <Navigate to="/" />;
  return <>{children}</>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <Toaster
            position="top-right"
            toastOptions={{ style: { background: "#333", color: "#fff" } }}
          />
          <BrowserRouter>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route
                  path="/login"
                  element={
                    <GuestRoute>
                      <LoginPage />
                    </GuestRoute>
                  }
                />
                <Route
                  path="/register"
                  element={
                    <GuestRoute>
                      <RegisterPage />
                    </GuestRoute>
                  }
                />
                <Route
                  path="/verify-otp"
                  element={
                    <GuestRoute>
                      <VerifyOtpPage />
                    </GuestRoute>
                  }
                />
                <Route path="/demo" element={<DemoPage />} />
                <Route
                  path="/forgot-password"
                  element={
                    <GuestRoute>
                      <ForgotPasswordPage />
                    </GuestRoute>
                  }
                />
                <Route path="/" element={<LandingPage />} />
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <DashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/overview"
                  element={
                    <ProtectedRoute>
                      <DashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/forms"
                  element={
                    <ProtectedRoute>
                      <FormsManagementPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/responses"
                  element={
                    <ProtectedRoute>
                      <ResponsesPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/analytics"
                  element={
                    <ProtectedRoute>
                      <AnalyticsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/templates"
                  element={
                    <ProtectedRoute>
                      <TemplatesPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/team"
                  element={
                    <ProtectedRoute>
                      <TeamPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/settings"
                  element={
                    <ProtectedRoute>
                      <SettingsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/help"
                  element={
                    <ProtectedRoute>
                      <HelpSupportPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/access-automation"
                  element={
                    <ProtectedRoute>
                      <FormAccessAutomationPage />
                    </ProtectedRoute>
                  }
                />
                {/* Super Admin Routes */}
                <Route
                  path="/admin"
                  element={
                    <AdminRoute>
                      <AdminOverviewPage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/users"
                  element={
                    <AdminRoute>
                      <AdminUsersPage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/users/:id"
                  element={
                    <AdminRoute>
                      <AdminUserDetailPage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/workspaces"
                  element={
                    <AdminRoute>
                      <AdminWorkspacesPage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/forms"
                  element={
                    <AdminRoute>
                      <AdminFormsPage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/plans"
                  element={
                    <AdminRoute>
                      <AdminPlansPage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/subscriptions"
                  element={
                    <AdminRoute>
                      <AdminSubscriptionsPage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/payments"
                  element={
                    <AdminRoute>
                      <AdminPaymentsPage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/revenue"
                  element={
                    <AdminRoute>
                      <AdminRevenuePage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/templates"
                  element={
                    <AdminRoute>
                      <AdminTemplatesPage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/support"
                  element={
                    <AdminRoute>
                      <AdminSupportPage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/audit-logs"
                  element={
                    <AdminRoute>
                      <AdminAuditLogsPage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/settings"
                  element={
                    <AdminRoute>
                      <AdminSettingsPage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/forms/:id/builder"
                  element={
                    <ProtectedRoute>
                      <BuilderPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/forms/:id/design"
                  element={
                    <ProtectedRoute>
                      <DesignPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/forms/:id/submissions"
                  element={
                    <ProtectedRoute>
                      <SubmissionsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/forms/:id/submissions/:subId"
                  element={
                    <ProtectedRoute>
                      <SubmissionDetailPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/forms/:id/preview"
                  element={
                    <ProtectedRoute>
                      <PreviewPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/forms/:id/print-designer"
                  element={
                    <ProtectedRoute>
                      <PrintDesignerPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="/forms/:slug" element={<PublicFormPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
