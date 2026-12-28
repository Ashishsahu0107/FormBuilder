import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Monitor, Printer, PenLine, ArrowRight, RotateCcw } from "lucide-react";
import { FormRenderer } from "@/features/form-builder/components/FormRenderer";
import { PrintableFormDocument } from "@/features/form-builder/print/PrintableFormDocument";
import { mergeThemeConfig } from "@/features/form-builder/utils/themes";
import { mergePrintSettings } from "@/features/form-builder/print/paper-sizes";
import { Button } from "@/shared/components/ui/button";
import { BrandLogo } from "@/shared/components/common/BrandLogo";
import { DEMO_PRESETS } from "../constants/demoPresets";

export function DemoPage() {
  const [presetId, setPresetId] = useState<string>("admission");
  const [mode, setMode] = useState<"online" | "paper-fill" | "print-blank">(
    "online",
  );
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [resetKey, setResetKey] = useState(0);
  const [paperZoom, setPaperZoom] = useState(() =>
    typeof window !== "undefined"
      ? Math.max(0.35, Math.min(0.75, (window.innerHeight - 150) / 1123))
      : 0.65,
  );

  useEffect(() => {
    const updateZoom = () => {
      const availH = Math.max(360, window.innerHeight - 150);
      const availW = Math.max(280, window.innerWidth - 40);
      const zH = availH / 1123;
      const zW = availW / 794;
      setPaperZoom(Math.max(0.32, Math.min(0.78, Math.min(zH, zW))));
    };
    updateZoom();
    window.addEventListener("resize", updateZoom);
    return () => window.removeEventListener("resize", updateZoom);
  }, []);

  const activePreset =
    DEMO_PRESETS.find((p) => p.id === presetId) || DEMO_PRESETS[0];

  const theme = mergeThemeConfig(null);

  const printSettings = mergePrintSettings(activePreset.printOverrides);

  const handleSelectPreset = (id: string) => {
    setPresetId(id);
    setAnswers({});
    setResetKey((k) => k + 1);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Navbar */}
      <header className="no-print bg-white/90 backdrop-blur border-b border-gray-200 px-4 sm:px-6 h-14 flex items-center justify-between gap-3 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <Link to="/" className="flex items-center">
            <BrandLogo variant="light" size="sm" />
          </Link>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center bg-gray-100 p-0.5 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => setMode("online")}
            className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1.5 transition-all ${
              mode === "online"
                ? "bg-white text-gray-900 shadow-xs"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Online Stepper</span>
            <span className="sm:hidden">Online</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("paper-fill")}
            className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1.5 transition-all ${
              mode === "paper-fill"
                ? "bg-white text-gray-900 shadow-xs"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            <PenLine className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Paper Fill</span>
            <span className="sm:hidden">Fill</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("print-blank")}
            className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1.5 transition-all ${
              mode === "print-blank"
                ? "bg-white text-gray-900 shadow-xs"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Printable Sheet</span>
            <span className="sm:hidden">Print</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Link to="/register">
            <Button
              size="sm"
              className="gap-1.5 text-xs h-8 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white"
            >
              Start Free <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      </header>

      {/* Template Selector Sub-Bar */}
      <div className="no-print bg-white border-b border-gray-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 mx-auto sm:mx-0">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mr-1">
            Demo Format:
          </span>
          {DEMO_PRESETS.map((preset) => {
            const Icon = preset.icon;
            const active = preset.id === activePreset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 border transition-colors ${
                  active
                    ? "bg-blue-50 border-blue-500 text-blue-700"
                    : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {preset.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            setAnswers({});
            setResetKey((k) => k + 1);
            toast.success("Demo form reset");
          }}
          className="text-xs text-gray-500 hover:text-gray-800 inline-flex items-center gap-1 mx-auto sm:mx-0"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset Demo
        </button>
      </div>

      {/* Main Demo Stage */}
      <main
        className={`flex-1 flex justify-center ${
          mode === "online"
            ? "p-4 sm:p-6 overflow-y-auto"
            : "p-3 overflow-hidden items-center bg-slate-200/70"
        }`}
      >
        {mode === "online" ? (
          <div className="w-full max-w-3xl bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden h-fit">
            <div className="h-2 bg-gradient-to-r from-blue-600 to-purple-600" />
            <div className="p-6 sm:p-8">
              <FormRenderer
                key={`${activePreset.id}-${resetKey}`}
                schema={activePreset.schema}
                themeConfig={theme}
                mode="preview"
                initialValues={answers}
                onSubmit={async (vals) => {
                  setAnswers(vals);
                  toast.success(
                    "Demo submitted! Switch to Paper Fill to see your answers on the printable sheet.",
                  );
                }}
              />
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center overflow-hidden">
            <PrintableFormDocument
              key={`${activePreset.id}-${mode}-${resetKey}`}
              schema={activePreset.schema}
              printSettings={printSettings}
              mode={mode === "paper-fill" ? "fill" : "blank"}
              answers={answers}
              onChange={(fieldId, val) =>
                setAnswers((prev) => ({ ...prev, [fieldId]: val }))
              }
              zoom={paperZoom}
              activePage={1}
            />
          </div>
        )}
      </main>
    </div>
  );
}
