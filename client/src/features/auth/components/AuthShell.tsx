import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { BrandLogo } from "@/shared/components/common/BrandLogo";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: AuthShellProps) {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-between px-4 py-5 sm:px-6 sm:py-6">
      {/* Minimal Top Bar */}
      <header className="w-full max-w-5xl mx-auto flex items-center justify-between">
        <Link to="/" className="inline-flex items-center">
          <BrandLogo variant="light" size="sm" subtitle="Enterprise Suite" />
        </Link> 
      </header>

      {/* Centered Card */}
      <main className="w-full max-w-[420px] mx-auto my-6">
        <div className="bg-white rounded-2xl border border-gray-200/90 shadow-sm p-6 sm:p-8">
          <div className="mb-6 text-center">
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
              {title}
            </h1>
            <p className="text-sm text-gray-500 mt-1">{subtitle}</p>
          </div>

          {children}

          <div className="mt-6 pt-5 border-t border-gray-100 text-center text-sm text-gray-600">
            {footer}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="text-center text-xs text-gray-400">
        &copy; {new Date().getFullYear()} FormFlow. All rights reserved.
      </footer>
    </div>
  );
}
