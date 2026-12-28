import { useState, ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Menu, X, LogOut } from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useUiConfig } from "@/shared/hooks/useUiConfig";
import { DynamicSidebar } from "@/shared/components/dynamic";
import { Badge } from "@/shared/components/ui/badge";

interface AdminLayoutProps {
  children: ReactNode;
  title: string;
}

export function AdminLayout({ children, title }: AdminLayoutProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { adminNavigation, isLoading: uiLoading } = useUiConfig();

  const renderSidebar = () => (
    <DynamicSidebar
      items={adminNavigation}
      isLoading={uiLoading}
      variant="compact"
      bgClassName="bg-slate-950 text-slate-300"
      activeClassName="bg-indigo-600 text-white"
      inactiveClassName="text-slate-400 hover:text-white hover:bg-slate-900"
      onNavigate={() => setMobileOpen(false)}
      header={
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
      }
      topAction={
        <div className="p-3 border-b border-slate-800 mb-2">
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to User Dashboard
          </button>
        </div>
      }
      footer={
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
      }
    />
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
