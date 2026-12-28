import { Link } from "react-router-dom";
import { ArrowRight, Menu, X } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { BrandLogo } from "@/shared/components/common/BrandLogo";

interface LandingNavbarProps {
  user: unknown;
  navLinks: { label: string; href: string }[];
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
  onCloseMobileMenu: () => void;
}

export function LandingNavbar({
  user,
  navLinks,
  mobileMenuOpen,
  onToggleMobileMenu,
  onCloseMobileMenu,
}: LandingNavbarProps) {
  return (
      <header className="sticky top-0 z-50 bg-white/60 backdrop-blur-xl border-b border-white/75 shadow-[0_4px_24px_rgba(15,23,42,0.04)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <a href="#home" className="flex items-center">
            <BrandLogo variant="light" size="md" />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-gray-700">
            {navLinks.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="hover:text-blue-600 transition-colors"
              >
                {l.label}
              </a>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <Link to="/dashboard">
                <Button
                  size="sm"
                  className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-sm px-4 rounded-xl"
                >
                  Go to Dashboard
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-sm font-medium text-gray-700 hover:bg-white/70 rounded-xl"
                  >
                    Login
                  </Button>
                </Link>
                <Link to="/register">
                  <Button
                    size="sm"
                    className="text-sm font-medium bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-md rounded-xl px-4"
                  >
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleMobileMenu}
            className="md:hidden p-2 rounded-xl text-gray-700 bg-white/60 border border-white/80 hover:bg-white"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-white/70 bg-white/85 backdrop-blur-xl px-4 py-4 space-y-3">
            {navLinks.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={onCloseMobileMenu}
                className="block py-1.5 text-sm font-medium text-gray-800 hover:text-blue-600"
              >
                {l.label}
              </a>
            ))}
            <div className="pt-3 border-t border-gray-200/60 flex gap-2">
              {user ? (
                <Link to="/dashboard" className="flex-1">
                  <Button className="w-full bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl">
                    Go to Dashboard
                  </Button>
                </Link>
              ) : (
                <>
                  <Link to="/login" className="flex-1">
                    <Button
                      variant="outline"
                      className="w-full bg-white/70 rounded-xl"
                    >
                      Login
                    </Button>
                  </Link>
                  <Link to="/register" className="flex-1">
                    <Button className="w-full bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl">
                      Get Started
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* 2. Hero Section */}
  );
}
