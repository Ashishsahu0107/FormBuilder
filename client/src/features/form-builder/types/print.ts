export type PaperSize =
  | "A0"
  | "A1"
  | "A2"
  | "A3"
  | "A4"
  | "A5"
  | "A6"
  | "Letter"
  | "Legal"
  | "Tabloid"
  | "Custom";

export type PrintUnit = "mm" | "in";
export type PrintOrientation = "portrait" | "landscape";

export type PrintableFieldStyle =
  | "underline"
  | "multiple_lines"
  | "box"
  | "large_box"
  | "dotted"
  | "ruled"
  | "dotted_area"
  | "blank_rectangle"
  | "large_multiline"
  | "char_boxes"
  | "digit_boxes"
  | "small_box"
  | "ddmmyyyy"
  | "empty_box"
  | "option_list"
  | "checkbox_list"
  | "circles"
  | "horizontal"
  | "vertical"
  | "square_boxes"
  | "grid"
  | "inline"
  | "separate_boxes"
  | "signature_line"
  | "signature_box"
  | "signature_date"
  | "stars"
  | "numbered_circles"
  | "scale"
  | "attachment"
  | "checklist"
  | "table_grid"
  | "table_bordered"
  | "section_heading"
  | "divider"
  | "numbered_section";

export interface PrintFieldConfig {
  style?: PrintableFieldStyle;
  labelPosition?: "top" | "left" | "hidden";
  alignment?: "left" | "center" | "right";
  width?: "full" | "half" | "third" | "quarter" | "custom";
  customWidthPct?: number;
  height?: number;
  lines?: number;
  lineSpacing?: number;
  charBoxes?: number;
  borderStyle?: "solid" | "dashed" | "dotted" | "none";
  borderThickness?: number;
  borderRadius?: number;
  boxWidth?: number;
  boxHeight?: number;
  fontSize?: number;
  labelFontWeight?: "normal" | "medium" | "semibold" | "bold";
  showNumber?: boolean;
  showRequired?: boolean;
  answerSpace?: number;
  pageBreakBefore?: boolean;
  pageBreakAfter?: boolean;
  tableRows?: number;
  tableCols?: number;
  hideInPrint?: boolean;
}

export interface PrintSettings {
  enabled: boolean;
  paperSize: PaperSize;
  customWidth: number;
  customHeight: number;
  unit: PrintUnit;
  orientation: PrintOrientation;
  margins: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
  header: {
    enabled: boolean;
    text: string;
    showFormTitle: boolean;
    showLogo: boolean;
    alignment: "left" | "center" | "right";
    spacing: number;
  };
  footer: {
    enabled: boolean;
    text: string;
    showTimestamp: boolean;
    alignment: "left" | "center" | "right";
    spacing: number;
  };
  pageNumbering: {
    enabled: boolean;
    format: "page_x_of_y" | "page_x" | "x_slash_y";
    position: "bottom_left" | "bottom_center" | "bottom_right";
  };
  scale: number;
  pageBackground: string;
  pageBorder: {
    enabled: boolean;
    color: string;
    width: number;
    style: "solid" | "dashed" | "dotted";
  };
  layout: {
    columns: 1 | 2 | 3;
    fieldSpacing: number;
    sectionSpacing: number;
    showQuestionNumbers: boolean;
    colorMode: "color" | "grayscale";
  };
  defaultFieldStyle: PrintFieldConfig;
  fields: Record<string, PrintFieldConfig>;
  printTheme: string;
}

export interface PrintTemplateItem {
  id: string;
  name: string;
  description?: string;
  category: string;
  isBuiltIn?: boolean;
  isPublic?: boolean;
  printSettings: Partial<PrintSettings>;
}

export interface PrintHistoryItem {
  id: string;
  formId: string;
  action: "pdf_export" | "print_preview" | "direct_print";
  mode: "blank" | "filled";
  paperSize: string;
  pageCount: number;
  submissionId?: string;
  createdAt: string;
}
