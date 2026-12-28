import type {
  FormField,
  LiveDisplaySettings,
  PrintDisplaySettings,
  PrintDisplayStyle,
} from "@/features/form-builder/types/schema";
import type {
  PrintableFieldStyle,
  PrintFieldConfig,
} from "@/features/form-builder/types/print";

export const LIVE_INPUT_STYLE_OPTIONS: {
  value: NonNullable<LiveDisplaySettings["inputStyle"]>;
  label: string;
}[] = [
  { value: "default", label: "Default" },
  { value: "outlined", label: "Outlined" },
  { value: "underline", label: "Underline" },
  { value: "filled", label: "Filled" },
];

export const PRINT_DISPLAY_STYLE_OPTIONS: {
  value: PrintDisplayStyle;
  label: string;
}[] = [
  { value: "writing_line", label: "Writing Line" },
  { value: "char_boxes", label: "Character Boxes" },
  { value: "rectangle_box", label: "Rectangle Box" },
  { value: "table_cell", label: "Table Cell" },
  { value: "blank_area", label: "Blank Area" },
  { value: "checkbox", label: "Checkbox" },
  { value: "signature_area", label: "Signature Area" },
  { value: "photo_placeholder", label: "Photo Placeholder" },
];

export function mapPrintDisplayStyleToPrintableStyle(
  displayStyle: PrintDisplayStyle,
  fieldType: string,
  lines?: number,
): PrintableFieldStyle {
  switch (displayStyle) {
    case "writing_line":
      if (fieldType === "textarea") return "ruled";
      return (lines ?? 1) > 1 ? "multiple_lines" : "underline";
    case "char_boxes":
      return fieldType === "phone" ||
        fieldType === "date" ||
        fieldType === "dob"
        ? "digit_boxes"
        : "char_boxes";
    case "rectangle_box":
      return fieldType === "textarea" ? "blank_rectangle" : "box";
    case "table_cell":
      return "table_bordered";
    case "blank_area":
      return fieldType === "textarea" ? "large_multiline" : "large_box";
    case "checkbox":
      return fieldType === "select" || fieldType === "multiselect"
        ? "checkbox_list"
        : "square_boxes";
    case "signature_area":
      return "signature_box";
    case "photo_placeholder":
      return "attachment";
    default:
      return "underline";
  }
}

export function resolveEffectivePrintConfig(
  field: FormField,
  printSettingsFieldConfig?: PrintFieldConfig,
  defaultFieldStyle?: PrintFieldConfig,
): PrintFieldConfig {
  const pd: PrintDisplaySettings | undefined = field.printDisplay;
  const merged: PrintFieldConfig = {
    ...(defaultFieldStyle || {}),
    ...(printSettingsFieldConfig || {}),
  };

  if (!pd) return merged;

  if (pd.displayStyle) {
    merged.style = mapPrintDisplayStyleToPrintableStyle(
      pd.displayStyle,
      field.type,
      pd.lines ?? merged.lines,
    );
  }
  if (pd.width !== undefined) merged.width = pd.width;
  if (pd.customWidthPct !== undefined) merged.customWidthPct = pd.customWidthPct;
  if (pd.height !== undefined) merged.height = pd.height;
  if (pd.labelPosition !== undefined) merged.labelPosition = pd.labelPosition;
  if (pd.alignment !== undefined) merged.alignment = pd.alignment;
  if (pd.borderStyle !== undefined) merged.borderStyle = pd.borderStyle;
  if (pd.lineSpacing !== undefined) merged.lineSpacing = pd.lineSpacing;
  if (pd.charBoxes !== undefined) merged.charBoxes = pd.charBoxes;
  if (pd.lines !== undefined) merged.lines = pd.lines;
  if (pd.tableRows !== undefined) merged.tableRows = pd.tableRows;
  if (pd.tableCols !== undefined) merged.tableCols = pd.tableCols;

  return merged;
}

export function getLiveInputStyleClasses(
  inputStyle?: LiveDisplaySettings["inputStyle"],
): string {
  switch (inputStyle) {
    case "outlined":
      return "border-2 border-gray-300 rounded-lg bg-white px-3 py-2 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20";
    case "underline":
      return "border-0 border-b-2 border-gray-300 rounded-none bg-transparent px-1 py-2 focus:border-blue-600 focus:ring-0";
    case "filled":
      return "border border-transparent rounded-lg bg-gray-100 px-3 py-2 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20";
    case "default":
    default:
      return "";
  }
}

export function getAlignmentClass(
  align?: "left" | "center" | "right",
): string {
  if (align === "center") return "text-center";
  if (align === "right") return "text-right";
  return "text-left";
}
