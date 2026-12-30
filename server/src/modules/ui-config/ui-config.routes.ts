import { Router, Response } from "express";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { hasPermission, type Permission } from "@/middleware/rbac.middleware";
import { sendSuccess } from "@/utils/response";

const router = Router();

const ALL_PERMISSIONS: Permission[] = [
  "admin:overview",
  "users:read",
  "users:manage",
  "workspaces:read",
  "workspaces:manage",
  "forms:read",
  "forms:manage",
  "plans:read",
  "plans:manage",
  "subscriptions:read",
  "subscriptions:manage",
  "payments:read",
  "payments:refund",
  "revenue:read",
  "templates:manage",
  "support:manage",
  "announcements:send",
  "audit:read",
  "settings:read",
  "settings:manage",
];

interface NavConfigItem {
  id: string;
  label: string;
  icon: string;
  route: string;
  order: number;
  end?: boolean;
  permission?: Permission;
  badge?: string;
}

const MAIN_NAV_ITEMS: NavConfigItem[] = [
  { id: "overview", label: "Overview", icon: "LayoutDashboard", route: "/dashboard", order: 1, end: true },
  { id: "forms", label: "My Forms", icon: "FileText", route: "/forms", order: 2 },
  { id: "responses", label: "Responses", icon: "Inbox", route: "/responses", order: 3 },
  { id: "analytics", label: "Analytics", icon: "BarChart3", route: "/analytics", order: 4 },
  { id: "templates", label: "Templates", icon: "Layers", route: "/templates", order: 5 },
  { id: "access-automation", label: "Form Access & Automation", icon: "QrCode", route: "/access-automation", order: 6 },
  { id: "audit-logs", label: "Audit Trail", icon: "ShieldCheck", route: "/audit-logs", order: 7 },
  { id: "team", label: "Team", icon: "Users", route: "/team", order: 8 },
  { id: "settings", label: "Settings", icon: "Settings", route: "/settings", order: 9 },
  { id: "help", label: "Help & Support", icon: "HelpCircle", route: "/help", order: 10 },
];

const ADMIN_NAV_ITEMS: NavConfigItem[] = [
  { id: "admin-overview", label: "Overview", icon: "LayoutDashboard", route: "/admin", order: 1, end: true, permission: "admin:overview" },
  { id: "admin-users", label: "Users", icon: "Users", route: "/admin/users", order: 2, permission: "users:read" },
  { id: "admin-workspaces", label: "Workspaces", icon: "Building2", route: "/admin/workspaces", order: 3, permission: "workspaces:read" },
  { id: "admin-forms", label: "Forms", icon: "FileText", route: "/admin/forms", order: 4, permission: "forms:read" },
  { id: "admin-plans", label: "Plans & Pricing", icon: "CreditCard", route: "/admin/plans", order: 5, permission: "plans:read" },
  { id: "admin-subscriptions", label: "Subscriptions", icon: "Repeat", route: "/admin/subscriptions", order: 6, permission: "subscriptions:read" },
  { id: "admin-payments", label: "Payments", icon: "Receipt", route: "/admin/payments", order: 7, permission: "payments:read" },
  { id: "admin-revenue", label: "Revenue", icon: "TrendingUp", route: "/admin/revenue", order: 8, permission: "revenue:read" },
  { id: "admin-templates", label: "Templates", icon: "Layers", route: "/admin/templates", order: 9, permission: "templates:manage" },
  { id: "admin-support", label: "Support & Alerts", icon: "LifeBuoy", route: "/admin/support", order: 10, permission: "support:manage" },
  { id: "admin-audit", label: "Audit Logs", icon: "ShieldAlert", route: "/admin/audit-logs", order: 11, permission: "audit:read" },
  { id: "admin-settings", label: "Settings", icon: "Settings", route: "/admin/settings", order: 12, permission: "settings:read" },
];

const FIELD_CATALOG = [
  { type: "text", label: "Short Text", category: "Basic", description: "Single line text input" },
  { type: "textarea", label: "Long Text", category: "Basic", description: "Multi-line paragraph input" },
  { type: "email", label: "Email", category: "Basic", description: "Email address with validation" },
  { type: "phone", label: "Phone", category: "Basic", description: "Phone number input" },
  { type: "number", label: "Number", category: "Basic", description: "Numeric input" },
  { type: "select", label: "Dropdown", category: "Choice", description: "Single select dropdown" },
  { type: "radio", label: "Single Choice", category: "Choice", description: "Radio button group" },
  { type: "checkbox", label: "Checkboxes", category: "Choice", description: "Multiple choice checkboxes" },
  { type: "yesno", label: "Yes / No", category: "Choice", description: "Binary choice toggle" },
  { type: "date", label: "Date", category: "Date & Time", description: "Calendar date picker" },
  { type: "datetime", label: "Date & Time", category: "Date & Time", description: "Date and time picker" },
  { type: "rating", label: "Rating", category: "Rating", description: "Star rating scale" },
  { type: "slider", label: "Slider", category: "Rating", description: "Numeric range slider" },
  { type: "file", label: "File Upload", category: "Media", description: "Document or file attachment" },
  { type: "image", label: "Image Upload", category: "Media", description: "Image upload / photo" },
  { type: "signature", label: "Signature", category: "Media", description: "Digital signature pad" },
  { type: "table", label: "Table", category: "Advanced", description: "Structured multi-column table" },
  { type: "repeater", label: "Repeater", category: "Advanced", description: "Repeatable row group" },
  { type: "heading", label: "Heading", category: "Layout", description: "Section heading text" },
  { type: "divider", label: "Divider", category: "Layout", description: "Horizontal separator line" },
];

// GET /api/ui-config
router.get("/", authenticate, (req: AuthRequest, res: Response) => {
  const role = req.user!.role;
  const permissions = ALL_PERMISSIONS.filter((p) => hasPermission(role, p));
  const isApprover = ["SUPER_ADMIN", "ADMIN", "APPROVER"].includes(role);
  const canAccessAdmin = hasPermission(role, "admin:overview");

  const navigation = MAIN_NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(role, item.permission),
  ).sort((a, b) => a.order - b.order);

  const adminNavigation = ADMIN_NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(role, item.permission),
  ).sort((a, b) => a.order - b.order);

  const capabilities = {
    canAccessAdmin,
    canCreateForm: role !== "VIEWER",
    canEditForm: role !== "VIEWER",
    canDeleteForm: role !== "VIEWER",
    canPublishForm: role !== "VIEWER",
    canApproveForm: isApprover,
    canExportData: role !== "VIEWER",
    canManageRetention: role === "SUPER_ADMIN" || role === "ADMIN",
    canManageWorkflows: role !== "VIEWER",
  };

  const statuses = {
    form: {
      DRAFT: {
        label: "Draft",
        badgeClass: "bg-gray-100 text-gray-700 border-gray-300",
        allowedTransitions: role !== "VIEWER" ? ["submit", "publish"] : [],
      },
      SUBMITTED: {
        label: "Submitted",
        badgeClass: "bg-sky-50 text-sky-700 border-sky-300",
        allowedTransitions: isApprover ? ["start_review", "approve", "reject"] : [],
      },
      UNDER_REVIEW: {
        label: "Under Review",
        badgeClass: "bg-amber-50 text-amber-700 border-amber-300",
        allowedTransitions: isApprover ? ["approve", "reject"] : [],
      },
      APPROVED: {
        label: "Approved",
        badgeClass: "bg-blue-50 text-blue-700 border-blue-300",
        allowedTransitions: role !== "VIEWER" ? ["publish"] : [],
      },
      REJECTED: {
        label: "Rejected",
        badgeClass: "bg-rose-50 text-rose-700 border-rose-300",
        allowedTransitions: role !== "VIEWER" ? ["submit"] : [],
      },
      PUBLISHED: {
        label: "Published",
        badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-300",
        allowedTransitions: role !== "VIEWER" ? ["activate", "archive"] : [],
      },
      ACTIVE: {
        label: "Active",
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-300",
        allowedTransitions: role !== "VIEWER" ? ["deactivate", "archive"] : [],
      },
      DEACTIVATED: {
        label: "Deactivated",
        badgeClass: "bg-orange-50 text-orange-700 border-orange-300",
        allowedTransitions: role !== "VIEWER" ? ["activate", "archive"] : [],
      },
      ARCHIVED: {
        label: "Archived",
        badgeClass: "bg-red-50 text-red-700 border-red-300",
        allowedTransitions: [],
      },
    },
    submission: {
      pending: { label: "Pending", badgeClass: "bg-amber-50 text-amber-700 border-amber-200" },
      reviewed: { label: "Reviewed", badgeClass: "bg-blue-50 text-blue-700 border-blue-200" },
      approved: { label: "Approved", badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200" },
      rejected: { label: "Rejected", badgeClass: "bg-red-50 text-red-700 border-red-200" },
    },
  };

  const tables = {
    forms: {
      columns: [
        { key: "title", label: "Form", sortable: true },
        { key: "status", label: "Status", sortable: false },
        { key: "responseCount", label: "Responses", sortable: false },
        { key: "views", label: "Views", sortable: true },
        { key: "updatedAt", label: "Updated", sortable: true },
      ],
      filterTabs: [
        { value: "ALL", label: "All Forms" },
        { value: "DRAFT", label: "Draft" },
        { value: "SUBMITTED", label: "Submitted" },
        { value: "UNDER_REVIEW", label: "Under Review" },
        { value: "APPROVED", label: "Approved" },
        { value: "REJECTED", label: "Rejected" },
        { value: "PUBLISHED", label: "Published" },
        { value: "ARCHIVED", label: "Archived" },
      ],
      toolbarActions: capabilities.canCreateForm
        ? [{ id: "create_form", label: "Create Form", variant: "default", icon: "Plus" }]
        : [],
    },
    auditLogs: {
      columns: [
        { key: "createdAt", label: "Timestamp", sortable: true },
        { key: "action", label: "Module & Action", sortable: false },
        { key: "description", label: "Description", sortable: false },
        { key: "actor", label: "Actor", sortable: false },
        { key: "status", label: "Status", sortable: false },
      ],
    },
  };

  return sendSuccess(res, {
    role,
    permissions,
    capabilities,
    navigation,
    adminNavigation,
    statuses,
    tables,
    fieldCatalog: FIELD_CATALOG,
  });
});

export default router;
