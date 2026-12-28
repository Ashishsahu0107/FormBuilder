import { useState, useMemo, useEffect } from "react";
import toast from "react-hot-toast";
import type {
  FormSchema,
  FormSection,
  FormField,
  Condition,
} from "../types/schema";
import type { FormThemeConfig } from "../types/theme";
import { mergeThemeConfig } from "@/features/form-builder/utils/themes";
import { buildThemeCssVariables, sanitizeCss } from "../utils/theme-tokens";
import {
  validateFieldValue,
  validateSchemaValues,
} from "@/features/form-builder/logic/validation";
import { evaluateFormula } from "@/features/form-builder/logic/calculation";
import { FieldRenderer } from "@/features/form-builder/fields/FieldRenderer";

interface FormRendererProps {
  schema: FormSchema;
  themeConfig?: Partial<FormThemeConfig> | null;
  mode?: "preview" | "public" | "canvas";
  saveAndContinueEnabled?: boolean;
  captchaEnabled?: boolean;
  honeypotEnabled?: boolean;
  initialValues?: Record<string, unknown>;
  initialStep?: number;
  onSaveDraft?: (
    values: Record<string, unknown>,
    currentStep: number,
  ) => Promise<string | null>;
  onSubmit?: (
    values: Record<string, unknown>,
    extra?: { captchaToken?: string; _hp_field?: string },
  ) => void;
}

function evaluateCondition(
  cond: Condition,
  values: Record<string, unknown>,
): boolean {
  const val = values[cond.fieldId];
  switch (cond.operator) {
    case "equals":
      return val === cond.value;
    case "not_equals":
      return val !== cond.value;
    case "contains":
      return Array.isArray(val)
        ? val.includes(cond.value)
        : String(val || "").includes(String(cond.value));
    case "not_contains":
      return Array.isArray(val)
        ? !val.includes(cond.value)
        : !String(val || "").includes(String(cond.value));
    case "is_empty":
      return (
        val === undefined ||
        val === null ||
        val === "" ||
        (Array.isArray(val) && val.length === 0)
      );
    case "is_not_empty":
      return (
        val !== undefined &&
        val !== null &&
        val !== "" &&
        !(Array.isArray(val) && val.length === 0)
      );
    case "greater_than":
      return Number(val) > Number(cond.value);
    case "less_than":
      return Number(val) < Number(cond.value);
    case "starts_with":
      return String(val || "").startsWith(String(cond.value || ""));
    case "ends_with":
      return String(val || "").endsWith(String(cond.value || ""));
    default:
      return false;
  }
}

export function FormRenderer({
  schema,
  themeConfig,
  mode = "public",
  saveAndContinueEnabled = false,
  captchaEnabled = false,
  honeypotEnabled = true,
  initialValues,
  initialStep = 0,
  onSaveDraft,
  onSubmit,
}: FormRendererProps) {
  const theme = useMemo(
    () =>
      mergeThemeConfig(
        (themeConfig as Partial<FormThemeConfig>) ||
          (schema.settings?.themeConfig as Partial<FormThemeConfig>),
      ),
    [themeConfig, schema.settings?.themeConfig],
  );

  const cssVars = useMemo(() => buildThemeCssVariables(theme), [theme]);
  const safeCustomCss = useMemo(
    () => sanitizeCss(theme.customCss),
    [theme.customCss],
  );

  const [values, setValues] = useState<Record<string, unknown>>(() => {
    if (initialValues) return initialValues;
    if (mode === "public" && schema.id) {
      const saved = localStorage.getItem("form-draft-" + schema.id);
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch {}
      }
    }
    return {};
  });

  const [prevInitialValues, setPrevInitialValues] = useState(initialValues);
  if (initialValues !== prevInitialValues) {
    setPrevInitialValues(initialValues);
    if (initialValues) setValues(initialValues);
  }

  useEffect(() => {
    if (mode === "public" && schema.id && Object.keys(values).length > 0) {
      localStorage.setItem("form-draft-" + schema.id, JSON.stringify(values));
    }
  }, [values, mode, schema.id]);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [currentStep, setCurrentStep] = useState(initialStep);
  const [honeypot, setHoneypot] = useState("");
  const [captchaVerified, setCaptchaVerified] = useState(false);
  const [resumeLink, setResumeLink] = useState<string | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);

  const isMultiStep =
    schema.settings?.isMultiStep &&
    schema.sections.length > 1 &&
    mode !== "canvas";

  // Build field name -> id map for calculations
  const fieldNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const sec of schema.sections) {
      for (const f of sec.fields) {
        if (f.name) map[f.name] = f.id;
      }
    }
    return map;
  }, [schema.sections]);

  // Evaluate calculations (non-circular, no eval)
  const calculatedValues = useMemo(() => {
    const calc: Record<string, number> = {};
    for (const sec of schema.sections) {
      for (const f of sec.fields) {
        if (f.type === "calculation" && f.config?.formula) {
          const { value } = evaluateFormula(
            String(f.config.formula),
            { ...values, ...calc },
            fieldNameMap,
          );
          calc[f.id] = value;
        }
      }
    }
    return calc;
  }, [schema.sections, values, fieldNameMap]);

  const mergedValues = useMemo(
    () => ({ ...values, ...calculatedValues }),
    [values, calculatedValues],
  );

  // Evaluate Conditional Logic Rules
  const { fieldOverrides, endFormMessage, jumpToSectionId } = useMemo(() => {
    const overrides: Record<
      string,
      {
        hidden?: boolean;
        disabled?: boolean;
        required?: boolean;
        value?: unknown;
      }
    > = {};
    let endMsg: string | null = null;
    let jumpTarget: string | null = null;

    if (!schema.logic) {
      return {
        fieldOverrides: overrides,
        endFormMessage: endMsg,
        jumpToSectionId: jumpTarget,
      };
    }

    for (const rule of schema.logic) {
      const conditionResults = rule.conditions.map((cond) =>
        evaluateCondition(cond, mergedValues),
      );
      const isMatch =
        rule.conditionOperator === "ANY"
          ? conditionResults.some((r) => r)
          : conditionResults.every((r) => r);

      if (isMatch) {
        for (const action of rule.actions) {
          if (action.type === "END_FORM") {
            endMsg =
              action.message ||
              "Based on your answers, this form cannot be completed.";
            continue;
          }
          if (action.type === "JUMP_TO_PAGE" && action.value) {
            jumpTarget = String(action.value);
            continue;
          }
          if (!overrides[action.fieldId]) overrides[action.fieldId] = {};
          const target = overrides[action.fieldId];
          if (action.type === "SHOW") target.hidden = false;
          if (action.type === "HIDE") target.hidden = true;
          if (action.type === "ENABLE") target.disabled = false;
          if (action.type === "DISABLE") target.disabled = true;
          if (action.type === "REQUIRE") target.required = true;
          if (action.type === "OPTIONAL") target.required = false;
          if (action.type === "SET_VALUE" && action.value !== undefined)
            target.value = action.value;
        }
      }
    }
    return {
      fieldOverrides: overrides,
      endFormMessage: endMsg,
      jumpToSectionId: jumpTarget,
    };
  }, [schema.logic, mergedValues]);

  const handleFieldChange = (fieldId: string, value: unknown) => {
    setValues((prev) => ({ ...prev, [fieldId]: value }));
    if (errors[fieldId]) {
      setErrors((prev) => {
        const n = { ...prev };
        delete n[fieldId];
        return n;
      });
    }
  };

  const validateSection = (section: FormSection): boolean => {
    const newErrors: Record<string, string> = {};
    for (const field of section.fields) {
      const ov = fieldOverrides[field.id];
      const finalHidden = ov?.hidden ?? field.hidden;
      if (finalHidden) continue;
      const err = validateFieldValue(
        field,
        mergedValues[field.id],
        ov?.required ?? field.required,
      );
      if (err) newErrors[field.id] = err;
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateForm = (): boolean => {
    const allErrors = validateSchemaValues(
      schema,
      mergedValues,
      fieldOverrides,
    );
    setErrors(allErrors);
    return Object.keys(allErrors).length === 0;
  };

  const handleNext = () => {
    if (!validateSection(schema.sections[currentStep])) return;
    if (jumpToSectionId) {
      const targetIdx = schema.sections.findIndex(
        (s) => s.id === jumpToSectionId,
      );
      if (targetIdx !== -1 && targetIdx > currentStep) {
        setCurrentStep(targetIdx);
        return;
      }
    }
    setCurrentStep((p) => Math.min(p + 1, schema.sections.length - 1));
  };

  const handlePrev = () => {
    setCurrentStep((p) => Math.max(p - 1, 0));
  };

  const handleSaveAndContinue = async () => {
    if (!onSaveDraft) return;
    setSavingDraft(true);
    try {
      const link = await onSaveDraft(mergedValues, currentStep);
      if (link) {
        setResumeLink(link);
        toast.success("Progress saved! Copy your resume link below.");
      }
    } finally {
      setSavingDraft(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "canvas" || endFormMessage) return;
    if (isMultiStep && !validateSection(schema.sections[currentStep])) return;
    if (!isMultiStep && !validateForm()) return;

    if (captchaEnabled && mode === "public" && !captchaVerified) {
      toast.error("Please complete the human verification check.");
      return;
    }

    const finalValues = { ...mergedValues };
    Object.keys(fieldOverrides).forEach((fieldId) => {
      if (fieldOverrides[fieldId].value !== undefined) {
        finalValues[fieldId] = fieldOverrides[fieldId].value;
      }
    });

    setIsSubmitting(true);
    try {
      await onSubmit?.(finalValues, {
        captchaToken: captchaVerified ? "verified_turnstile_token" : undefined,
        _hp_field: honeypot || undefined,
      });
      if (mode === "public" && schema.id) {
        localStorage.removeItem("form-draft-" + schema.id);
      }
      setSubmitted(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const sectionGapClass =
    theme.layout.sectionSpacing === "compact"
      ? "space-y-4"
      : theme.layout.sectionSpacing === "relaxed"
        ? "space-y-10"
        : "space-y-7";

  const fieldGapClass =
    theme.layout.fieldSpacing === "compact"
      ? "gap-3"
      : theme.layout.fieldSpacing === "relaxed"
        ? "gap-7"
        : "gap-5";

  const buttonSizeClass =
    theme.button.size === "sm"
      ? "px-4 py-2 text-xs"
      : theme.button.size === "lg"
        ? "px-7 py-3.5 text-base"
        : "px-5 py-2.5 text-sm";

  const buttonShadowClass =
    theme.button.shadow === "lg"
      ? "shadow-lg"
      : theme.button.shadow === "md"
        ? "shadow-md"
        : theme.button.shadow === "sm"
          ? "shadow-xs"
          : "shadow-none";

  const buttonAlignClass =
    theme.button.align === "left"
      ? "justify-start"
      : theme.button.align === "right"
        ? "justify-end"
        : "justify-center";

  const scopedStyles = `
    .fb-themed-root label {
      color: var(--fb-label);
      font-size: var(--fb-label-size);
      font-weight: var(--fb-font-weight);
    }
    .fb-themed-root input:not([type="checkbox"]):not([type="radio"]):not([type="range"]),
    .fb-themed-root textarea,
    .fb-themed-root select {
      background-color: var(--fb-input-bg);
      border-color: var(--fb-input-border);
      border-radius: var(--fb-input-radius);
      border-width: var(--fb-input-border-width);
      border-style: var(--fb-input-border-style);
      padding: var(--fb-input-py) var(--fb-input-px);
      font-size: var(--fb-input-size);
      color: var(--fb-heading);
    }
    .fb-themed-root input::placeholder,
    .fb-themed-root textarea::placeholder {
      color: var(--fb-placeholder);
    }
    .fb-themed-root input:focus,
    .fb-themed-root textarea:focus,
    .fb-themed-root select:focus {
      outline: none;
      border-color: var(--fb-input-focus);
      box-shadow: 0 0 0 2px color-mix(in srgb, var(--fb-input-focus) 20%, transparent);
    }
    .fb-themed-root input:hover:not(:focus),
    .fb-themed-root textarea:hover:not(:focus),
    .fb-themed-root select:hover:not(:focus) {
      border-color: var(--fb-input-hover);
    }
    .fb-themed-root .fb-submit-btn {
      background-color: var(--fb-btn-bg);
      color: var(--fb-btn-text);
      border-radius: var(--fb-btn-radius);
      border-color: var(--fb-btn-border-color);
      border-width: var(--fb-btn-border-width);
      border-style: solid;
    }
    .fb-themed-root .fb-submit-btn:hover:not(:disabled) {
      background-color: var(--fb-btn-hover);
    }
    .fb-themed-root [data-live-input-style="outlined"] input:not([type="checkbox"]):not([type="radio"]):not([type="range"]),
    .fb-themed-root [data-live-input-style="outlined"] textarea,
    .fb-themed-root [data-live-input-style="outlined"] select {
      border-width: 2px;
      background-color: #ffffff;
    }
    .fb-themed-root [data-live-input-style="underline"] input:not([type="checkbox"]):not([type="radio"]):not([type="range"]),
    .fb-themed-root [data-live-input-style="underline"] textarea,
    .fb-themed-root [data-live-input-style="underline"] select {
      border-top-width: 0;
      border-left-width: 0;
      border-right-width: 0;
      border-bottom-width: 2px;
      border-radius: 0;
      background-color: transparent;
      padding-left: 2px;
      padding-right: 2px;
    }
    .fb-themed-root [data-live-input-style="filled"] input:not([type="checkbox"]):not([type="radio"]):not([type="range"]),
    .fb-themed-root [data-live-input-style="filled"] textarea,
    .fb-themed-root [data-live-input-style="filled"] select {
      border-color: transparent;
      background-color: #f3f4f6;
    }
    .fb-themed-root [data-live-input-style="filled"] input:focus,
    .fb-themed-root [data-live-input-style="filled"] textarea:focus,
    .fb-themed-root [data-live-input-style="filled"] select:focus {
      background-color: #ffffff;
      border-color: var(--fb-input-focus);
    }
    ${safeCustomCss}
  `;

  if (submitted) {
    return (
      <div className="fb-themed-root text-center py-14" style={cssVars}>
        <style>{scopedStyles}</style>
        <div
          className="w-14 h-14 rounded-full mx-auto mb-4 flex items-center justify-center text-white text-2xl font-bold"
          style={{ backgroundColor: theme.colors.success }}
        >
          ✓
        </div>
        <h2
          className="text-2xl font-bold mb-2"
          style={{ color: theme.colors.headingText }}
        >
          {theme.branding.thankYouTitle || "Thank you!"}
        </h2>
        <p style={{ color: theme.colors.bodyText }}>
          {theme.branding.thankYouMessage ||
            schema.settings?.successMessage ||
            "Your submission has been received."}
        </p>
      </div>
    );
  }

  const activeSections = isMultiStep
    ? [schema.sections[currentStep]]
    : schema.sections;

  const logoSrc = theme.branding.logoUrl || schema.settings?.logoUrl;

  return (
    <form
      onSubmit={handleSubmit}
      className={`fb-themed-root ${sectionGapClass}`}
      style={{
        ...cssVars,
        lineHeight: theme.typography.lineHeight,
        letterSpacing: `${theme.typography.letterSpacing}px`,
        textAlign: theme.typography.textAlign,
      }}
    >
      <style>{scopedStyles}</style>

      {/* Honeypot Anti-Spam Field */}
      {honeypotEnabled && mode === "public" && (
        <input
          type="text"
          name="_hp_field"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />
      )}

      {/* Header Image */}
      {theme.branding.headerImageUrl && mode !== "canvas" && (
        <div className="rounded-lg overflow-hidden mb-4">
          <img
            src={theme.branding.headerImageUrl}
            alt="Form header"
            className="w-full max-h-48 object-cover"
          />
        </div>
      )}

      {/* Title & Branding */}
      {(schema.title || logoSrc || theme.branding.companyName) &&
        mode !== "canvas" && (
          <div className="mb-6">
            {logoSrc && (
              <img
                src={logoSrc}
                alt="Form logo"
                className={`h-11 mb-3 object-contain ${
                  theme.typography.textAlign === "center"
                    ? "mx-auto"
                    : theme.typography.textAlign === "right"
                      ? "ml-auto"
                      : ""
                }`}
              />
            )}
            {theme.branding.companyName && (
              <p
                className="text-xs font-semibold uppercase tracking-wider mb-1"
                style={{ color: theme.colors.primary }}
              >
                {theme.branding.companyName}
              </p>
            )}
            {schema.title && (
              <h1
                className="font-bold"
                style={{
                  color: theme.colors.headingText,
                  fontSize: `${theme.typography.headingSize}px`,
                }}
              >
                {schema.title}
              </h1>
            )}
            {schema.description && (
              <p
                className="mt-2"
                style={{
                  color: theme.colors.bodyText,
                  fontSize: `${theme.typography.bodySize}px`,
                }}
              >
                {schema.description}
              </p>
            )}
          </div>
        )}

      {/* Professional Connected Multi-Step Stepper */}
      {isMultiStep && (
        <div className="mb-6 bg-gray-50/80 border border-gray-200/80 rounded-xl p-4">
          <div className="flex items-center justify-between gap-2 overflow-x-auto">
            {schema.sections.map((sec, idx) => {
              const isCompleted = idx < currentStep;
              const isActive = idx === currentStep;
              return (
                <div
                  key={sec.id}
                  className={`flex items-center ${
                    idx < schema.sections.length - 1
                      ? "flex-1 min-w-[120px]"
                      : "shrink-0"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (isCompleted) setCurrentStep(idx);
                    }}
                    className={`flex items-center gap-2.5 text-left group ${
                      isCompleted ? "cursor-pointer" : "cursor-default"
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 transition-all ${
                        isActive
                          ? "text-white ring-4 ring-blue-100 shadow-xs"
                          : isCompleted
                            ? "text-white"
                            : "bg-white border-2 border-gray-300 text-gray-400"
                      }`}
                      style={
                        isActive || isCompleted
                          ? { backgroundColor: theme.colors.primary }
                          : undefined
                      }
                    >
                      {isCompleted ? "✓" : idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`text-[10px] uppercase tracking-wider font-semibold ${
                          isActive
                            ? "text-blue-600"
                            : isCompleted
                              ? "text-emerald-600"
                              : "text-gray-400"
                        }`}
                      >
                        {isCompleted
                          ? "Completed"
                          : isActive
                            ? `Step ${idx + 1} of ${schema.sections.length}`
                            : `Step ${idx + 1}`}
                      </p>
                      <p
                        className={`text-xs font-semibold truncate max-w-[140px] ${
                          isActive || isCompleted
                            ? "text-gray-900"
                            : "text-gray-500"
                        }`}
                      >
                        {sec.title || `Step ${idx + 1}`}
                      </p>
                    </div>
                  </button>

                  {idx < schema.sections.length - 1 && (
                    <div className="flex-1 h-0.5 mx-3 bg-gray-200 rounded-full overflow-hidden min-w-[20px]">
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: isCompleted ? "100%" : "0%",
                          backgroundColor: theme.colors.primary,
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* End Form Logic Message */}
      {endFormMessage ? (
        <div className="p-6 rounded-xl border border-amber-200 bg-amber-50 text-center space-y-2">
          <p className="text-sm font-semibold text-amber-900">
            {endFormMessage}
          </p>
        </div>
      ) : (
        activeSections.map((section) => (
          <SectionRenderer
            key={section.id}
            section={section}
            values={mergedValues}
            errors={errors}
            onChange={handleFieldChange}
            mode={mode}
            fieldOverrides={fieldOverrides}
            fieldGapClass={fieldGapClass}
            theme={theme}
          />
        ))
      )}

      {/* CAPTCHA Check */}
      {captchaEnabled && mode === "public" && !endFormMessage && (
        <div className="p-3.5 rounded-lg border border-gray-200 bg-gray-50 flex items-center justify-between">
          <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium text-gray-700">
            <input
              type="checkbox"
              checked={captchaVerified}
              onChange={(e) => setCaptchaVerified(e.target.checked)}
              className="w-4 h-4 rounded"
            />
            Verify you are human
          </label>
          <span className="text-[10px] text-gray-400 uppercase tracking-wider">
            Anti-Spam Protected
          </span>
        </div>
      )}

      {/* Save & Continue Link */}
      {resumeLink && (
        <div className="p-3.5 rounded-lg border border-blue-200 bg-blue-50 text-xs space-y-1.5">
          <p className="font-semibold text-blue-900">
            Resume your form anytime with this link:
          </p>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={resumeLink}
              className="flex-1 bg-white border border-blue-200 rounded px-2 py-1 text-xs font-mono"
            />
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(resumeLink);
                toast.success("Resume link copied");
              }}
              className="px-2.5 py-1 bg-blue-600 text-white rounded text-xs"
            >
              Copy
            </button>
          </div>
        </div>
      )}

      {/* Submit / Navigation */}
      {mode !== "canvas" && !endFormMessage && (
        <div className="pt-5 border-t border-gray-200/60 space-y-3">
          {isMultiStep ? (
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handlePrev}
                disabled={currentStep === 0 || isSubmitting}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-gray-300 bg-white text-gray-700 disabled:opacity-40"
              >
                Previous
              </button>
              <div className="flex items-center gap-2">
                {saveAndContinueEnabled && onSaveDraft && (
                  <button
                    type="button"
                    disabled={savingDraft}
                    onClick={handleSaveAndContinue}
                    className="px-3 py-2 text-xs font-medium rounded-lg border border-gray-300 bg-white text-gray-600 hover:bg-gray-50"
                  >
                    {savingDraft ? "Saving..." : "Save & Continue Later"}
                  </button>
                )}
                {currentStep === schema.sections.length - 1 ? (
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`fb-submit-btn font-medium transition-colors ${buttonSizeClass} ${buttonShadowClass}`}
                  >
                    {isSubmitting
                      ? "Submitting..."
                      : theme.button.text ||
                        schema.settings?.submitButtonText ||
                        "Submit"}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNext}
                    className={`fb-submit-btn font-medium transition-colors ${buttonSizeClass} ${buttonShadowClass}`}
                  >
                    Next Step
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className={`flex flex-col gap-2`}>
              <div className={`flex ${buttonAlignClass}`}>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`fb-submit-btn font-medium transition-colors ${
                    theme.button.width === "full" ? "w-full" : ""
                  } ${buttonSizeClass} ${buttonShadowClass}`}
                >
                  {isSubmitting
                    ? "Submitting..."
                    : theme.button.text ||
                      schema.settings?.submitButtonText ||
                      "Submit"}
                </button>
              </div>
              {saveAndContinueEnabled && onSaveDraft && (
                <button
                  type="button"
                  disabled={savingDraft}
                  onClick={handleSaveAndContinue}
                  className="text-xs text-gray-500 hover:text-blue-600 underline self-center"
                >
                  {savingDraft ? "Saving progress..." : "Save & Continue Later"}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Footer */}
      {theme.branding.footerText && mode !== "canvas" && (
        <div
          className="pt-4 text-xs text-center border-t border-gray-200/50"
          style={{ color: theme.colors.secondary }}
        >
          {theme.branding.footerText}
        </div>
      )}
    </form>
  );
}

function SectionRenderer({
  section,
  values,
  errors,
  onChange,
  mode,
  fieldOverrides,
  fieldGapClass,
  theme,
}: {
  section: FormSection;
  values: Record<string, unknown>;
  errors: Record<string, string>;
  onChange: (fieldId: string, value: unknown) => void;
  mode: "preview" | "public" | "canvas";
  fieldOverrides: Record<string, any>;
  fieldGapClass: string;
  theme: FormThemeConfig;
}) {
  const cols = section.columns || theme.layout.columns || 1;
  const hasLiveWidthOverrides = section.fields.some(
    (f) => f.liveDisplay?.width && f.liveDisplay.width !== "full",
  );
  const gridClass =
    cols === 4
      ? "grid-cols-1 md:grid-cols-4"
      : cols === 3
        ? "grid-cols-1 md:grid-cols-3"
        : cols === 2
          ? "grid-cols-1 md:grid-cols-2"
          : hasLiveWidthOverrides
            ? "grid-cols-1 md:grid-cols-6"
            : "grid-cols-1";

  return (
    <div className="space-y-4">
      {section.title && (
        <div className="border-b border-gray-200/70 pb-2">
          <h3
            className="text-lg font-semibold"
            style={{ color: theme.colors.headingText }}
          >
            {section.title}
          </h3>
          {section.description && (
            <p
              className="mt-1"
              style={{
                color: theme.colors.bodyText,
                fontSize: `${theme.typography.bodySize}px`,
              }}
            >
              {section.description}
            </p>
          )}
        </div>
      )}
      <div className={`grid ${fieldGapClass} ${gridClass}`}>
        {section.fields.map((field) => {
          const overrides = fieldOverrides[field.id] || {};
          const finalHidden = overrides.hidden ?? field.hidden;
          if (finalHidden && mode !== "canvas") return null;

          const fieldProps = {
            ...field,
            disabled: overrides.disabled ?? field.disabled,
            required: overrides.required ?? field.required,
            hidden: finalHidden,
          };

          const val =
            overrides.value !== undefined ? overrides.value : values[field.id];

          const getRenderedSpanClass = () => {
            const liveW = field.liveDisplay?.width;
            if (liveW && cols <= 1 && hasLiveWidthOverrides) {
              if (liveW === "half") return "col-span-1 md:col-span-3";
              if (liveW === "third") return "col-span-1 md:col-span-2";
              return "col-span-full";
            }
            if (cols <= 1) return hasLiveWidthOverrides ? "col-span-full" : "col-span-full";
            if (field.layout?.colSpan) {
              const span = Math.min(cols, Math.max(1, field.layout.colSpan));
              if (span >= cols) return "col-span-full";
              if (span === 3) return "col-span-1 md:col-span-3";
              if (span === 2) return "col-span-1 md:col-span-2";
              return "col-span-1";
            }
            const effW = liveW || field.layout?.width;
            if (effW === "half") {
              return cols >= 3 ? "col-span-1 md:col-span-2" : "col-span-1";
            }
            if (effW === "third" || effW === "quarter") {
              return "col-span-1";
            }
            return "col-span-full";
          };

          const freeW =
            field.layout?.widthPct ?? field.layout?.customWidth;
          const freeX = field.layout?.xPct;

          return (
            <div
              key={field.id}
              className={getRenderedSpanClass()}
              style={{
                width:
                  freeW && cols <= 1
                    ? `${Math.max(20, Math.min(100, freeW))}%`
                    : undefined,
                marginLeft:
                  freeX !== undefined && cols <= 1
                    ? `${Math.max(0, Math.min(100 - (freeW || 100), freeX))}%`
                    : undefined,
                maxWidth: "100%",
                minHeight: field.layout?.minHeight
                  ? `${field.layout.minHeight}px`
                  : undefined,
              }}
            >
              <FieldRenderer
                field={fieldProps as FormField}
                value={val}
                allValues={values}
                onChange={(v) => onChange(field.id, v)}
                error={errors[field.id]}
                mode={mode}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
