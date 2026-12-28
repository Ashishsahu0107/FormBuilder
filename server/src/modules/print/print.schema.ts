import { z } from "zod";

export const PAPER_SIZES_MM: Record<string, { width: number; height: number }> = {
  A0: { width: 841, height: 1189 },
  A1: { width: 594, height: 841 },
  A2: { width: 420, height: 594 },
  A3: { width: 297, height: 420 },
  A4: { width: 210, height: 297 },
  A5: { width: 148, height: 210 },
  A6: { width: 105, height: 148 },
  Letter: { width: 215.9, height: 279.4 },
  Legal: { width: 215.9, height: 355.6 },
  Tabloid: { width: 279.4, height: 431.8 },
};

export const marginsSchema = z.object({
  top: z.number().min(0).max(100).default(15),
  right: z.number().min(0).max(100).default(15),
  bottom: z.number().min(0).max(100).default(15),
  left: z.number().min(0).max(100).default(15),
});

export const printFieldConfigSchema = z.object({
  style: z.string().optional(),
  labelPosition: z.enum(["top", "left", "hidden"]).optional(),
  width: z.enum(["full", "half", "third", "quarter", "custom"]).optional(),
  customWidthPct: z.number().min(10).max(100).optional(),
  height: z.number().min(16).max(500).optional(),
  lines: z.number().min(1).max(30).optional(),
  lineSpacing: z.number().min(4).max(40).optional(),
  borderStyle: z.enum(["solid", "dashed", "dotted", "none"]).optional(),
  borderThickness: z.number().min(0.5).max(6).optional(),
  borderRadius: z.number().min(0).max(24).optional(),
  boxWidth: z.number().min(10).max(60).optional(),
  boxHeight: z.number().min(12).max(60).optional(),
  fontSize: z.number().min(7).max(36).optional(),
  labelFontWeight: z.enum(["normal", "medium", "semibold", "bold"]).optional(),
  showNumber: z.boolean().optional(),
  showRequired: z.boolean().optional(),
  answerSpace: z.number().min(0).max(120).optional(),
  pageBreakBefore: z.boolean().optional(),
  pageBreakAfter: z.boolean().optional(),
  tableRows: z.number().min(1).max(30).optional(),
  tableCols: z.number().min(1).max(12).optional(),
  hideInPrint: z.boolean().optional(),
});

export const printSettingsSchema = z.object({
  enabled: z.boolean().default(true),
  paperSize: z
    .enum([
      "A0",
      "A1",
      "A2",
      "A3",
      "A4",
      "A5",
      "A6",
      "Letter",
      "Legal",
      "Tabloid",
      "Custom",
    ])
    .default("A4"),
  customWidth: z.number().min(50).max(2000).default(210),
  customHeight: z.number().min(50).max(2000).default(297),
  unit: z.enum(["mm", "in"]).default("mm"),
  orientation: z.enum(["portrait", "landscape"]).default("portrait"),
  margins: marginsSchema.default({ top: 15, right: 15, bottom: 15, left: 15 }),
  header: z
    .object({
      enabled: z.boolean().default(true),
      text: z.string().default(""),
      showFormTitle: z.boolean().default(true),
      showLogo: z.boolean().default(true),
      alignment: z.enum(["left", "center", "right"]).default("left"),
      spacing: z.number().min(0).max(40).default(8),
    })
    .default({
      enabled: true,
      text: "",
      showFormTitle: true,
      showLogo: true,
      alignment: "left",
      spacing: 8,
    }),
  footer: z
    .object({
      enabled: z.boolean().default(true),
      text: z.string().default(""),
      showTimestamp: z.boolean().default(false),
      alignment: z.enum(["left", "center", "right"]).default("center"),
      spacing: z.number().min(0).max(40).default(8),
    })
    .default({
      enabled: true,
      text: "",
      showTimestamp: false,
      alignment: "center",
      spacing: 8,
    }),
  pageNumbering: z
    .object({
      enabled: z.boolean().default(true),
      format: z.enum(["page_x_of_y", "page_x", "x_slash_y"]).default("page_x_of_y"),
      position: z.enum(["bottom_left", "bottom_center", "bottom_right"]).default("bottom_right"),
    })
    .default({
      enabled: true,
      format: "page_x_of_y",
      position: "bottom_right",
    }),
  scale: z.number().min(50).max(150).default(100),
  pageBackground: z.string().default("#ffffff"),
  pageBorder: z
    .object({
      enabled: z.boolean().default(false),
      color: z.string().default("#1f2937"),
      width: z.number().min(0.5).max(8).default(1),
      style: z.enum(["solid", "dashed", "dotted"]).default("solid"),
    })
    .default({
      enabled: false,
      color: "#1f2937",
      width: 1,
      style: "solid",
    }),
  layout: z
    .object({
      columns: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(1),
      fieldSpacing: z.number().min(4).max(36).default(12),
      sectionSpacing: z.number().min(6).max(48).default(16),
      showQuestionNumbers: z.boolean().default(true),
      colorMode: z.enum(["color", "grayscale"]).default("color"),
    })
    .default({
      columns: 1,
      fieldSpacing: 12,
      sectionSpacing: 16,
      showQuestionNumbers: true,
      colorMode: "color",
    }),
  defaultFieldStyle: printFieldConfigSchema.default({}),
  fields: z.record(z.string(), printFieldConfigSchema).default({}),
  printTheme: z.string().default("classic-official"),
});

export type PrintSettingsInput = z.infer<typeof printSettingsSchema>;

export const pdfExportBodySchema = z.object({
  mode: z.enum(["blank", "filled"]).default("blank"),
  submissionId: z.string().optional(),
  answers: z.record(z.string(), z.unknown()).optional(),
  printSettings: printSettingsSchema.partial().optional(),
  includeRespondentInfo: z.boolean().default(true),
});

export const bulkPdfExportBodySchema = z.object({
  submissionIds: z.array(z.string()).max(100).optional(),
  printSettings: printSettingsSchema.partial().optional(),
  includeRespondentInfo: z.boolean().default(true),
});

export const printTemplateCreateSchema = z.object({
  name: z.string().min(1, "Template name is required").max(120),
  description: z.string().max(400).optional(),
  category: z.string().max(60).default("Custom"),
  isPublic: z.boolean().default(false),
  printSettings: printSettingsSchema.partial(),
});
