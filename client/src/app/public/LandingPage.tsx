import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Sparkles,
  ArrowRight,
  Menu,
  X,
  Layers,
  Printer,
  QrCode,
  WifiOff,
  BarChart3,
  Webhook,
  Check,
  ChevronDown,
  GripVertical,
  FileText,
  Clock,
  ShieldCheck,
  Wand2,
  GraduationCap,
  Briefcase,
  Stethoscope,
  Calendar,
  Receipt,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/common/BrandLogo";

const FAQ_ITEMS = [
  {
    q: "Can I use the same form for both online submissions and printable PDFs?",
    a: "Yes. Every form uses a single field schema. You can collect online responses, switch to Paper-Style Filling, or customize A4/A3/Letter/Legal/Custom printable layouts and export sharp vector PDFs.",
  },
  {
    q: "How does Offline Form Filling work?",
    a: "Published forms cache their schema in IndexedDB. When a user is offline, responses are stored locally with unique submission IDs and automatically sync to the server as soon as connectivity returns.",
  },
  {
    q: "How are duplicate submissions and form expiry enforced?",
    a: "You can restrict responses to one per email (case-insensitive) or normalized mobile number using atomic backend checks, and set custom expiry dates, durations, or scheduled open/close times.",
  },
  {
    q: "Are webhook deliveries signed and protected?",
    a: "Yes. Webhook URLs are validated against SSRF (blocking private/loopback/metadata IPs), and payloads are signed with HMAC SHA-256 with automatic exponential backoff retries and delivery logs.",
  },
];

export function LandingPage() {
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

  return (
    <div className="min-h-screen bg-white text-gray-900 scroll-smooth">
      {/* 1. Navbar */}
      <header className="sticky top-0 z-50 bg-white/85 backdrop-blur-md border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <a href="#home" className="flex items-center">
            <BrandLogo variant="light" size="md" />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-gray-600">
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
            <Link to="/login">
              <Button variant="ghost" size="sm" className="text-sm font-medium">
                Login
              </Button>
            </Link>
            <Link to="/register">
              <Button
                size="sm"
                className="text-sm font-medium bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-sm"
              >
                Get Started
              </Button>
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((o) => !o)}
            className="md:hidden p-2 rounded-lg text-gray-600 hover:bg-gray-100"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-gray-100 bg-white px-4 py-4 space-y-3">
            {navLinks.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block py-1.5 text-sm font-medium text-gray-700"
              >
                {l.label}
              </a>
            ))}
            <div className="pt-3 border-t border-gray-100 flex gap-2">
              <Link to="/login" className="flex-1">
                <Button variant="outline" className="w-full">
                  Login
                </Button>
              </Link>
              <Link to="/register" className="flex-1">
                <Button className="w-full bg-gradient-to-r from-blue-600 to-purple-600 text-white">
                  Get Started
                </Button>
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* 2. Hero Section */}
      <section
        id="home"
        className="relative overflow-hidden pt-12 pb-20 sm:pt-16 sm:pb-28"
      >
        <div className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-purple-100/70 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-blue-100/70 blur-3xl" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center relative z-10">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              Online Forms + Printable Document Designer
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-gray-900 leading-[1.12]">
              Create Beautiful Forms.{" "}
              <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                Collect Responses.
              </span>{" "}
              Simplify Everything.
            </h1>

            <p className="text-base sm:text-lg text-gray-600 leading-relaxed max-w-xl">
              Build powerful online forms, design printable documents, collect
              responses, and automate your workflow — all in one platform.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to="/register">
                <Button
                  size="lg"
                  className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-md px-6 gap-2"
                >
                  Start for Free <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link to="/demo">
                <Button
                  size="lg"
                  variant="outline"
                  className="px-6 border-gray-300 text-gray-800 hover:bg-gray-50"
                >
                  Explore Demo
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-gray-500">
              <span className="flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-600" /> Drag & Drop Builder
              </span>
              <span className="flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-600" /> A4 / Letter / Custom PDF
              </span>
              <span className="flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-600" /> Offline & QR Ready
              </span>
            </div>
          </div>

          {/* 3. Hero Visual — Real Interactive Application Preview */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-gray-200 bg-white/95 backdrop-blur shadow-2xl overflow-hidden">
              {/* Mock App Top Bar */}
              <div className="bg-gray-50 border-b border-gray-200 px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                </div>
                <div className="flex items-center bg-gray-200/70 p-0.5 rounded-lg text-[11px] font-medium">
                  {(
                    [
                      { id: "builder", label: "Form Builder" },
                      { id: "stepper", label: "Stepper Form" },
                      { id: "print", label: "Print & PDF" },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setHeroTab(t.id)}
                      className={`px-2 sm:px-2.5 py-1 rounded-md transition-all ${
                        heroTab === t.id
                          ? "bg-white text-gray-900 shadow-xs"
                          : "text-gray-600 hover:text-gray-900"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Hero Preview Content */}
              <div className="p-3 sm:p-4 bg-gray-50/50 sm:h-[400px] overflow-y-auto flex flex-col">
                {heroTab === "builder" && (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 flex-1">
                    {/* Mini Field Library */}
                    <div className="sm:col-span-4 bg-white rounded-xl border border-gray-200 p-2.5 flex flex-col justify-between">
                      <div className="space-y-1.5">
                        <p className="text-[10px] font-bold uppercase text-gray-400 px-1">
                          Field Library
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-1 gap-1.5">
                          {[
                            "Short Text",
                            "Email",
                            "Phone Number",
                            "Date of Birth",
                            "Dropdown",
                            "Signature",
                            "Star Rating",
                          ].map((item) => (
                            <div
                              key={item}
                              className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg border border-gray-100 bg-gray-50/80 text-[11px] font-medium text-gray-700"
                            >
                              <GripVertical className="w-3 h-3 text-gray-400 shrink-0" />
                              <span className="truncate">{item}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Mini Paper Canvas + Stepper */}
                    <div className="sm:col-span-8 bg-white rounded-xl border border-gray-200 p-3 flex flex-col justify-between gap-3 shadow-xs">
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2">
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white font-semibold">
                              1. Applicant Info
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                              2. Preferences
                            </span>
                          </div>
                          <span className="text-[10px] text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">
                            A4 Portrait
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="p-2.5 rounded-lg border-2 border-blue-500 bg-blue-50/20">
                            <p className="text-[11px] font-semibold text-gray-800 mb-1">
                              Full Name *
                            </p>
                            <div className="h-7 rounded border border-gray-200 bg-white px-2 flex items-center text-[11px] text-gray-400">
                              Enter full name
                            </div>
                          </div>
                          <div className="p-2.5 rounded-lg border border-gray-200">
                            <p className="text-[11px] font-semibold text-gray-800 mb-1">
                              Email *
                            </p>
                            <div className="h-7 rounded border border-gray-200 bg-gray-50 px-2 flex items-center text-[11px] text-gray-400">
                              name@company.com
                            </div>
                          </div>
                          <div className="p-2.5 rounded-lg border border-gray-200">
                            <p className="text-[11px] font-semibold text-gray-800 mb-1">
                              Mobile Number
                            </p>
                            <div className="h-7 rounded border border-gray-200 bg-gray-50 px-2 flex items-center text-[11px] text-gray-400">
                              +91 98765 43210
                            </div>
                          </div>
                          <div className="p-2.5 rounded-lg border border-gray-200">
                            <p className="text-[11px] font-semibold text-gray-800 mb-1">
                              Date of Birth
                            </p>
                            <div className="h-7 rounded border border-gray-200 bg-gray-50 px-2 flex items-center text-[11px] text-gray-400">
                              DD / MM / YYYY
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-[11px]">
                        <span className="text-gray-400">Auto-saved</span>
                        <span className="px-3 py-1 rounded-md bg-blue-600 text-white font-medium">
                          Next Step →
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {heroTab === "stepper" && (
                  <div className="bg-white rounded-xl border border-gray-200 p-4 flex-1 flex flex-col justify-between gap-3 shadow-xs">
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="px-2.5 py-1 rounded-full bg-blue-600 text-white font-semibold">
                          1. Applicant Info
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-500">
                          2. Preferences
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-500 hidden sm:inline">
                          3. Review
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div className="w-1/2 h-full bg-gradient-to-r from-blue-600 to-purple-600 rounded-full" />
                      </div>

                      <div className="pt-1">
                        <p className="text-sm font-bold text-gray-900">
                          Applicant Info
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <p className="text-[11px] font-medium text-gray-700 mb-1">
                            Full Name <span className="text-red-500">*</span>
                          </p>
                          <div className="h-8 rounded-lg border border-gray-200 bg-gray-50/70 px-2.5 flex items-center text-xs text-gray-400">
                            Enter full name
                          </div>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium text-gray-700 mb-1">
                            Email <span className="text-red-500">*</span>
                          </p>
                          <div className="h-8 rounded-lg border border-gray-200 bg-gray-50/70 px-2.5 flex items-center text-xs text-gray-400">
                            name@company.com
                          </div>
                        </div>
                        <div className="sm:col-span-2">
                          <p className="text-[11px] font-medium text-gray-700 mb-1">
                            Mobile Number
                          </p>
                          <div className="h-8 rounded-lg border border-gray-200 bg-gray-50/70 px-2.5 flex items-center text-xs text-gray-400">
                            +91 98765 43210
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs">
                      <span className="px-3 py-1.5 rounded-lg border border-gray-200 text-gray-400">
                        Previous
                      </span>
                      <span className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white font-medium">
                        Next Step →
                      </span>
                    </div>
                  </div>
                )}

                {heroTab === "print" && (
                  <div className="bg-white rounded-xl border border-gray-200 p-4 flex-1 flex flex-col justify-between gap-3 shadow-xs">
                    <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                      <div>
                        <p className="text-xs font-bold text-gray-900">
                          Admission & Registration
                        </p>
                        <p className="text-[10px] text-gray-400">
                          A4 Portrait • Blank Printable Sheet
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-purple-50 text-purple-700 text-[10px] font-semibold border border-purple-100">
                        Vector PDF
                      </span>
                    </div>

                    <div className="space-y-3 flex-1">
                      <div>
                        <p className="text-[11px] font-semibold text-gray-800 mb-1">
                          1. Full Name *
                        </p>
                        <div className="h-5 border-b border-gray-400 w-full" />
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-gray-800 mb-1">
                          2. Email Address *
                        </p>
                        <div className="h-5 border-b border-gray-400 w-full" />
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-gray-800 mb-1.5">
                          3. Mobile Number
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {Array.from({ length: 10 }).map((_, i) => (
                            <span
                              key={i}
                              className="w-5 h-6 border border-gray-400 rounded-xs bg-white"
                            />
                          ))}
                        </div>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-gray-800 mb-1.5">
                          4. Select Track
                        </p>
                        <div className="flex items-center gap-4 text-[11px] text-gray-700">
                          <span className="flex items-center gap-1.5">
                            <span className="w-3 h-3 rounded-full border border-gray-500" />
                            Online Mode
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="w-3 h-3 rounded-full border border-gray-500" />
                            Printable A4 PDF
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-[10px] text-gray-400">
                      <span>Margins: 15 mm</span>
                      <span>Page 1 of 1</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Key Feature Highlights */}
      <section id="features" className="py-20 bg-gray-50/70 border-y border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-3xl font-bold text-gray-900">
              Everything You Need to Build, Print & Automate
            </h2>
            <p className="text-gray-600 mt-3 text-sm sm:text-base">
              One unified platform for modern online workflows and physical
              printable documents.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: Layers,
                title: "Drag & Drop + Multi-Step",
                desc: "30+ field types, resizable grid boxes, independent step-by-step wizards, and instant live preview.",
                color: "text-blue-600 bg-blue-50",
              },
              {
                icon: Printer,
                title: "Printable Designer & Vector PDF",
                desc: "Customize A0–A6, Letter, Legal, or Custom paper sizes with ruled lines, digit boxes, and sharp PDFKit exports.",
                color: "text-purple-600 bg-purple-50",
              },
              {
                icon: QrCode,
                title: "QR Code Form Access",
                desc: "Generate unique QR codes for every published form, track scans, and download in PNG, SVG, or PDF.",
                color: "text-indigo-600 bg-indigo-50",
              },
              {
                icon: WifiOff,
                title: "Offline Form Filling",
                desc: "Save responses locally in IndexedDB when offline and automatically sync with idempotency when online.",
                color: "text-amber-600 bg-amber-50",
              },
              {
                icon: Clock,
                title: "Custom Expiry & Scheduling",
                desc: "Schedule automatic opening/closing in UTC + your timezone, set expiry durations, and block duplicate emails/mobiles.",
                color: "text-emerald-600 bg-emerald-50",
              },
              {
                icon: Webhook,
                title: "Webhooks, Analytics & Exports",
                desc: "Signed HMAC-SHA256 webhooks with SSRF protection, response analytics, and CSV/Excel/PDF exports.",
                color: "text-rose-600 bg-rose-50",
              },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs hover:shadow-md transition-shadow"
                >
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center mb-4 ${f.color}`}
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
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl font-bold text-gray-900">How It Works</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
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
                className="relative p-6 rounded-2xl border border-gray-200 bg-gray-50/40"
              >
                <span className="text-3xl font-black bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  {s.step}
                </span>
                <h3 className="text-lg font-bold text-gray-900 mt-3">
                  {s.title}
                </h3>
                <p className="text-sm text-gray-600 mt-2">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Deep-Dive Highlights (AI Builder, Online/Print, QR/Offline, Analytics) */}
      <section className="py-20 bg-gray-50/70 border-y border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="bg-white rounded-2xl border border-gray-200 p-7 space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-purple-700 bg-purple-50 px-2.5 py-1 rounded-full">
              <Wand2 className="w-3.5 h-3.5" /> Smart & Calculated Forms
            </div>
            <h3 className="text-xl font-bold text-gray-900">
              Conditional Logic, Formulas & Cascading Dropdowns
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed">
              Show or hide fields dynamically, build multi-step conditional
              branching, compute safe tax/percentage formulas without{" "}
              <code>eval()</code>, and link parent-child dropdown datasets.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-7 space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full">
              <BarChart3 className="w-3.5 h-3.5" /> Analytics & Security
            </div>
            <h3 className="text-xl font-bold text-gray-900">
              Real-Time Analytics, RBAC & Audit Logs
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
      <section id="templates" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="text-3xl font-bold text-gray-900">
                Ready-to-Use Online & Print Templates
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
                badgeBg: "bg-blue-50 text-blue-700 border-blue-100",
                tags: ["Multi-step", "A4 Print", "Signature"],
                desc: "Multi-step intake with character boxes, DOB boxes, and signature area.",
              },
              {
                name: "Job Application Form",
                cat: "HR",
                icon: Briefcase,
                accent: "from-purple-500 to-pink-600",
                badgeBg: "bg-purple-50 text-purple-700 border-purple-100",
                tags: ["File Upload", "Ruled Lines"],
                desc: "Candidate profile, resume upload, and ruled experience sections.",
              },
              {
                name: "Medical Information Form",
                cat: "Healthcare",
                icon: Stethoscope,
                accent: "from-emerald-500 to-teal-600",
                badgeBg: "bg-emerald-50 text-emerald-700 border-emerald-100",
                tags: ["Checklist", "Consent", "PDF Ready"],
                desc: "Patient intake with checklist options and printable clinic layout.",
              },
              {
                name: "Event Registration",
                cat: "Events",
                icon: Calendar,
                accent: "from-amber-500 to-orange-600",
                badgeBg: "bg-amber-50 text-amber-700 border-amber-100",
                tags: ["QR Access", "1 Per Email"],
                desc: "QR-enabled check-in registration with one-response-per-email.",
              },
              {
                name: "Invoice & Order Sheet",
                cat: "Business",
                icon: Receipt,
                accent: "from-slate-700 to-slate-900",
                badgeBg: "bg-slate-100 text-slate-700 border-slate-200",
                tags: ["Formulas", "Table Grid", "PDF"],
                desc: "Calculated totals, bordered table rows, and formal PDF export.",
              },
              {
                name: "Customer Feedback Survey",
                cat: "Marketing",
                icon: Star,
                accent: "from-rose-500 to-purple-600",
                badgeBg: "bg-rose-50 text-rose-700 border-rose-100",
                tags: ["Star Rating", "Analytics"],
                desc: "Star ratings, linear scales, and instant response analytics.",
              },
            ].map((tpl) => {
              const Icon = tpl.icon;
              return (
                <div
                  key={tpl.name}
                  className="group rounded-2xl border border-gray-200/90 bg-white shadow-xs hover:shadow-xl hover:-translate-y-1 hover:border-blue-300 transition-all duration-200 overflow-hidden flex flex-col justify-between"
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
                            className="text-[10px] font-medium text-gray-600 bg-gray-100 px-2 py-0.5 rounded-md"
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
                        className="w-full justify-between rounded-xl border-gray-200 bg-gray-50/70 text-gray-800 text-xs font-semibold group-hover:bg-gradient-to-r group-hover:from-blue-600 group-hover:to-purple-600 group-hover:text-white group-hover:border-transparent transition-all"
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
      <section id="pricing" className="py-20 bg-gray-50/70 border-y border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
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
                className={`rounded-2xl p-6 bg-white flex flex-col justify-between ${
                  plan.highlight
                    ? "border-2 border-blue-600 shadow-lg"
                    : "border border-gray-200 shadow-xs"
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
                    className={`w-full text-xs ${
                      plan.highlight
                        ? "bg-gradient-to-r from-blue-600 to-purple-600 text-white"
                        : ""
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
      <section id="about" className="py-20 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 bg-blue-50 px-3 py-1 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" /> About FormFlow
            </div>
            <h2 className="text-3xl font-bold text-gray-900">
              Built for Digital & Paper Workflows Alike
            </h2>
            <p className="text-sm sm:text-base text-gray-600 max-w-2xl mx-auto leading-relaxed">
              FormFlow bridges the gap between modern online data collection and
              real-world printable forms — giving schools, businesses, and teams
              a single workspace to design, publish, print, and automate.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="text-2xl font-bold text-gray-900 text-center mb-6">
              Frequently Asked Questions
            </h3>
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-xl border border-gray-200 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 bg-white hover:bg-gray-50"
                  >
                    <span className="text-sm font-semibold text-gray-900">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-gray-500 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-gray-600 bg-white">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 10. Final CTA */}
      <section className="py-16 bg-gradient-to-r from-blue-600 to-purple-600 text-white">
        <div className="max-w-4xl mx-auto px-4 text-center space-y-5">
          <h2 className="text-3xl font-bold">
            Ready to Build Your Next Form?
          </h2>
          <p className="text-blue-100 text-sm sm:text-base">
            Create your free account and start designing online and printable
            forms in minutes.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link to="/register">
              <Button
                size="lg"
                className="bg-white text-blue-700 hover:bg-blue-50 font-semibold px-7"
              >
                Start for Free
              </Button>
            </Link>
            <Link to="/demo">
              <Button
                size="lg"
                variant="outline"
                className="border-white/50 text-white hover:bg-white/10 px-7"
              >
                Explore Demo
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <footer className="bg-gray-950 text-gray-400 py-8 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="font-semibold text-white">FormFlow</span>
          <div className="flex items-center gap-6">
            <a href="#features" className="hover:text-white">
              Features
            </a>
            <a href="#templates" className="hover:text-white">
              Templates
            </a>
            <a href="#pricing" className="hover:text-white">
              Pricing
            </a>
            <Link to="/login" className="hover:text-white">
              Login
            </Link>
          </div>
          <span>© {new Date().getFullYear()} FormFlow. All rights reserved.</span>
        </div>
      </footer>
    </div>
  );
}
