import { useState, ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  Building2,
  FileText,
  CreditCard,
  Repeat,
  Receipt,
  TrendingUp,
  Layers,
  LifeBuoy,
  ShieldAlert,
  Settings,
  ArrowLeft,
  Menu,
  X,
  LogOut,
} from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { Badge } from "@/shared/components/ui/badge";

interface AdminLayoutProps {
  children: ReactNode;
  title: string;
}

export function AdminLayout({ children, title }: AdminLayoutProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { label: "Overview", to: "/admin", icon: LayoutDashboard, end: true },
    { label: "Users", to: "/admin/users", icon: Users },
    { label: "Workspaces", to: "/admin/workspaces", icon: Building2 },
    { label: "Forms", to: "/admin/forms", icon: FileText },
    { label: "Plans & Pricing", to: "/admin/plans", icon: CreditCard },
    { label: "Subscriptions", to: "/admin/subscriptions", icon: Repeat },
    { label: "Payments", to: "/admin/payments", icon: Receipt },
    { label: "Revenue", to: "/admin/revenue", icon: TrendingUp },
    { label: "Templates", to: "/admin/templates", icon: Layers },
    { label: "Support & Alerts", to: "/admin/support", icon: LifeBuoy },
    { label: "Audit Logs", to: "/admin/audit-logs", icon: ShieldAlert },
    { label: "Settings", to: "/admin/settings", icon: Settings },
  ];

  const renderSidebar = () => (
    <div className="flex flex-col h-full bg-slate-950 text-slate-300">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800 shrink-0">
        <div>
          <span className="font-bold text-white text-sm tracking-tight">
            Super Admin
          </span>
          <span className="block text-[10px] text-indigo-400 font-semibold uppercase">
            SaaS Control Center
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1 text-slate-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-3 border-b border-slate-800">
        <button
          type="button"
          onClick={() => navigate("/dashboard")}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to User Dashboard
        </button>
      </div>

      <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  isActive
                    ? "bg-indigo-600 text-white"
                    : "text-slate-400 hover:text-white hover:bg-slate-900"
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-white truncate">
            {user?.name}
          </p>
          <Badge
            variant="outline"
            className="text-[10px] text-indigo-300 border-indigo-700 mt-0.5"
          >
            {user?.role}
          </Badge>
        </div>
        <button
          type="button"
          onClick={logout}
          title="Logout"
          className="p-1.5 text-slate-400 hover:text-red-400"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30">
        {renderSidebar()}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] h-full z-10">
            {renderSidebar()}
          </aside>
        </div>
      )}

      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-gray-200 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-gray-500 hover:bg-gray-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-bold text-gray-900">{title}</h1>
          </div>
          <span className="text-xs text-gray-500 hidden sm:inline">
            Signed in as <strong>{user?.email}</strong>
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
