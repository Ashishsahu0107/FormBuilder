export type FieldType =
  // Basic
  | "text"
  | "textarea"
  | "email"
  | "phone"
  | "number"
  | "url"
  | "password"
  // Choice
  | "select"
  | "radio"
  | "checkbox"
  | "yesno"
  | "multiselect"
  // Advanced
  | "date"
  | "time"
  | "datetime"
  | "dob"
  | "file"
  | "image"
  | "rating"
  | "slider"
  | "signature"
  | "address"
  // Layout
  | "heading"
  | "paragraph"
  | "divider"
  | "spacer"
  | "image_block"
  | "video"
  | "page_break"
  | "section"
  // Special
  | "hidden"
  | "repeater"
  | "calculation"
  | "table";

export interface FieldOption {
  label: string;
  value: string;
}

export interface ValidationRule {
  type:
    | "required"
    | "min"
    | "max"
    | "minLength"
    | "maxLength"
    | "pattern"
    | "email"
    | "url"
    | "phone"
    | "custom";
  value?: unknown;
  message?: string;
}

export interface VisibilityRule {
  conditionOperator: "ALL" | "ANY";
  conditions: Condition[];
  action: "SHOW" | "HIDE";
}

export interface Condition {
  fieldId: string;
  operator:
    | "equals"
    | "not_equals"
    | "contains"
    | "not_contains"
    | "is_empty"
    | "is_not_empty"
    | "greater_than"
    | "less_than"
    | "starts_with"
    | "ends_with";
  value?: unknown;
}

export interface LogicRule {
  id: string;
  conditions: Condition[];
  conditionOperator: "ALL" | "ANY";
  actions: LogicAction[];
}

export interface LogicAction {
  type:
    | "SHOW"
    | "HIDE"
    | "ENABLE"
    | "DISABLE"
    | "REQUIRE"
    | "OPTIONAL"
    | "SET_VALUE"
    | "JUMP_TO_PAGE"
    | "END_FORM";
  fieldId: string;
  value?: unknown;
  message?: string;
}

export type TableColumnType =
  | "text"
  | "number"
  | "email"
  | "date"
  | "select"
  | "checkbox";

export interface TableColumnConfig {
  id: string;
  name: string;
  label: string;
  type: TableColumnType;
  width?: string;
  required?: boolean;
  placeholder?: string;
  options?: FieldOption[];
  alignment?: "left" | "center" | "right";
}

export interface TableFieldConfig {
  columns: TableColumnConfig[];
  rowMode: "fixed" | "dynamic";
  fixedRows?: number;
  minRows?: number;
  maxRows?: number;
  showHeader?: boolean;
  bordered?: boolean;
  alignment?: "left" | "center" | "right";
  cellPadding?: "compact" | "normal" | "relaxed";
  rowHeight?: number;
  addButtonText?: string;
}

export interface LiveDisplaySettings {
  inputStyle?: "default" | "outlined" | "underline" | "filled";
  labelPosition?: "top" | "left";
  width?: "full" | "half" | "third";
  alignment?: "left" | "center" | "right";
  rows?: number;
  optionsLayout?: "vertical" | "horizontal";
  bordered?: boolean;
  showHeader?: boolean;
  cellPadding?: "compact" | "normal" | "relaxed";
  rowHeight?: number;
}

export type PrintDisplayStyle =
  | "writing_line"
  | "char_boxes"
  | "rectangle_box"
  | "table_cell"
  | "blank_area"
  | "checkbox"
  | "signature_area"
  | "photo_placeholder";

export interface PrintDisplaySettings {
  displayStyle?: PrintDisplayStyle;
  width?: "full" | "half" | "third" | "quarter" | "custom";
  customWidthPct?: number;
  height?: number;
  labelPosition?: "top" | "left" | "hidden";
  alignment?: "left" | "center" | "right";
  borderStyle?: "solid" | "dashed" | "dotted" | "none";
  lineSpacing?: number;
  charBoxes?: number;
  lines?: number;
  tableRows?: number;
  tableCols?: number;
}

export interface FormField {
  id: string;
  type: FieldType;
  name: string;
  label: string;
  description?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  hidden?: boolean;
  defaultValue?: unknown;
  options?: FieldOption[];
  validation?: ValidationRule[];
  visibility?: VisibilityRule[];
  dataSource?: {
    type: "static" | "dataset" | "api";
    endpoint?: string;
    valueKey?: string;
    labelKey?: string;
    parentFieldId?: string;
    cascadingMap?: Record<string, FieldOption[]>;
  };
  searchable?: boolean;
  config?: Record<string, unknown>;
  layout?: {
    columns?: number;
    width?: "full" | "half" | "third" | "quarter";
    colSpan?: number;
    customWidth?: number;
    minHeight?: number;
    xPct?: number;
    yPx?: number;
    widthPct?: number;
  };
  liveDisplay?: LiveDisplaySettings;
  printDisplay?: PrintDisplaySettings;
  tableConfig?: TableFieldConfig;
}

export interface FormSection {
  id: string;
  title?: string;
  description?: string;
  collapsible?: boolean;
  columns?: 1 | 2 | 3 | 4;
  fields: FormField[];
}

export interface FormSettings {
  submitButtonText?: string;
  successMessage?: string;
  redirectUrl?: string;
  logoUrl?: string;
  language?: string;
  formWidth?: "sm" | "md" | "lg" | "full";
  formLayout?: "default" | "compact" | "card";
  isMultiStep?: boolean;
  allowMultipleResponses?: boolean;
  webhooks?: { url: string; method: string }[];
  steps?: FormStep[];
  theme?: "default" | "minimal" | "modern" | "corporate";
  themeConfig?: Record<string, unknown>;
  allowedDomains?: string[];
  maxSubmissions?: number;
  requireAuth?: boolean;
  paperLayout?: {
    enabled?: boolean;
    paperSize?:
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
    orientation?: "portrait" | "landscape";
    unit?: "mm" | "in";
    customWidth?: number;
    customHeight?: number;
    margins?: { top: number; right: number; bottom: number; left: number };
    zoom?: number;
    snapToGrid?: boolean;
  };
  headingSettings?: {
    subtitle?: string;
    organization?: string;
    alignment?: "left" | "center" | "right";
    fontSize?: number;
    fontWeight?: "400" | "500" | "600" | "700";
    spacing?: "compact" | "normal" | "relaxed";
    textColor?: string;
    backgroundColor?: string;
    accentColor?: string;
    showAccentBar?: boolean;
    borderStyle?: "solid" | "dashed" | "none";
    borderRadius?: number;
    logoSize?: number;
    widthPct?: number;
    offsetX?: number;
    marginTop?: number;
    marginBottom?: number;
  };
}

export interface FormStep {
  id: string;
  title: string;
  sectionIds: string[];
}

export interface FormSchema {
  id: string;
  version: number;
  title: string;
  description?: string;
  settings: FormSettings;
  sections: FormSection[];
  logic: LogicRule[];
}

export type FormStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "APPROVED"
  | "REJECTED"
  | "PUBLISHED"
  | "ACTIVE"
  | "DEACTIVATED"
  | "ARCHIVED";

export interface Form {
  id: string;
  title: string;
  slug: string;
  description?: string;
  category?: string;
  workspaceId?: string;
  theme?: string;
  themeConfig?: Record<string, unknown>;
  printSettings?: Record<string, unknown>;
  status: FormStatus;
  currentVersionId?: string;
  currentVersion?: FormVersion;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface FormVersion {
  id: string;
  formId: string;
  versionNumber: number;
  schema: FormSchema;
  status: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
}
