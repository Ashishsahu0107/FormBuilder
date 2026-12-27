import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  Monitor,
  Printer,
  PenLine,
  ArrowRight,
  RotateCcw,
  GraduationCap,
  Briefcase,
  Stethoscope,
} from "lucide-react";
import { FormRenderer } from "@/features/form-builder/components/FormRenderer";
import { PrintableFormDocument } from "@/features/form-builder/print/PrintableFormDocument";
import { mergeThemeConfig } from "@/features/form-builder/utils/themes";
import { mergePrintSettings } from "@/features/form-builder/print/paper-sizes";
import { Button } from "@/shared/components/ui/button";
import { BrandLogo } from "@/shared/components/common/BrandLogo";
import type { FormSchema } from "@/features/form-builder/types/schema";
import type { PrintSettings } from "@/features/form-builder/types/print";

interface DemoPreset {
  id: string;
  label: string;
  icon: any;
  schema: FormSchema;
  printOverrides: Partial<PrintSettings>;
}

const DEMO_PRESETS: DemoPreset[] = [
  {
    id: "admission",
    label: "University Admission",
    icon: GraduationCap,
    schema: {
      id: "demo_admission_form",
      version: 1,
      title: "University Admission Application",
      description:
        "Complete all required sections carefully. Available in both online stepper and A4 printable formats.",
      settings: {
        submitButtonText: "Submit Application",
        successMessage:
          "Your demo admission application has been captured! Sign up free to collect real responses.",
        isMultiStep: true,
        paperLayout: {
          enabled: true,
          paperSize: "A4",
          orientation: "portrait",
        },
      },
      logic: [],
      sections: [
        {
          id: "adm_step_1",
          title: "Applicant Details",
          description: "Basic personal and contact information",
          columns: 2,
          fields: [
            {
              id: "adm_name",
              type: "text",
              name: "full_name",
              label: "Applicant Full Name",
              placeholder: "e.g. Aarav Sharma",
              required: true,
              layout: { width: "half" },
            },
            {
              id: "adm_email",
              type: "email",
              name: "email",
              label: "Email Address",
              placeholder: "applicant@university.edu",
              required: true,
              layout: { width: "half" },
            },
            {
              id: "adm_phone",
              type: "phone",
              name: "phone",
              label: "Mobile Number",
              placeholder: "+91 98765 43210",
              required: true,
              layout: { width: "half" },
            },
            {
              id: "adm_dob",
              type: "dob",
              name: "dob",
              label: "Date of Birth",
              required: true,
              layout: { width: "half" },
            },
            {
              id: "adm_gender",
              type: "radio",
              name: "gender",
              label: "Gender",
              options: [
                { label: "Male", value: "male" },
                { label: "Female", value: "female" },
                { label: "Other", value: "other" },
              ],
              layout: { width: "half" },
            },
            {
              id: "adm_category",
              type: "select",
              name: "program_level",
              label: "Program Level",
              options: [
                { label: "Undergraduate (B.Tech / B.Sc)", value: "ug" },
                { label: "Postgraduate (M.Tech / MBA)", value: "pg" },
                { label: "Doctoral (Ph.D)", value: "phd" },
              ],
              required: true,
              layout: { width: "half" },
            },
            {
              id: "adm_address",
              type: "address",
              name: "address",
              label: "Permanent Correspondence Address",
              layout: { width: "full" },
            },
          ],
        },
        {
          id: "adm_step_2",
          title: "Academic & Declaration",
          description: "Program preference and applicant declaration",
          columns: 1,
          fields: [
            {
              id: "adm_program",
              type: "radio",
              name: "department",
              label: "Preferred Department",
              options: [
                { label: "Computer Science & AI", value: "cs" },
                { label: "Data Science & Analytics", value: "ds" },
                { label: "Business Administration", value: "mba" },
              ],
              required: true,
            },
            {
              id: "adm_facilities",
              type: "checkbox",
              name: "facilities",
              label: "Additional Campus Services",
              options: [
                { label: "Hostel Accommodation", value: "hostel" },
                { label: "Scholarship Consideration", value: "scholarship" },
                { label: "Campus Transport", value: "transport" },
              ],
            },
            {
              id: "adm_sop",
              type: "textarea",
              name: "statement",
              label: "Statement of Purpose",
              placeholder:
                "Briefly describe your academic background and career goals...",
            },
            {
              id: "adm_sig",
              type: "signature",
              name: "signature",
              label: "Applicant Signature",
              required: true,
            },
          ],
        },
      ],
    },
    printOverrides: {
      paperSize: "A4",
      orientation: "portrait",
      pageBorder: {
        enabled: true,
        color: "#1e3a8a",
        width: 1.5,
        style: "solid",
      },
      margins: { top: 10, right: 12, bottom: 10, left: 12 },
      layout: {
        columns: 2,
        fieldSpacing: 8,
        sectionSpacing: 10,
        showQuestionNumbers: true,
        colorMode: "color",
      },
      fields: {
        adm_name: { style: "box", width: "half", height: 26, answerSpace: 2 },
        adm_email: { style: "box", width: "half", height: 26, answerSpace: 2 },
        adm_phone: {
          style: "digit_boxes",
          width: "half",
          boxWidth: 16,
          boxHeight: 20,
          answerSpace: 2,
        },
        adm_dob: {
          style: "ddmmyyyy",
          width: "half",
          boxWidth: 16,
          boxHeight: 20,
          answerSpace: 2,
        },
        adm_gender: { style: "horizontal", width: "half", answerSpace: 2 },
        adm_category: {
          style: "empty_box",
          width: "half",
          height: 26,
          answerSpace: 2,
        },
        adm_address: {
          style: "multiple_lines",
          lines: 2,
          lineSpacing: 18,
          width: "full",
          answerSpace: 2,
        },
        adm_program: { style: "horizontal", width: "full", answerSpace: 2 },
        adm_facilities: { style: "inline", width: "full", answerSpace: 2 },
        adm_sop: {
          style: "ruled",
          lines: 2,
          lineSpacing: 18,
          width: "full",
          answerSpace: 2,
        },
        adm_sig: {
          style: "signature_date",
          width: "full",
          height: 38,
          answerSpace: 0,
        },
      },
    },
  },
  {
    id: "job",
    label: "Job Application",
    icon: Briefcase,
    schema: {
      id: "demo_job_form",
      version: 1,
      title: "Candidate Job Application",
      description: "Apply for open engineering and product roles.",
      settings: {
        submitButtonText: "Submit Application",
        successMessage: "Application received in demo mode!",
        isMultiStep: true,
      },
      logic: [],
      sections: [
        {
          id: "job_step_1",
          title: "Candidate Profile",
          columns: 2,
          fields: [
            {
              id: "job_name",
              type: "text",
              name: "candidate_name",
              label: "Full Name",
              placeholder: "Enter your full name",
              required: true,
              layout: { width: "half" },
            },
            {
              id: "job_email",
              type: "email",
              name: "email",
              label: "Email",
              placeholder: "you@example.com",
              required: true,
              layout: { width: "half" },
            },
            {
              id: "job_portfolio",
              type: "url",
              name: "portfolio",
              label: "Portfolio / LinkedIn URL",
              placeholder: "https://linkedin.com/in/...",
              layout: { width: "full" },
            },
            {
              id: "job_exp",
              type: "number",
              name: "experience_years",
              label: "Years of Experience",
              placeholder: "e.g. 4",
              layout: { width: "half" },
            },
            {
              id: "job_role",
              type: "select",
              name: "role",
              label: "Position Applied For",
              options: [
                { label: "Full-Stack Engineer", value: "fullstack" },
                { label: "Product Designer", value: "designer" },
                { label: "QA Automation Lead", value: "qa" },
              ],
              required: true,
              layout: { width: "half" },
            },
          ],
        },
        {
          id: "job_step_2",
          title: "Skills & Confirmation",
          columns: 1,
          fields: [
            {
              id: "job_skills",
              type: "checkbox",
              name: "skills",
              label: "Core Technical Skills",
              options: [
                { label: "React / TypeScript", value: "react" },
                { label: "Node.js / Express", value: "node" },
                { label: "MongoDB", value: "mongo" },
                { label: "UI/UX Design", value: "uiux" },
              ],
            },
            {
              id: "job_rating",
              type: "rating",
              name: "self_rating",
              label: "Rate Your Overall Readiness",
            },
            {
              id: "job_sig",
              type: "signature",
              name: "signature",
              label: "Candidate Signature",
            },
          ],
        },
      ],
    },
    printOverrides: {
      paperSize: "Letter",
      orientation: "portrait",
      layout: {
        columns: 2,
        fieldSpacing: 12,
        sectionSpacing: 16,
        showQuestionNumbers: true,
        colorMode: "grayscale",
      },
      fields: {
        job_name: { style: "underline", width: "half" },
        job_email: { style: "underline", width: "half" },
        job_portfolio: { style: "box", width: "full" },
        job_exp: { style: "small_box", width: "half" },
        job_role: { style: "option_list", width: "half" },
        job_skills: { style: "grid", width: "full" },
        job_rating: { style: "numbered_circles", width: "full" },
        job_sig: { style: "signature_line", width: "full" },
      },
    },
  },
  {
    id: "medical",
    label: "Patient Intake",
    icon: Stethoscope,
    schema: {
      id: "demo_medical_form",
      version: 1,
      title: "Patient Medical Intake Form",
      description: "Confidential clinic registration & health screening form.",
      settings: {
        submitButtonText: "Complete Intake",
        successMessage: "Patient intake captured in demo mode!",
        isMultiStep: true,
      },
      logic: [],
      sections: [
        {
          id: "med_step_1",
          title: "Patient Information",
          columns: 2,
          fields: [
            {
              id: "med_name",
              type: "text",
              name: "patient_name",
              label: "Patient Full Name",
              placeholder: "Enter patient name",
              required: true,
              layout: { width: "half" },
            },
            {
              id: "med_dob",
              type: "dob",
              name: "dob",
              label: "Date of Birth",
              required: true,
              layout: { width: "half" },
            },
            {
              id: "med_phone",
              type: "phone",
              name: "emergency_phone",
              label: "Emergency Contact Number",
              required: true,
              layout: { width: "full" },
            },
          ],
        },
        {
          id: "med_step_2",
          title: "Medical Screening",
          columns: 1,
          fields: [
            {
              id: "med_conditions",
              type: "checkbox",
              name: "conditions",
              label: "Existing Conditions (Check all that apply)",
              options: [
                { label: "Diabetes", value: "diabetes" },
                { label: "Hypertension", value: "hypertension" },
                { label: "Asthma", value: "asthma" },
                { label: "Known Drug Allergies", value: "allergies" },
              ],
            },
            {
              id: "med_notes",
              type: "textarea",
              name: "symptoms",
              label: "Current Symptoms / Medications",
              placeholder: "List any current medications or symptoms...",
            },
            {
              id: "med_sig",
              type: "signature",
              name: "consent_sig",
              label: "Patient / Guardian Consent Signature",
              required: true,
            },
          ],
        },
      ],
    },
    printOverrides: {
      paperSize: "A4",
      orientation: "portrait",
      pageBorder: {
        enabled: true,
        color: "#0f766e",
        width: 1.2,
        style: "solid",
      },
      layout: {
        columns: 2,
        fieldSpacing: 12,
        sectionSpacing: 16,
        showQuestionNumbers: true,
        colorMode: "color",
      },
      fields: {
        med_name: { style: "box", width: "half" },
        med_dob: { style: "ddmmyyyy", width: "half" },
        med_phone: { style: "digit_boxes", width: "full" },
        med_conditions: { style: "grid", width: "full" },
        med_notes: { style: "ruled", lines: 3, width: "full" },
        med_sig: { style: "signature_date", width: "full" },
      },
    },
  },
];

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
