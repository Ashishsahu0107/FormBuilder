import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Check, GripVertical, Layers, Lock, Printer, Sparkles, Star, FileCheck2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";

interface LandingHeroSectionProps {
  heroTab: "builder" | "stepper" | "print";
  onHeroTabChange: (tab: "builder" | "stepper" | "print") => void;
  shouldReduceMotion: boolean | null;
}

export function LandingHeroSection({
  heroTab,
  onHeroTabChange,
  shouldReduceMotion,
}: LandingHeroSectionProps) {
  return (
      <section
        id="home"
        className="relative overflow-hidden pt-12 pb-20 sm:pt-16 sm:pb-28"
      >
        {/* Ambient Soft Blue & Purple Glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-24 w-[460px] h-[460px] rounded-full bg-purple-300/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-24 -left-28 w-[420px] h-[420px] rounded-full bg-blue-300/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/2 -translate-x-1/2 w-[520px] h-[260px] rounded-full bg-indigo-200/25 blur-3xl"
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center relative z-10">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/65 backdrop-blur-md border border-white/85 shadow-xs text-xs font-semibold text-blue-700">
              <Sparkles className="w-3.5 h-3.5 text-purple-600" />
              Online Form Builder + Printable PDF Engine
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-gray-900 leading-[1.12]">
              Create Beautiful Forms.{" "}
              <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 bg-clip-text text-transparent">
                Collect Responses.
              </span>{" "}
              Simplify Everything.
            </h1>

            <p className="text-base sm:text-lg text-gray-600 leading-relaxed max-w-xl">
              Build powerful online forms, design printable documents, collect
              responses, and automate your workflow — all in one platform.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/register">
                <Button
                  size="lg"
                  className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-[0_10px_25px_-5px_rgba(37,99,235,0.45)] hover:shadow-[0_14px_30px_-5px_rgba(124,58,237,0.5)] hover:-translate-y-0.5 transition-all rounded-xl px-6 gap-2"
                >
                  Start for Free <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link to="/demo">
                <Button
                  size="lg"
                  variant="outline"
                  className="px-6 rounded-xl bg-white/65 backdrop-blur-md border-white/90 text-gray-800 shadow-xs hover:bg-white hover:-translate-y-0.5 transition-all"
                >
                  Explore Demo
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              {[
                "Drag & Drop Builder",
                "A4 / Letter / Custom PDF",
                "Offline & QR Ready",
              ].map((pill) => (
                <span
                  key={pill}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/60 backdrop-blur-md border border-white/85 text-xs font-medium text-gray-700 shadow-2xs"
                >
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  {pill}
                </span>
              ))}
            </div>
          </motion.div>

          {/* 3. Hero Dashboard Preview — Frosted Glass Container */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08 }}
            className="lg:col-span-6 relative"
          >
            {/* Floating Glass Accent Card (Top Right) */}
            <motion.div
              animate={
                shouldReduceMotion ? undefined : { y: [0, -6, 0] }
              }
              transition={{
                duration: 4.5,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-2xl bg-white/75 backdrop-blur-xl border border-white/90 shadow-lg absolute -top-4 -right-3 z-20"
            >
              <span className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
                <FileCheck2 className="w-4 h-4" />
              </span>
              <div className="leading-tight">
                <p className="text-[11px] font-bold text-gray-900">
                  Vector PDF
                </p>
                <p className="text-[10px] text-gray-500">A4 • Blank &amp; Filled</p>
              </div>
            </motion.div>

            <div className="rounded-3xl border border-white/85 bg-white/55 backdrop-blur-2xl shadow-[0_24px_64px_-16px_rgba(37,99,235,0.18)] overflow-hidden">
              {/* Frosted Glass App Top Bar */}
              <div className="bg-white/50 backdrop-blur-md border-b border-white/75 px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-400/90" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400/90" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/90" />
                </div>
                <div className="flex items-center bg-slate-900/5 border border-white/70 p-0.5 rounded-xl text-[11px] font-medium">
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
                      onClick={() => onHeroTabChange(t.id)}
                      className={`px-2.5 py-1 rounded-lg transition-all ${
                        heroTab === t.id
                          ? "bg-white/95 text-gray-900 shadow-xs"
                          : "text-gray-600 hover:text-gray-900"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Hero Preview Content */}
              <div className="p-3 sm:p-4 sm:h-[400px] overflow-y-auto flex flex-col">
                {heroTab === "builder" && (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 flex-1">
                    {/* Transparent Glass Field Library */}
                    <div className="sm:col-span-4 bg-white/50 backdrop-blur-lg rounded-2xl border border-white/80 p-2.5 flex flex-col justify-between shadow-xs">
                      <div className="space-y-1.5">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 px-1">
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
                              className="flex items-center gap-1.5 px-2 py-1.5 rounded-xl border border-white/80 bg-white/60 hover:bg-white/90 text-[11px] font-medium text-gray-700 transition-colors"
                            >
                              <GripVertical className="w-3 h-3 text-gray-400 shrink-0" />
                              <span className="truncate">{item}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Glass Form Canvas + Stepper */}
                    <div className="sm:col-span-8 bg-white/70 backdrop-blur-xl rounded-2xl border border-white/85 p-3 flex flex-col justify-between gap-3 shadow-xs">
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200/60 pb-2">
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-blue-600 to-purple-600 text-white font-semibold shadow-2xs">
                              1. Applicant Info
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-white/70 border border-white/90 text-gray-600">
                              2. Preferences
                            </span>
                          </div>
                          <span className="text-[10px] text-gray-500 bg-white/70 border border-white/90 px-2 py-0.5 rounded-lg">
                            A4 Portrait
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="p-2.5 rounded-xl border-2 border-blue-500/80 bg-blue-50/40 backdrop-blur-xs">
                            <p className="text-[11px] font-semibold text-gray-800 mb-1">
                              Full Name *
                            </p>
                            <div className="h-7 rounded-lg border border-white/90 bg-white/85 px-2 flex items-center text-[11px] text-gray-400">
                              Enter full name
                            </div>
                          </div>
                          <div className="p-2.5 rounded-xl border border-white/85 bg-white/55">
                            <p className="text-[11px] font-semibold text-gray-800 mb-1">
                              Email *
                            </p>
                            <div className="h-7 rounded-lg border border-gray-200/70 bg-white/75 px-2 flex items-center text-[11px] text-gray-400">
                              name@company.com
                            </div>
                          </div>
                          <div className="p-2.5 rounded-xl border border-white/85 bg-white/55">
                            <p className="text-[11px] font-semibold text-gray-800 mb-1">
                              Mobile Number
                            </p>
                            <div className="h-7 rounded-lg border border-gray-200/70 bg-white/75 px-2 flex items-center text-[11px] text-gray-400">
                              +91 98765 43210
                            </div>
                          </div>
                          <div className="p-2.5 rounded-xl border border-white/85 bg-white/55">
                            <p className="text-[11px] font-semibold text-gray-800 mb-1">
                              Date of Birth
                            </p>
                            <div className="h-7 rounded-lg border border-gray-200/70 bg-white/75 px-2 flex items-center text-[11px] text-gray-400">
                              DD / MM / YYYY
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-gray-200/60 flex items-center justify-between text-[11px]">
                        <span className="text-emerald-600 font-medium">
                          Auto-saved
                        </span>
                        <span className="px-3 py-1 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 text-white font-medium shadow-xs">
                          Next Step →
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {heroTab === "stepper" && (
                  <div className="bg-white/70 backdrop-blur-xl rounded-2xl border border-white/85 p-4 flex-1 flex flex-col justify-between gap-3 shadow-xs">
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="px-2.5 py-1 rounded-full bg-gradient-to-r from-blue-600 to-purple-600 text-white font-semibold">
                          1. Applicant Info
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-white/70 border border-white/85 text-gray-500">
                          2. Preferences
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-white/70 border border-white/85 text-gray-500 hidden sm:inline">
                          3. Review
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-white/70 rounded-full overflow-hidden">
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
                          <div className="h-8 rounded-xl border border-white/85 bg-white/80 px-2.5 flex items-center text-xs text-gray-400">
                            Enter full name
                          </div>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium text-gray-700 mb-1">
                            Email <span className="text-red-500">*</span>
                          </p>
                          <div className="h-8 rounded-xl border border-white/85 bg-white/80 px-2.5 flex items-center text-xs text-gray-400">
                            name@company.com
                          </div>
                        </div>
                        <div className="sm:col-span-2">
                          <p className="text-[11px] font-medium text-gray-700 mb-1">
                            Mobile Number
                          </p>
                          <div className="h-8 rounded-xl border border-white/85 bg-white/80 px-2.5 flex items-center text-xs text-gray-400">
                            +91 98765 43210
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-gray-200/60 flex items-center justify-between text-xs">
                      <span className="px-3 py-1.5 rounded-xl border border-white/85 bg-white/65 text-gray-500">
                        Previous
                      </span>
                      <span className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 text-white font-medium shadow-xs">
                        Next Step →
                      </span>
                    </div>
                  </div>
                )}

                {heroTab === "print" && (
                  <div className="bg-white/80 backdrop-blur-xl rounded-2xl border border-white/90 p-4 flex-1 flex flex-col justify-between gap-3 shadow-xs">
                    <div className="flex items-center justify-between border-b border-gray-200/60 pb-2">
                      <div>
                        <p className="text-xs font-bold text-gray-900">
                          Admission &amp; Registration
                        </p>
                        <p className="text-[10px] text-gray-400">
                          A4 Portrait • Blank Printable Sheet
                        </p>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 text-[10px] font-semibold border border-purple-100">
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
                              className="w-5 h-6 border border-gray-400 rounded-xs bg-white/90"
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

                    <div className="pt-2 border-t border-gray-200/60 flex items-center justify-between text-[10px] text-gray-400">
                      <span>Margins: 15 mm</span>
                      <span>Page 1 of 1</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 4. Key Feature Highlights */}
  );
}
