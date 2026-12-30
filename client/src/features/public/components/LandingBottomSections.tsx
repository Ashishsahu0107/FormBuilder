import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Check, ChevronDown, Layers, Lock, WifiOff } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { BrandLogo } from "@/shared/components/common/BrandLogo";

interface LandingBottomSectionsProps {
  faqItems: { q: string; a: string }[];
  glassCardClass: string;
  fadeUp: Record<string, any>;
  openFaq: number | null;
  onToggleFaq: (idx: number) => void;
}

export function LandingBottomSections({
  faqItems,
  glassCardClass,
  fadeUp,
  openFaq,
  onToggleFaq,
}: LandingBottomSectionsProps) {
  const GLASS_CARD = glassCardClass;
  const FAQ_ITEMS = faqItems;
  return (
    <>
      <section id="pricing" className="py-20 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 bottom-0 w-96 h-96 rounded-full bg-blue-200/20 blur-3xl"
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl font-bold text-gray-900">
              Simple, Transparent Plans
            </h2>
            <p className="text-sm text-gray-600 mt-2">
              Start free and upgrade as your forms, team, and automation needs
              grow.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                name: "Free",
                price: "$0",
                desc: "For individuals getting started",
                features: [
                  "Drag & drop form builder",
                  "Online & A4 print preview",
                  "QR code sharing",
                ],
              },
              {
                name: "Pro",
                price: "$19",
                highlight: true,
                desc: "For growing creators & teams",
                features: [
                  "Custom themes & branding",
                  "Vector PDF & Excel exports",
                  "Scheduled open & close",
                ],
              },
              {
                name: "Business",
                price: "$49",
                desc: "For automated workflows",
                features: [
                  "Signed webhooks & retries",
                  "Offline IndexedDB sync",
                  "Duplicate email/mobile locks",
                ],
              },
              {
                name: "Enterprise",
                price: "Custom",
                desc: "For large organizations",
                features: [
                  "Dedicated workspace RBAC",
                  "Audit logs & compliance",
                  "Custom SLA & support",
                ],
              },
            ].map((plan) => (
              <div
                key={plan.name}
                className={`rounded-2xl p-6 flex flex-col justify-between transition-all ${
                  plan.highlight
                    ? "bg-white/85 backdrop-blur-2xl border-2 border-blue-600 shadow-[0_20px_50px_rgba(37,99,235,0.16)]"
                    : `${GLASS_CARD} hover:bg-white/80`
                }`}
              >
                <div>
                  <h3 className="text-base font-bold text-gray-900">
                    {plan.name}
                  </h3>
                  <p className="text-2xl font-extrabold text-gray-900 mt-2">
                    {plan.price}
                    {plan.price !== "Custom" && (
                      <span className="text-xs font-normal text-gray-500">
                        /mo
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">{plan.desc}</p>
                  <ul className="mt-4 space-y-2 text-xs text-gray-700">
                    {plan.features.map((ft) => (
                      <li key={ft} className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        {ft}
                      </li>
                    ))}
                  </ul>
                </div>
                <Link to="/register" className="mt-6 block">
                  <Button
                    className={`w-full rounded-xl ${
                      plan.highlight
                        ? "bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-sm"
                        : "bg-white/80 border-gray-200 text-gray-800 hover:bg-white"
                    }`}
                    variant={plan.highlight ? "default" : "outline"}
                  >
                    Get Started
                  </Button>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. About Us & FAQ */}
      <section id="about" className="py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <div className="text-center space-y-3">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-white/75 backdrop-blur-md border border-white/90 text-blue-700 shadow-2xs">
              About FormFlow
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">
              Built for Digital &amp; Paper Workflows Alike
            </h2>
            <p className="text-sm sm:text-base text-gray-600 max-w-2xl mx-auto leading-relaxed">
              FormFlow unifies online form collection and structured printable
              document generation in one workspace — built for schools,
              organizations, and teams that rely on both web and paper records.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div
              className={`${GLASS_CARD} rounded-2xl p-6 hover:bg-white/80 hover:-translate-y-0.5 transition-all`}
            >
              <div className="w-10 h-10 rounded-xl bg-blue-50/90 border border-blue-100 text-blue-600 flex items-center justify-center mb-4">
                <Layers className="w-5 h-5" />
              </div>
              <h3 className="text-base font-semibold text-gray-900">
                Single Schema, Dual Output
              </h3>
              <p className="text-sm text-gray-600 mt-2 leading-relaxed">
                Design once with 28+ field types, conditional logic, and
                multi-step sections — then publish online and export vector
                blank or filled PDFs across A0–A6, Letter, Legal, and custom
                sizes.
              </p>
            </div>

            <div
              className={`${GLASS_CARD} rounded-2xl p-6 hover:bg-white/80 hover:-translate-y-0.5 transition-all`}
            >
              <div className="w-10 h-10 rounded-xl bg-purple-50/90 border border-purple-100 text-purple-600 flex items-center justify-center mb-4">
                <Lock className="w-5 h-5" />
              </div>
              <h3 className="text-base font-semibold text-gray-900">
                Security &amp; Access Controls
              </h3>
              <p className="text-sm text-gray-600 mt-2 leading-relaxed">
                Workspace-isolated data access, role-based permissions,
                password-protected forms, atomic email/mobile duplicate checks,
                and SSRF-guarded HMAC SHA-256 webhooks.
              </p>
            </div>

            <div
              className={`${GLASS_CARD} rounded-2xl p-6 hover:bg-white/80 hover:-translate-y-0.5 transition-all`}
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-50/90 border border-emerald-100 text-emerald-600 flex items-center justify-center mb-4">
                <WifiOff className="w-5 h-5" />
              </div>
              <h3 className="text-base font-semibold text-gray-900">
                Offline-Ready &amp; Automated
              </h3>
              <p className="text-sm text-gray-600 mt-2 leading-relaxed">
                Collect submissions offline with IndexedDB auto-sync, distribute
                trackable QR codes (PNG/SVG/PDF), schedule open/close windows,
                and export data to CSV, XLSX, PDF, or JSON.
              </p>
            </div>
          </div>

          <div className="max-w-3xl mx-auto space-y-4">
            <div className="text-center mb-6">
              <h3 className="text-2xl font-bold text-gray-900">
                Frequently Asked Questions
              </h3>
              <p className="text-sm text-gray-500 mt-1">
                Clear answers on how FormFlow handles forms, printing, offline
                sync, and security.
              </p>
            </div>
            <div className="space-y-3">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={item.q}
                    className={`rounded-2xl border backdrop-blur-xl transition-all overflow-hidden ${
                      isOpen
                        ? "border-blue-200 bg-white/85 shadow-sm"
                        : "border-white/80 bg-white/60 hover:bg-white/80"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleFaq(idx)}
                      aria-expanded={isOpen}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-4"
                    >
                      <span className="text-sm font-semibold text-gray-900">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-gray-500 shrink-0 transition-transform duration-200 ${
                          isOpen ? "rotate-180 text-blue-600" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-sm text-gray-600 leading-relaxed">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 10. Final CTA */}
      <section className="py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto rounded-3xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white p-10 sm:p-14 text-center space-y-5 shadow-[0_24px_60px_-15px_rgba(37,99,235,0.4)] relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-20 w-64 h-64 rounded-full bg-white/15 blur-2xl"
          />
          <h2 className="text-3xl font-bold relative z-10">
            Ready to Build Your Next Form?
          </h2>
          <p className="text-blue-100 text-sm sm:text-base max-w-xl mx-auto relative z-10">
            Create your free account and start designing online and printable
            forms in minutes.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2 relative z-10">
            <Link to="/register">
              <Button
                size="lg"
                variant="secondary"
                className="!bg-white !text-blue-700 hover:!bg-blue-50 font-semibold px-7 rounded-xl shadow-sm"
              >
                Start for Free
              </Button>
            </Link>
            <Link to="/demo">
              <Button
                size="lg"
                variant="outline"
                className="!bg-white/10 backdrop-blur-md border-white/50 !text-white hover:!bg-white/20 px-7 rounded-xl"
              >
                Explore Demo
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-950/95 backdrop-blur-xl text-gray-400 py-8 text-xs border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="font-semibold text-white">FormFlow</span>
          <div className="flex items-center gap-6">
            <a href="#features" className="hover:text-white transition-colors">
              Features
            </a>
            <a href="#templates" className="hover:text-white transition-colors">
              Templates
            </a>
            <a href="#pricing" className="hover:text-white transition-colors">
              Pricing
            </a>
            <Link to="/demo" className="hover:text-white transition-colors">
              Demo
            </Link>
            <Link to="/login" className="hover:text-white transition-colors">
              Login
            </Link>
          </div>
          <span>&copy; {new Date().getFullYear()} FormFlow</span>
        </div>
      </footer>
    </>
  );
}
