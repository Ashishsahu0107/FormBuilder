import { useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { useAuth } from "@/features/auth/hooks/useAuth";
import {
  ArrowRight, Layers, Printer, QrCode, WifiOff, BarChart3, Webhook,
  Check, Clock, Wand2, GraduationCap, Briefcase, Stethoscope, Calendar, Receipt, Star,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { LandingNavbar } from "../components/LandingNavbar";
import { LandingHeroSection } from "../components/LandingHeroSection";
import { LandingBottomSections } from "../components/LandingBottomSections";


const FAQ_ITEMS = [
  {
    q: "Can I use the same form for both online submissions and printable PDFs?",
    a: "Yes. Every form uses a single field schema. You can collect online responses, switch to Paper-Style Filling, or customize A0–A6, Letter, Legal, Tabloid, and Custom printable layouts and export sharp vector PDFs.",
  },
  {
    q: "How does Offline Form Filling work?",
    a: "Supported public forms cache their schema in IndexedDB. When a respondent is offline, responses are stored locally with unique submission IDs and automatically sync to the server when connectivity returns, with a manual Sync Now option.",
  },
  {
    q: "How are duplicate submissions and form expiry enforced?",
    a: "You can restrict responses to one per email (case-insensitive) or normalized mobile number using atomic backend checks, and set custom expiry dates, durations, or scheduled open/close windows.",
  },
  {
    q: "Are webhook deliveries signed and protected?",
    a: "Yes. Webhook URLs are validated against SSRF (blocking private, loopback, and metadata IPs), and payloads are signed with HMAC SHA-256 with automatic exponential backoff retries and delivery logs.",
  },
  {
    q: "How are calculated fields evaluated safely?",
    a: "FormFlow uses a custom recursive-descent arithmetic parser without eval() or arbitrary JavaScript execution, supporting arithmetic, percentages, currency formatting, and circular dependency detection.",
  },
  {
    q: "What export formats are supported for collected responses?",
    a: "Workspace members can export filtered, selected, or full response datasets as CSV, Excel (.xlsx), PDF, or JSON directly from the Responses dashboard.",
  },
];

const GLASS_CARD =
  "bg-white/60 backdrop-blur-xl border border-white/80 shadow-[0_8px_32px_rgba(15,23,42,0.06)]";

export function LandingPage() {
  const { user } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroTab, setHeroTab] = useState<"builder" | "stepper" | "print">(
    "builder",
  );
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const navLinks = [
    { label: "Home", href: "#home" },
    { label: "Features", href: "#features" },
    { label: "Templates", href: "#templates" },
    { label: "Pricing", href: "#pricing" },
    { label: "About Us", href: "#about" },
  ];

  const fadeUp = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 18 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.15 },
        transition: { duration: 0.45, ease: "easeOut" as const },
      };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#f4f7ff] via-[#f8faff] to-white text-gray-900 scroll-smooth overflow-x-hidden">
      {/* 1. Transparent Glass Navbar */}
      <LandingNavbar
        user={user}
        navLinks={navLinks}
        mobileMenuOpen={mobileMenuOpen}
        onToggleMobileMenu={() => setMobileMenuOpen((o) => !o)}
        onCloseMobileMenu={() => setMobileMenuOpen(false)}
      />
      <LandingHeroSection
        heroTab={heroTab}
        onHeroTabChange={setHeroTab}
        shouldReduceMotion={shouldReduceMotion}
      />
      <section id="features" className="relative py-20 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-12 left-1/4 w-96 h-96 rounded-full bg-blue-200/20 blur-3xl"
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div {...fadeUp} className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-3xl font-bold text-gray-900">
              Everything You Need to Build, Print &amp; Automate
            </h2>
            <p className="text-gray-600 mt-3 text-sm sm:text-base">
              One unified platform for modern online workflows and physical
              printable documents.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: Layers,
                title: "Drag & Drop + Multi-Step",
                desc: "30+ field types, resizable grid boxes, independent step-by-step wizards, and instant live preview.",
                color: "text-blue-600 bg-blue-50/90 border-blue-100",
              },
              {
                icon: Printer,
                title: "Printable Designer & Vector PDF",
                desc: "Customize A0–A6, Letter, Legal, or Custom paper sizes with ruled lines, digit boxes, and sharp PDFKit exports.",
                color: "text-purple-600 bg-purple-50/90 border-purple-100",
              },
              {
                icon: QrCode,
                title: "QR Code Form Access",
                desc: "Generate unique QR codes for every published form, track scans, and download in PNG, SVG, or PDF.",
                color: "text-indigo-600 bg-indigo-50/90 border-indigo-100",
              },
              {
                icon: WifiOff,
                title: "Offline Form Filling",
                desc: "Save responses locally in IndexedDB when offline and automatically sync with idempotency when online.",
                color: "text-amber-600 bg-amber-50/90 border-amber-100",
              },
              {
                icon: Clock,
                title: "Custom Expiry & Scheduling",
                desc: "Schedule automatic opening/closing in UTC + your timezone, set expiry durations, and block duplicate emails/mobiles.",
                color: "text-emerald-600 bg-emerald-50/90 border-emerald-100",
              },
              {
                icon: Webhook,
                title: "Webhooks, Analytics & Exports",
                desc: "Signed HMAC-SHA256 webhooks with SSRF protection, response analytics, and CSV/Excel/PDF exports.",
                color: "text-rose-600 bg-rose-50/90 border-rose-100",
              },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className={`${GLASS_CARD} rounded-2xl p-6 hover:bg-white/80 hover:shadow-[0_16px_40px_rgba(37,99,235,0.1)] hover:-translate-y-1 transition-all duration-200`}
                >
                  <div
                    className={`w-11 h-11 rounded-xl border flex items-center justify-center mb-4 ${f.color}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-gray-900">
                    {f.title}
                  </h3>
                  <p className="text-sm text-gray-600 mt-1.5 leading-relaxed">
                    {f.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. How It Works */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div {...fadeUp} className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl font-bold text-gray-900">How It Works</h2>
          </motion.div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: "01",
                title: "Design Online & Printable Layouts",
                desc: "Build your form with drag-and-drop fields, conditional logic, and custom themes or A4/Letter print styles.",
              },
              {
                step: "02",
                title: "Share, Schedule & Collect",
                desc: "Publish with a public URL, embed code, or QR code. Collect responses online or offline with duplicate protection.",
              },
              {
                step: "03",
                title: "Export & Automate",
                desc: "Download blank or filled vector PDFs, export CSV/XLSX reports, and trigger signed webhooks automatically.",
              },
            ].map((s) => (
              <div
                key={s.step}
                className={`${GLASS_CARD} rounded-2xl p-6 hover:bg-white/80 hover:-translate-y-0.5 transition-all`}
              >
                <span className="text-3xl font-black bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  {s.step}
                </span>
                <h3 className="text-lg font-bold text-gray-900 mt-3">
                  {s.title}
                </h3>
                <p className="text-sm text-gray-600 mt-2 leading-relaxed">
                  {s.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Deep-Dive Highlights */}
      <section className="py-20 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-0 w-80 h-80 rounded-full bg-purple-200/25 blur-3xl"
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10">
          <div
            className={`${GLASS_CARD} rounded-2xl p-7 space-y-3 hover:bg-white/80 transition-all`}
          >
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-purple-700 bg-purple-50/90 border border-purple-100 px-3 py-1 rounded-full">
              <Wand2 className="w-3.5 h-3.5" /> Smart &amp; Calculated Forms
            </div>
            <h3 className="text-xl font-bold text-gray-900">
              Conditional Logic, Formulas &amp; Cascading Dropdowns
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed">
              Show or hide fields dynamically, build multi-step conditional
              branching, compute safe tax/percentage formulas without{" "}
              <code>eval()</code>, and link parent-child dropdown datasets.
            </p>
          </div>

          <div
            className={`${GLASS_CARD} rounded-2xl p-7 space-y-3 hover:bg-white/80 transition-all`}
          >
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700 bg-blue-50/90 border border-blue-100 px-3 py-1 rounded-full">
              <BarChart3 className="w-3.5 h-3.5" /> Analytics &amp; Security
            </div>
            <h3 className="text-xl font-bold text-gray-900">
              Real-Time Analytics, RBAC &amp; Audit Logs
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed">
              Monitor daily, weekly, and monthly submission trends, enforce
              workspace-isolated permissions, and protect public forms with
              honeypot, CAPTCHA, and atomic duplicate prevention.
            </p>
          </div>
        </div>
      </section>

      {/* 7. Form Templates Preview */}
      <section id="templates" className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="text-3xl font-bold text-gray-900">
                Ready-to-Use Online &amp; Print Templates
              </h2>
              <p className="text-sm text-gray-600 mt-2">
                Start quickly with structured templates for education, HR,
                healthcare, and business.
              </p>
            </div>
            <Link to="/register">
              <Button className="gap-2 text-sm px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-md hover:shadow-lg transition-all">
                Browse All Templates <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                name: "School Admission Form",
                cat: "Education",
                icon: GraduationCap,
                accent: "from-blue-500 to-indigo-600",
                badgeBg: "bg-blue-50/90 text-blue-700 border-blue-100",
                tags: ["Multi-step", "A4 Print", "Signature"],
                desc: "Multi-step intake with character boxes, DOB boxes, and signature area.",
              },
              {
                name: "Job Application Form",
                cat: "HR",
                icon: Briefcase,
                accent: "from-purple-500 to-pink-600",
                badgeBg: "bg-purple-50/90 text-purple-700 border-purple-100",
                tags: ["File Upload", "Ruled Lines"],
                desc: "Candidate profile, resume upload, and ruled experience sections.",
              },
              {
                name: "Medical Information Form",
                cat: "Healthcare",
                icon: Stethoscope,
                accent: "from-emerald-500 to-teal-600",
                badgeBg: "bg-emerald-50/90 text-emerald-700 border-emerald-100",
                tags: ["Checklist", "Consent", "PDF Ready"],
                desc: "Patient intake with checklist options and printable clinic layout.",
              },
              {
                name: "Event Registration",
                cat: "Events",
                icon: Calendar,
                accent: "from-amber-500 to-orange-600",
                badgeBg: "bg-amber-50/90 text-amber-700 border-amber-100",
                tags: ["QR Access", "1 Per Email"],
                desc: "QR-enabled check-in registration with one-response-per-email.",
              },
              {
                name: "Invoice & Order Sheet",
                cat: "Business",
                icon: Receipt,
                accent: "from-slate-700 to-slate-900",
                badgeBg: "bg-slate-100/90 text-slate-700 border-slate-200",
                tags: ["Formulas", "Table Grid", "PDF"],
                desc: "Calculated totals, bordered table rows, and formal PDF export.",
              },
              {
                name: "Customer Feedback Survey",
                cat: "Marketing",
                icon: Star,
                accent: "from-rose-500 to-purple-600",
                badgeBg: "bg-rose-50/90 text-rose-700 border-rose-100",
                tags: ["Star Rating", "Analytics"],
                desc: "Star ratings, linear scales, and instant response analytics.",
              },
            ].map((tpl) => {
              const Icon = tpl.icon;
              return (
                <div
                  key={tpl.name}
                  className={`group ${GLASS_CARD} rounded-2xl hover:bg-white/85 hover:shadow-[0_20px_48px_rgba(37,99,235,0.12)] hover:-translate-y-1 transition-all duration-200 overflow-hidden flex flex-col justify-between`}
                >
                  <div>
                    <div className={`h-1.5 bg-gradient-to-r ${tpl.accent}`} />
                    <div className="p-6">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full border ${tpl.badgeBg}`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {tpl.cat}
                        </span>
                        <span className="text-[10px] font-medium text-gray-400">
                          Online + Print
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-gray-900 mt-4 group-hover:text-blue-700 transition-colors">
                        {tpl.name}
                      </h3>
                      <p className="text-xs text-gray-600 mt-1.5 leading-relaxed">
                        {tpl.desc}
                      </p>
                      <div className="flex flex-wrap gap-1.5 mt-4">
                        {tpl.tags.map((tag) => (
                          <span
                            key={tag}
                            className="text-[10px] font-medium text-gray-600 bg-white/80 border border-gray-200/70 px-2 py-0.5 rounded-md"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="px-6 pb-6 pt-2">
                    <Link to="/register" className="block">
                      <Button
                        variant="outline"
                        className="w-full justify-between rounded-xl border-white/90 bg-white/75 text-gray-800 text-xs font-semibold group-hover:bg-gradient-to-r group-hover:from-blue-600 group-hover:to-purple-600 group-hover:text-white group-hover:border-transparent transition-all"
                      >
                        <span>Use Template</span>
                        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                      </Button>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. Pricing Preview */}
      <LandingBottomSections
        faqItems={FAQ_ITEMS}
        glassCardClass={GLASS_CARD}
        fadeUp={fadeUp}
        openFaq={openFaq}
        onToggleFaq={(idx) => setOpenFaq((prev) => (prev === idx ? null : idx))}
      />
    </div>
  );
}
