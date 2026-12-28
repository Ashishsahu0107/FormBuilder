import {
  Type,
  AlignLeft,
  Hash,
  Mail,
  Phone,
  Link,
  Lock,
  ChevronDown,
  ListChecks,
  CircleDot,
  CheckSquare,
  ToggleLeft,
  Calendar,
  Clock,
  Cake,
  Upload,
  Image,
  PenTool,
  Star,
  SlidersHorizontal,
  MapPin,
  Heading,
  Pilcrow,
  Minus,
  ImageIcon,
  Video,
  Scissors,
  Layers,
  Table2,
  type LucideIcon,
} from "lucide-react";
import { nanoid } from "nanoid";
import type { FieldType, FormField } from "../types/schema";

export type FieldCategory = "Basic" | "Choice" | "Advanced" | "Layout";

export interface FieldDefinition {
  type: FieldType;
  label: string;
  category: FieldCategory;
  icon: LucideIcon;
  description: string;
  defaultConfig: Partial<FormField>;
}

export const FIELD_CATEGORIES: FieldCategory[] = [
  "Basic",
  "Choice",
  "Advanced",
  "Layout",
];

export const FIELD_REGISTRY: FieldDefinition[] = [
  // 1-7: Basic Fields
  {
    type: "text",
    label: "Short Text",
    category: "Basic",
    icon: Type,
    description: "Single-line text input",
    defaultConfig: {
      label: "Short Text",
      placeholder: "Enter text...",
      required: false,
    },
  },
  {
    type: "textarea",
    label: "Long Text",
    category: "Basic",
    icon: AlignLeft,
    description: "Multi-line text area",
    defaultConfig: {
      label: "Long Text",
      placeholder: "Enter detailed response...",
      config: { rows: 4 },
    },
  },
  {
    type: "email",
    label: "Email",
    category: "Basic",
    icon: Mail,
    description: "Email address with format validation",
    defaultConfig: {
      label: "Email Address",
      placeholder: "name@example.com",
    },
  },
  {
    type: "phone",
    label: "Phone Number",
    category: "Basic",
    icon: Phone,
    description: "Telephone number input",
    defaultConfig: {
      label: "Phone Number",
      placeholder: "+91 98765 43210",
    },
  },
  {
    type: "number",
    label: "Number",
    category: "Basic",
    icon: Hash,
    description: "Numeric input with min/max/step",
    defaultConfig: {
      label: "Number",
      placeholder: "0",
    },
  },
  {
    type: "url",
    label: "URL",
    category: "Basic",
    icon: Link,
    description: "Website link input",
    defaultConfig: {
      label: "Website URL",
      placeholder: "https://example.com",
    },
  },
  {
    type: "password",
    label: "Password",
    category: "Basic",
    icon: Lock,
    description: "Masked password input",
    defaultConfig: {
      label: "Password",
      placeholder: "••••••••",
    },
  },

  // 8-12: Choice Fields
  {
    type: "select",
    label: "Dropdown",
    category: "Choice",
    icon: ChevronDown,
    description: "Single-select dropdown menu",
    defaultConfig: {
      label: "Dropdown",
      placeholder: "Select an option",
      options: [
        { label: "Option 1", value: "option_1" },
        { label: "Option 2", value: "option_2" },
        { label: "Option 3", value: "option_3" },
      ],
    },
  },
  {
    type: "radio",
    label: "Radio Buttons",
    category: "Choice",
    icon: CircleDot,
    description: "Single choice radio group",
    defaultConfig: {
      label: "Radio Choice",
      options: [
        { label: "Choice 1", value: "choice_1" },
        { label: "Choice 2", value: "choice_2" },
      ],
      config: { layout: "vertical" },
    },
  },
  {
    type: "checkbox",
    label: "Checkboxes",
    category: "Choice",
    icon: CheckSquare,
    description: "Multiple choice checkboxes",
    defaultConfig: {
      label: "Checkboxes",
      options: [
        { label: "Item 1", value: "item_1" },
        { label: "Item 2", value: "item_2" },
      ],
    },
  },
  {
    type: "yesno",
    label: "Yes / No",
    category: "Choice",
    icon: ToggleLeft,
    description: "Binary Yes or No selection",
    defaultConfig: {
      label: "Yes / No Question",
    },
  },
  {
    type: "multiselect",
    label: "Multi-select",
    category: "Choice",
    icon: ListChecks,
    description: "Select multiple options from list",
    defaultConfig: {
      label: "Multi-select",
      options: [
        { label: "Tag A", value: "tag_a" },
        { label: "Tag B", value: "tag_b" },
        { label: "Tag C", value: "tag_c" },
      ],
    },
  },

  // 13-21: Advanced Fields
  {
    type: "date",
    label: "Date",
    category: "Advanced",
    icon: Calendar,
    description: "Calendar date picker",
    defaultConfig: {
      label: "Date",
    },
  },
  {
    type: "time",
    label: "Time",
    category: "Advanced",
    icon: Clock,
    description: "Time picker",
    defaultConfig: {
      label: "Time",
    },
  },
  {
    type: "dob",
    label: "Date of Birth",
    category: "Advanced",
    icon: Cake,
    description: "Date of birth picker (past dates)",
    defaultConfig: {
      label: "Date of Birth",
    },
  },
  {
    type: "file",
    label: "File Upload",
    category: "Advanced",
    icon: Upload,
    description: "Document or file upload",
    defaultConfig: {
      label: "File Upload",
      config: {
        acceptedTypes: [".pdf", ".doc", ".docx", ".jpg", ".png"],
        maxSizeMB: 5,
      },
    },
  },
  {
    type: "image",
    label: "Image Upload",
    category: "Advanced",
    icon: Image,
    description: "Image upload with preview",
    defaultConfig: {
      label: "Image Upload",
      config: {
        acceptedTypes: ["image/png", "image/jpeg", "image/webp"],
        maxSizeMB: 5,
      },
    },
  },
  {
    type: "rating",
    label: "Star Rating",
    category: "Advanced",
    icon: Star,
    description: "Star rating scale",
    defaultConfig: {
      label: "Star Rating",
      config: { max: 5 },
    },
  },
  {
    type: "slider",
    label: "Linear Scale",
    category: "Advanced",
    icon: SlidersHorizontal,
    description: "Numeric linear scale slider",
    defaultConfig: {
      label: "Linear Scale",
      config: { min: 1, max: 10, step: 1, minLabel: "Low", maxLabel: "High" },
    },
  },
  {
    type: "signature",
    label: "Signature",
    category: "Advanced",
    icon: PenTool,
    description: "Draw digital signature",
    defaultConfig: {
      label: "Signature",
    },
  },
  {
    type: "address",
    label: "Address",
    category: "Advanced",
    icon: MapPin,
    description: "Composite street, city, state, postal code",
    defaultConfig: {
      label: "Address",
    },
  },
  {
    type: "table",
    label: "Table",
    category: "Advanced",
    icon: Table2,
    description: "Configurable multi-column data table",
    defaultConfig: {
      label: "Data Table",
      description: "Fill in the rows below.",
      tableConfig: {
        columns: [
          {
            id: "col_1",
            name: "col_1",
            label: "Item / Description",
            type: "text",
            width: "40%",
            required: true,
            placeholder: "Enter item...",
          },
          {
            id: "col_2",
            name: "col_2",
            label: "Quantity",
            type: "number",
            width: "25%",
            required: false,
            placeholder: "0",
          },
          {
            id: "col_3",
            name: "col_3",
            label: "Email / Contact",
            type: "email",
            width: "35%",
            required: false,
            placeholder: "name@example.com",
          },
        ],
        rowMode: "dynamic",
        fixedRows: 3,
        minRows: 1,
        maxRows: 20,
        showHeader: true,
        bordered: true,
        alignment: "left",
        cellPadding: "normal",
        rowHeight: 38,
        addButtonText: "Add Row",
      },
    },
  },

  // 22-28: Layout Elements
  {
    type: "heading",
    label: "Heading",
    category: "Layout",
    icon: Heading,
    description: "Section heading text",
    defaultConfig: {
      label: "Section Heading",
      description: "Optional subtitle",
    },
  },
  {
    type: "paragraph",
    label: "Paragraph",
    category: "Layout",
    icon: Pilcrow,
    description: "Descriptive text block",
    defaultConfig: {
      label: "Information",
      description: "Add helpful instructions or terms here.",
    },
  },
  {
    type: "divider",
    label: "Divider",
    category: "Layout",
    icon: Minus,
    description: "Horizontal separator line",
    defaultConfig: {
      label: "Divider",
    },
  },
  {
    type: "image_block",
    label: "Image",
    category: "Layout",
    icon: ImageIcon,
    description: "Display an image banner or logo",
    defaultConfig: {
      label: "Image Block",
      config: { url: "", alt: "Form image" },
    },
  },
  {
    type: "video",
    label: "Video",
    category: "Layout",
    icon: Video,
    description: "Embed a video by URL",
    defaultConfig: {
      label: "Video",
      config: { url: "" },
    },
  },
  {
    type: "page_break",
    label: "Page Break",
    category: "Layout",
    icon: Scissors,
    description: "Visual page break indicator",
    defaultConfig: {
      label: "Page Break",
    },
  },
  {
    type: "section",
    label: "Section",
    category: "Layout",
    icon: Layers,
    description: "Add a new form section",
    defaultConfig: {
      label: "New Section",
    },
  },
];

export function getFieldDefinition(
  type: FieldType,
): FieldDefinition | undefined {
  return FIELD_REGISTRY.find((def) => def.type === type);
}

export function createFieldFromType(
  type: FieldType,
  existingIds?: Set<string>,
): FormField {
  const def = getFieldDefinition(type);
  let id = `field_${nanoid(8)}`;
  while (existingIds?.has(id)) {
    id = `field_${nanoid(8)}`;
  }
  const safeBase = type.replace(/[^a-zA-Z0-9]/g, "_");
  return {
    id,
    type,
    name: `${safeBase}_${nanoid(4)}`,
    label: def?.defaultConfig.label || "Untitled Field",
    description: def?.defaultConfig.description,
    placeholder: def?.defaultConfig.placeholder,
    required: def?.defaultConfig.required ?? false,
    disabled: false,
    hidden: false,
    defaultValue: def?.defaultConfig.defaultValue,
    options: def?.defaultConfig.options
      ? def.defaultConfig.options.map((o) => ({ ...o }))
      : undefined,
    config: def?.defaultConfig.config ? { ...def.defaultConfig.config } : {},
    layout: { width: "full" },
  };
}
