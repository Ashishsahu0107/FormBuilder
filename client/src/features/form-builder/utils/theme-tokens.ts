import type { CSSProperties } from "react";
import type { FormThemeConfig } from "../types/theme";

export function sanitizeCss(css?: string): string {
  if (!css) return "";
  const blocked = [
    /@import/gi,
    /expression\s*\(/gi,
    /javascript\s*:/gi,
    /vbscript\s*:/gi,
    /behavior\s*:/gi,
    /-moz-binding/gi,
    /<\/?script/gi,
    /<\/?style/gi,
  ];
  let cleaned = css;
  for (const p of blocked) {
    cleaned = cleaned.replace(p, "/* blocked */");
  }
  return cleaned;
}

export function buildThemeCssVariables(
  theme: FormThemeConfig,
): CSSProperties {
  return {
    "--fb-primary": theme.colors.primary,
    "--fb-secondary": theme.colors.secondary,
    "--fb-bg": theme.colors.background,
    "--fb-surface": theme.colors.surface,
    "--fb-heading": theme.colors.headingText,
    "--fb-body": theme.colors.bodyText,
    "--fb-label": theme.colors.labelText,
    "--fb-placeholder": theme.colors.placeholderText,
    "--fb-input-bg": theme.colors.inputBg,
    "--fb-input-border": theme.inputs.borderColor || theme.colors.inputBorder,
    "--fb-input-focus": theme.inputs.focusColor || theme.colors.primary,
    "--fb-input-hover": theme.inputs.hoverBorderColor,
    "--fb-input-radius": `${theme.inputs.borderRadius}px`,
    "--fb-input-border-width": `${theme.inputs.borderWidth}px`,
    "--fb-input-border-style": theme.inputs.borderStyle,
    "--fb-input-px": `${theme.inputs.paddingX}px`,
    "--fb-input-py": `${theme.inputs.paddingY}px`,
    "--fb-btn-bg": theme.button.bgColor || theme.colors.buttonBg,
    "--fb-btn-text": theme.button.textColor || theme.colors.buttonText,
    "--fb-btn-hover": theme.button.hoverBgColor,
    "--fb-btn-radius": `${theme.button.borderRadius}px`,
    "--fb-btn-border-color": theme.button.borderColor,
    "--fb-btn-border-width": `${theme.button.borderWidth}px`,
    "--fb-error": theme.colors.error,
    "--fb-success": theme.colors.success,
    "--fb-font": `'${theme.typography.fontFamily}', sans-serif`,
    "--fb-heading-size": `${theme.typography.headingSize}px`,
    "--fb-body-size": `${theme.typography.bodySize}px`,
    "--fb-label-size": `${theme.typography.labelSize}px`,
    "--fb-input-size": `${theme.typography.inputSize}px`,
    "--fb-font-weight": theme.typography.fontWeight,
    "--fb-line-height": String(theme.typography.lineHeight),
    "--fb-letter-spacing": `${theme.typography.letterSpacing}px`,
    fontFamily: `'${theme.typography.fontFamily}', sans-serif`,
  } as CSSProperties;
}

export function buildBackgroundStyle(theme: FormThemeConfig): CSSProperties {
  const { bgType, bgGradient, bgImage, bgPosition } = theme.branding;
  if (bgType === "gradient") {
    return { background: bgGradient || theme.colors.background };
  }
  if (bgType === "image" && bgImage) {
    return {
      backgroundColor: theme.colors.background,
      backgroundImage: `url("${bgImage}")`,
      backgroundSize:
        bgPosition === "contain"
          ? "contain"
          : bgPosition === "cover"
            ? "cover"
            : "cover",
      backgroundPosition: bgPosition === "top" ? "top center" : "center center",
      backgroundRepeat: "no-repeat",
    };
  }
  return { backgroundColor: theme.colors.background };
}

export function getFormWidthClass(width: FormThemeConfig["layout"]["formWidth"]) {
  switch (width) {
    case "sm":
      return "max-w-lg";
    case "lg":
      return "max-w-4xl";
    case "full":
      return "max-w-full";
    case "md":
    default:
      return "max-w-2xl";
  }
}
