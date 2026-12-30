import { lazy } from "react";

export const DashboardPage = lazy(() =>
  import("@/features/dashboard/pages/DashboardPage").then((m) => ({
    default: m.DashboardPage,
  })),
);
export const FormsManagementPage = lazy(() =>
  import("@/features/forms/pages/FormsManagementPage").then((m) => ({
    default: m.FormsManagementPage,
  })),
);
export const ResponsesPage = lazy(() =>
  import("@/features/submissions/pages/ResponsesPage").then((m) => ({
    default: m.ResponsesPage,
  })),
);
export const AnalyticsPage = lazy(() =>
  import("@/features/analytics/pages/AnalyticsPage").then((m) => ({
    default: m.AnalyticsPage,
  })),
);
export const TemplatesPage = lazy(() =>
  import("@/features/templates/pages/TemplatesPage").then((m) => ({
    default: m.TemplatesPage,
  })),
);
export const TeamPage = lazy(() =>
  import("@/features/team/pages/TeamPage").then((m) => ({
    default: m.TeamPage,
  })),
);
export const SettingsPage = lazy(() =>
  import("@/features/settings/pages/SettingsPage").then((m) => ({
    default: m.SettingsPage,
  })),
);
export const HelpSupportPage = lazy(() =>
  import("@/features/support/pages/HelpSupportPage").then((m) => ({
    default: m.HelpSupportPage,
  })),
);
export const FormAccessAutomationPage = lazy(() =>
  import("@/features/access-automation/pages/FormAccessAutomationPage").then(
    (m) => ({
      default: m.FormAccessAutomationPage,
    }),
  ),
);
export const FormAutomationsPage = lazy(() =>
  import("@/features/automation/pages/FormAutomationsPage").then((m) => ({
    default: m.FormAutomationsPage,
  })),
);
export const AuditLogsPage = lazy(() =>
  import("@/features/audit-logs/pages/AuditLogsPage").then((m) => ({
    default: m.AuditLogsPage,
  })),
);
export const BuilderPage = lazy(() =>
  import("@/features/form-builder/pages/BuilderPage").then((m) => ({
    default: m.BuilderPage,
  })),
);
export const DesignPage = lazy(() =>
  import("@/features/form-builder/pages/DesignPage").then((m) => ({
    default: m.DesignPage,
  })),
);
export const PreviewPage = lazy(() =>
  import("@/features/form-builder/preview/PreviewPage").then((m) => ({
    default: m.PreviewPage,
  })),
);
export const PrintDesignerPage = lazy(() =>
  import("@/features/form-builder/pages/PrintDesignerPage").then((m) => ({
    default: m.PrintDesignerPage,
  })),
);
export const SubmissionsPage = lazy(() =>
  import("@/features/submissions/pages/SubmissionsPage").then((m) => ({
    default: m.SubmissionsPage,
  })),
);
export const SubmissionDetailPage = lazy(() =>
  import("@/features/submissions/pages/SubmissionDetailPage").then((m) => ({
    default: m.SubmissionDetailPage,
  })),
);
export const PublicFormPage = lazy(() =>
  import("@/features/public/pages/PublicFormPage").then((m) => ({
    default: m.PublicFormPage,
  })),
);
export const LandingPage = lazy(() =>
  import("@/features/public/pages/LandingPage").then((m) => ({
    default: m.LandingPage,
  })),
);
export const DemoPage = lazy(() =>
  import("@/features/public/pages/DemoPage").then((m) => ({
    default: m.DemoPage,
  })),
);
export const NotFoundPage = lazy(() =>
  import("@/features/public/pages/NotFoundPage").then((m) => ({
    default: m.NotFoundPage,
  })),
);

// Super Admin lazy chunks
export const AdminOverviewPage = lazy(() =>
  import("@/features/admin/pages/AdminOverviewPage").then((m) => ({
    default: m.AdminOverviewPage,
  })),
);
export const AdminUsersPage = lazy(() =>
  import("@/features/admin/pages/AdminUsersPage").then((m) => ({
    default: m.AdminUsersPage,
  })),
);
export const AdminUserDetailPage = lazy(() =>
  import("@/features/admin/pages/AdminUserDetailPage").then((m) => ({
    default: m.AdminUserDetailPage,
  })),
);
export const AdminWorkspacesPage = lazy(() =>
  import("@/features/admin/pages/AdminWorkspacesPage").then((m) => ({
    default: m.AdminWorkspacesPage,
  })),
);
export const AdminFormsPage = lazy(() =>
  import("@/features/admin/pages/AdminFormsPage").then((m) => ({
    default: m.AdminFormsPage,
  })),
);
export const AdminPlansPage = lazy(() =>
  import("@/features/admin/pages/AdminPlansPage").then((m) => ({
    default: m.AdminPlansPage,
  })),
);
export const AdminSubscriptionsPage = lazy(() =>
  import("@/features/admin/pages/AdminSubscriptionsPage").then((m) => ({
    default: m.AdminSubscriptionsPage,
  })),
);
export const AdminPaymentsPage = lazy(() =>
  import("@/features/admin/pages/AdminPaymentsPage").then((m) => ({
    default: m.AdminPaymentsPage,
  })),
);
export const AdminRevenuePage = lazy(() =>
  import("@/features/admin/pages/AdminRevenuePage").then((m) => ({
    default: m.AdminRevenuePage,
  })),
);
export const AdminTemplatesPage = lazy(() =>
  import("@/features/admin/pages/AdminTemplatesPage").then((m) => ({
    default: m.AdminTemplatesPage,
  })),
);
export const AdminSupportPage = lazy(() =>
  import("@/features/admin/pages/AdminSupportPage").then((m) => ({
    default: m.AdminSupportPage,
  })),
);
export const AdminAuditLogsPage = lazy(() =>
  import("@/features/admin/pages/AdminAuditLogsPage").then((m) => ({
    default: m.AdminAuditLogsPage,
  })),
);
export const AdminSettingsPage = lazy(() =>
  import("@/features/admin/pages/AdminSettingsPage").then((m) => ({
    default: m.AdminSettingsPage,
  })),
);
