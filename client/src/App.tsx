import { Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/shared/api/queryClient";
import { AuthProvider } from "@/features/auth/hooks/useAuth";
import { ErrorBoundary } from "@/shared/components/common/ErrorBoundary";
import { DynamicPermissionGuard } from "@/shared/components/dynamic";
import { LoginPage } from "@/features/auth/pages/LoginPage";
import { RegisterPage } from "@/features/auth/pages/RegisterPage";
import { VerifyOtpPage } from "@/features/auth/pages/VerifyOtpPage";
import { ForgotPasswordPage } from "@/features/auth/pages/ForgotPasswordPage";
import {
  AdminRoute,
  GuestRoute,
  PageLoader,
  ProtectedRoute,
} from "@/routes/RouteGuards";
import {
  AdminAuditLogsPage,
  AdminFormsPage,
  AdminOverviewPage,
  AdminPaymentsPage,
  AdminPlansPage,
  AdminRevenuePage,
  AdminSettingsPage,
  AdminSubscriptionsPage,
  AdminSupportPage,
  AdminTemplatesPage,
  AdminUserDetailPage,
  AdminUsersPage,
  AdminWorkspacesPage,
  AnalyticsPage,
  AuditLogsPage,
  BuilderPage,
  DashboardPage,
  DemoPage,
  DesignPage,
  FormAccessAutomationPage,
  FormAutomationsPage,
  FormsManagementPage,
  HelpSupportPage,
  LandingPage,
  NotFoundPage,
  PreviewPage,
  PrintDesignerPage,
  PublicFormPage,
  ResponsesPage,
  SettingsPage,
  SubmissionDetailPage,
  SubmissionsPage,
  TeamPage,
  TemplatesPage,
} from "@/routes/lazyPages";
import { DashboardSkeleton } from "@/features/dashboard/components/DashboardSkeleton";
import { FormsManagementSkeleton } from "@/features/forms/components/FormsManagementSkeleton";
import { FormBuilderSkeleton } from "@/features/form-builder/components/FormBuilderSkeleton";
import { FormDesignerSkeleton } from "@/features/form-builder/components/FormDesignerSkeleton";
import { PrintDesignerSkeleton } from "@/features/form-builder/components/PrintDesignerSkeleton";
import {
  ResponsesSkeleton,
  SubmissionDetailSkeleton,
  SubmissionsSkeleton,
} from "@/features/submissions/components/SubmissionsSkeleton";
import { AnalyticsSkeleton } from "@/features/analytics/components/AnalyticsSkeleton";
import { TemplatesSkeleton } from "@/features/templates/components/TemplatesSkeleton";
import { SettingsSkeleton } from "@/features/settings/components/SettingsSkeleton";
import { AccessAutomationSkeleton } from "@/features/access-automation/components/AccessAutomationSkeleton";
import {
  AdminOverviewSkeleton,
  AdminSettingsSkeleton,
  AdminTableSkeleton,
  AdminUserDetailSkeleton,
} from "@/features/admin/components/AdminSkeleton";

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
                      <Suspense fallback={<div className="p-6"><DashboardSkeleton /></div>}>
                        <DashboardPage />
                      </Suspense>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/overview"
                  element={
                    <ProtectedRoute>
                      <Suspense fallback={<div className="p-6"><DashboardSkeleton /></div>}>
                        <DashboardPage />
                      </Suspense>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/forms"
                  element={
                    <ProtectedRoute>
                      <Suspense fallback={<div className="p-6"><FormsManagementSkeleton /></div>}>
                        <FormsManagementPage />
                      </Suspense>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/responses"
                  element={
                    <ProtectedRoute>
                      <Suspense fallback={<div className="p-6"><ResponsesSkeleton /></div>}>
                        <ResponsesPage />
                      </Suspense>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/analytics"
                  element={
                    <ProtectedRoute>
                      <Suspense fallback={<div className="p-6"><AnalyticsSkeleton /></div>}>
                        <AnalyticsPage />
                      </Suspense>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/templates"
                  element={
                    <ProtectedRoute>
                      <Suspense fallback={<div className="p-6"><TemplatesSkeleton /></div>}>
                        <TemplatesPage />
                      </Suspense>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/team"
                  element={
                    <ProtectedRoute>
                      <Suspense fallback={<div className="p-6"><SettingsSkeleton /></div>}>
                        <TeamPage />
                      </Suspense>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/settings"
                  element={
                    <ProtectedRoute>
                      <Suspense fallback={<div className="p-6"><SettingsSkeleton /></div>}>
                        <SettingsPage />
                      </Suspense>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/audit-logs"
                  element={
                    <ProtectedRoute>
                      <Suspense fallback={<div className="p-6"><SettingsSkeleton /></div>}>
                        <AuditLogsPage />
                      </Suspense>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/help"
                  element={
                    <ProtectedRoute>
                      <Suspense fallback={<div className="p-6"><SettingsSkeleton /></div>}>
                        <HelpSupportPage />
                      </Suspense>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/access-automation"
                  element={
                    <ProtectedRoute>
                      <Suspense fallback={<div className="p-6"><AccessAutomationSkeleton /></div>}>
                        <FormAccessAutomationPage />
                      </Suspense>
                    </ProtectedRoute>
                  }
                />
                {/* Super Admin Routes */}
                <Route
                  path="/admin"
                  element={
                    <AdminRoute>
                      <Suspense fallback={<div className="p-6"><AdminOverviewSkeleton /></div>}>
                        <AdminOverviewPage />
                      </Suspense>
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/users"
                  element={
                    <AdminRoute>
                      <Suspense fallback={<div className="p-6"><AdminTableSkeleton /></div>}>
                        <AdminUsersPage />
                      </Suspense>
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/users/:id"
                  element={
                    <AdminRoute>
                      <Suspense fallback={<div className="p-6"><AdminUserDetailSkeleton /></div>}>
                        <AdminUserDetailPage />
                      </Suspense>
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/workspaces"
                  element={
                    <AdminRoute>
                      <Suspense fallback={<div className="p-6"><AdminTableSkeleton /></div>}>
                        <AdminWorkspacesPage />
                      </Suspense>
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/forms"
                  element={
                    <AdminRoute>
                      <Suspense fallback={<div className="p-6"><AdminTableSkeleton /></div>}>
                        <AdminFormsPage />
                      </Suspense>
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/plans"
                  element={
                    <AdminRoute>
                      <Suspense fallback={<div className="p-6"><AdminOverviewSkeleton /></div>}>
                        <AdminPlansPage />
                      </Suspense>
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/subscriptions"
                  element={
                    <AdminRoute>
                      <Suspense fallback={<div className="p-6"><AdminTableSkeleton /></div>}>
                        <AdminSubscriptionsPage />
                      </Suspense>
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/payments"
                  element={
                    <AdminRoute>
                      <Suspense fallback={<div className="p-6"><AdminTableSkeleton /></div>}>
                        <AdminPaymentsPage />
                      </Suspense>
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/revenue"
                  element={
                    <AdminRoute>
                      <Suspense fallback={<div className="p-6"><AdminOverviewSkeleton /></div>}>
                        <AdminRevenuePage />
                      </Suspense>
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/templates"
                  element={
                    <AdminRoute>
                      <Suspense fallback={<div className="p-6"><AdminTableSkeleton /></div>}>
                        <AdminTemplatesPage />
                      </Suspense>
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/support"
                  element={
                    <AdminRoute>
                      <Suspense fallback={<div className="p-6"><AdminTableSkeleton /></div>}>
                        <AdminSupportPage />
                      </Suspense>
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/audit-logs"
                  element={
                    <AdminRoute>
                      <Suspense fallback={<div className="p-6"><AdminTableSkeleton /></div>}>
                        <AdminAuditLogsPage />
                      </Suspense>
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/settings"
                  element={
                    <AdminRoute>
                      <Suspense fallback={<div className="p-6"><AdminSettingsSkeleton /></div>}>
                        <AdminSettingsPage />
                      </Suspense>
                    </AdminRoute>
                  }
                />
                <Route
                  path="/forms/:id/builder"
                  element={
                    <ProtectedRoute>
                      <Suspense fallback={<FormBuilderSkeleton />}>
                        <BuilderPage />
                      </Suspense>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/forms/:id/design"
                  element={
                    <ProtectedRoute>
                      <Suspense fallback={<FormDesignerSkeleton />}>
                        <DesignPage />
                      </Suspense>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/forms/:id/automations"
                  element={
                    <ProtectedRoute>
                      <Suspense fallback={<AccessAutomationSkeleton />}>
                        <FormAutomationsPage />
                      </Suspense>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/forms/:id/submissions"
                  element={
                    <ProtectedRoute>
                      <Suspense fallback={<div className="p-6"><SubmissionsSkeleton /></div>}>
                        <SubmissionsPage />
                      </Suspense>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/forms/:id/submissions/:subId"
                  element={
                    <ProtectedRoute>
                      <Suspense fallback={<SubmissionDetailSkeleton />}>
                        <SubmissionDetailPage />
                      </Suspense>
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
                      <Suspense fallback={<PrintDesignerSkeleton />}>
                        <PrintDesignerPage />
                      </Suspense>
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
