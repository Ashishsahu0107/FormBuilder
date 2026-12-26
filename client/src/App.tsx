import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "@/lib/auth/AuthContext";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { LoginPage } from "./app/auth/LoginPage";
import { RegisterPage } from "./app/auth/RegisterPage";
import { ForgotPasswordPage } from "./app/auth/ForgotPasswordPage";

// Route-based code splitting
const DashboardPage = lazy(() =>
  import("./app/dashboard/DashboardPage").then((m) => ({
    default: m.DashboardPage,
  })),
);
const FormsManagementPage = lazy(() =>
  import("./app/dashboard/FormsManagementPage").then((m) => ({
    default: m.FormsManagementPage,
  })),
);
const ResponsesPage = lazy(() =>
  import("./app/dashboard/ResponsesPage").then((m) => ({
    default: m.ResponsesPage,
  })),
);
const AnalyticsPage = lazy(() =>
  import("./app/dashboard/AnalyticsPage").then((m) => ({
    default: m.AnalyticsPage,
  })),
);
const TemplatesPage = lazy(() =>
  import("./app/dashboard/TemplatesPage").then((m) => ({
    default: m.TemplatesPage,
  })),
);
const TeamPage = lazy(() =>
  import("./app/dashboard/TeamPage").then((m) => ({ default: m.TeamPage })),
);
const SettingsPage = lazy(() =>
  import("./app/dashboard/SettingsPage").then((m) => ({
    default: m.SettingsPage,
  })),
);
const HelpSupportPage = lazy(() =>
  import("./app/dashboard/HelpSupportPage").then((m) => ({
    default: m.HelpSupportPage,
  })),
);
const FormAccessAutomationPage = lazy(() =>
  import("./app/dashboard/FormAccessAutomationPage").then((m) => ({
    default: m.FormAccessAutomationPage,
  })),
);
const BuilderPage = lazy(() =>
  import("./app/forms/BuilderPage").then((m) => ({ default: m.BuilderPage })),
);
const DesignPage = lazy(() =>
  import("./app/forms/DesignPage").then((m) => ({ default: m.DesignPage })),
);
const PreviewPage = lazy(() =>
  import("./app/forms/PreviewPage").then((m) => ({ default: m.PreviewPage })),
);
const PrintDesignerPage = lazy(() =>
  import("./app/forms/PrintDesignerPage").then((m) => ({
    default: m.PrintDesignerPage,
  })),
);
const SubmissionsPage = lazy(() =>
  import("./app/submissions/SubmissionsPage").then((m) => ({
    default: m.SubmissionsPage,
  })),
);
const SubmissionDetailPage = lazy(() =>
  import("./app/submissions/SubmissionDetailPage").then((m) => ({
    default: m.SubmissionDetailPage,
  })),
);
const PublicFormPage = lazy(() =>
  import("./app/public/PublicFormPage").then((m) => ({
    default: m.PublicFormPage,
  })),
);
const LandingPage = lazy(() =>
  import("./app/public/LandingPage").then((m) => ({
    default: m.LandingPage,
  })),
);
const DemoPage = lazy(() =>
  import("./app/public/DemoPage").then((m) => ({
    default: m.DemoPage,
  })),
);
const NotFoundPage = lazy(() =>
  import("./app/NotFoundPage").then((m) => ({
    default: m.NotFoundPage,
  })),
);
const TemplateEditorPage = lazy(() =>
  import("./app/template-editor/TemplateEditorPage").then((m) => ({
    default: m.TemplateEditorPage,
  })),
);

// Super Admin lazy chunks
const AdminOverviewPage = lazy(() =>
  import("./app/admin/AdminOverviewPage").then((m) => ({
    default: m.AdminOverviewPage,
  })),
);
const AdminUsersPage = lazy(() =>
  import("./app/admin/AdminUsersPage").then((m) => ({
    default: m.AdminUsersPage,
  })),
);
const AdminUserDetailPage = lazy(() =>
  import("./app/admin/AdminUserDetailPage").then((m) => ({
    default: m.AdminUserDetailPage,
  })),
);
const AdminWorkspacesPage = lazy(() =>
  import("./app/admin/AdminWorkspacesPage").then((m) => ({
    default: m.AdminWorkspacesPage,
  })),
);
const AdminFormsPage = lazy(() =>
  import("./app/admin/AdminFormsPage").then((m) => ({
    default: m.AdminFormsPage,
  })),
);
const AdminPlansPage = lazy(() =>
  import("./app/admin/AdminPlansPage").then((m) => ({
    default: m.AdminPlansPage,
  })),
);
const AdminSubscriptionsPage = lazy(() =>
  import("./app/admin/AdminSubscriptionsPage").then((m) => ({
    default: m.AdminSubscriptionsPage,
  })),
);
const AdminPaymentsPage = lazy(() =>
  import("./app/admin/AdminPaymentsPage").then((m) => ({
    default: m.AdminPaymentsPage,
  })),
);
const AdminRevenuePage = lazy(() =>
  import("./app/admin/AdminRevenuePage").then((m) => ({
    default: m.AdminRevenuePage,
  })),
);
const AdminTemplatesPage = lazy(() =>
  import("./app/admin/AdminTemplatesPage").then((m) => ({
    default: m.AdminTemplatesPage,
  })),
);
const AdminSupportPage = lazy(() =>
  import("./app/admin/AdminSupportPage").then((m) => ({
    default: m.AdminSupportPage,
  })),
);
const AdminAuditLogsPage = lazy(() =>
  import("./app/admin/AdminAuditLogsPage").then((m) => ({
    default: m.AdminAuditLogsPage,
  })),
);
const AdminSettingsPage = lazy(() =>
  import("./app/admin/AdminSettingsPage").then((m) => ({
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

function HomeRoute() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <PageLoader />;
  if (!user) return <LandingPage />;
  return <DashboardPage />;
}

const ADMIN_ROLES = ["SUPER_ADMIN", "ADMIN", "SUPPORT_ADMIN", "FINANCE_ADMIN"];

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <PageLoader />;
  if (!user) return <Navigate to="/login" />;
  if (!ADMIN_ROLES.includes(user.role)) return <Navigate to="/" />;
  return <>{children}</>;
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 60 * 1000,
      gcTime: 10 * 60 * 1000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    },
  },
});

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
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/demo" element={<DemoPage />} />
                <Route
                  path="/forgot-password"
                  element={<ForgotPasswordPage />}
                />
                <Route path="/" element={<HomeRoute />} />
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
                <Route
                  path="/template-editor"
                  element={
                    <ProtectedRoute>
                      <TemplateEditorPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/template-editor/:templateId"
                  element={
                    <ProtectedRoute>
                      <TemplateEditorPage />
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
