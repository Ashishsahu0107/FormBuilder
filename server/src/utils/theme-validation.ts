import { z } from "zod";

const colorString = z.string().max(60);

export function sanitizeCustomCss(css?: string): string {
  if (!css) return "";
  // Strip dangerous CSS constructs (XSS, external imports, expressions, behaviors)
  const blockedPatterns = [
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
  for (const pattern of blockedPatterns) {
    cleaned = cleaned.replace(pattern, "/* blocked */");
  }
  return cleaned.slice(0, 8000);
}

export const themeConfigSchema = z.object({
  id: z.string().optional(),
  name: z.string().max(100).optional(),
  colors: z
    .object({
      primary: colorString,
      secondary: colorString,
      background: colorString,
      surface: colorString,
      headingText: colorString,
      bodyText: colorString,
      labelText: colorString,
      placeholderText: colorString,
      inputBg: colorString,
      inputBorder: colorString,
      buttonBg: colorString,
      buttonText: colorString,
      error: colorString,
      success: colorString,
    })
    .partial()
    .optional(),
  typography: z
    .object({
      fontFamily: z.string().max(80),
      headingSize: z.number().min(16).max(48),
      bodySize: z.number().min(12).max(24),
      labelSize: z.number().min(11).max(20),
      inputSize: z.number().min(12).max(22),
      fontWeight: z.enum(["400", "500", "600", "700"]),
      lineHeight: z.number().min(1).max(2.5),
      letterSpacing: z.number().min(-2).max(6),
      textAlign: z.enum(["left", "center", "right"]),
    })
    .partial()
    .optional(),
  layout: z
    .object({
      style: z.enum(["classic", "card", "minimal", "full", "centered"]),
      formWidth: z.enum(["sm", "md", "lg", "full"]),
      columns: z.union([z.literal(1), z.literal(2)]),
      contentAlign: z.enum(["left", "center"]),
      fieldSpacing: z.enum(["compact", "normal", "relaxed"]),
      sectionSpacing: z.enum(["compact", "normal", "relaxed"]),
    })
    .partial()
    .optional(),
  inputs: z
    .object({
      height: z.enum(["sm", "md", "lg"]),
      width: z.enum(["full", "auto"]),
      borderRadius: z.number().min(0).max(32),
      borderWidth: z.number().min(0).max(6),
      borderColor: colorString,
      borderStyle: z.enum(["solid", "dashed", "none"]),
      paddingX: z.number().min(4).max(28),
      paddingY: z.number().min(4).max(20),
      focusColor: colorString,
      hoverBorderColor: colorString,
    })
    .partial()
    .optional(),
  button: z
    .object({
      text: z.string().max(60),
      bgColor: colorString,
      textColor: colorString,
      size: z.enum(["sm", "md", "lg"]),
      borderRadius: z.number().min(0).max(32),
      width: z.enum(["auto", "full"]),
      align: z.enum(["left", "center", "right"]),
      hoverBgColor: colorString,
      shadow: z.enum(["none", "sm", "md", "lg"]),
      borderColor: colorString,
      borderWidth: z.number().min(0).max(4),
    })
    .partial()
    .optional(),
  branding: z
    .object({
      bgType: z.enum(["solid", "gradient", "image"]),
      bgGradient: z.string().max(300),
      bgImage: z.string().max(2_500_000),
      bgPosition: z.enum(["center", "top", "cover", "contain"]),
      overlayColor: colorString,
      overlayOpacity: z.number().min(0).max(0.95),
      logoUrl: z.string().max(2_500_000),
      headerImageUrl: z.string().max(2_500_000),
      companyName: z.string().max(120),
      footerText: z.string().max(300),
      thankYouTitle: z.string().max(120),
      thankYouMessage: z.string().max(500),
    })
    .partial()
    .optional(),
  customCss: z.string().max(10000).optional(),
});
