import type { PrintableFieldStyle } from "@/features/form-builder/types/print";

export const PRINTABLE_STYLE_OPTIONS: Record<
  string,
  { value: PrintableFieldStyle; label: string }[]
> = {
  text: [
    { value: "underline", label: "Single Underline" },
    { value: "multiple_lines", label: "Multiple Writing Lines" },
    { value: "box", label: "Rectangle Box" },
    { value: "large_box", label: "Large Answer Box" },
    { value: "dotted", label: "Dotted Lines" },
    { value: "char_boxes", label: "Individual Character Boxes" },
  ],
  textarea: [
    { value: "ruled", label: "Ruled Writing Area" },
    { value: "dotted_area", label: "Dotted Writing Area" },
    { value: "blank_rectangle", label: "Blank Rectangle" },
    { value: "large_multiline", label: "Large Multi-line Box" },
  ],
  email: [
    { value: "underline", label: "Underline" },
    { value: "box", label: "Rectangle Box" },
    { value: "dotted", label: "Dotted Line" },
  ],
  phone: [
    { value: "digit_boxes", label: "Individual Digit Boxes" },
    { value: "underline", label: "Underline" },
    { value: "box", label: "Rectangle Box" },
  ],
  number: [
    { value: "small_box", label: "Small Box" },
    { value: "large_box", label: "Large Box" },
    { value: "underline", label: "Underline" },
  ],
  date: [
    { value: "ddmmyyyy", label: "DD / MM / YYYY Boxes" },
    { value: "digit_boxes", label: "Individual Digit Boxes" },
    { value: "underline", label: "Underline" },
  ],
  dob: [
    { value: "ddmmyyyy", label: "DD / MM / YYYY Boxes" },
    { value: "digit_boxes", label: "Individual Digit Boxes" },
    { value: "underline", label: "Underline" },
  ],
  select: [
    { value: "empty_box", label: "Empty Selection Box" },
    { value: "option_list", label: "Printed Option List" },
    { value: "checkbox_list", label: "Checkbox Option List" },
  ],
  multiselect: [
    { value: "checkbox_list", label: "Checkbox Option List" },
    { value: "option_list", label: "Printed Option List" },
    { value: "empty_box", label: "Empty Selection Box" },
  ],
  radio: [
    { value: "circles", label: "Empty Circles (Vertical)" },
    { value: "horizontal", label: "Horizontal Options" },
    { value: "vertical", label: "Vertical Options" },
  ],
  yesno: [
    { value: "horizontal", label: "Horizontal Circles" },
    { value: "circles", label: "Vertical Circles" },
  ],
  checkbox: [
    { value: "square_boxes", label: "Square Checkboxes" },
    { value: "grid", label: "Multiple-Choice Grid" },
    { value: "inline", label: "Inline Options" },
  ],
  address: [
    { value: "multiple_lines", label: "Multiple Writing Lines" },
    { value: "separate_boxes", label: "Separate Address Boxes" },
  ],
  signature: [
    { value: "signature_line", label: "Signature Line" },
    { value: "signature_box", label: "Signature Rectangle" },
    { value: "signature_date", label: "Date & Signature Section" },
  ],
  rating: [
    { value: "stars", label: "Star Symbols" },
    { value: "numbered_circles", label: "Numbered Circles" },
    { value: "scale", label: "Rating Scale" },
  ],
  slider: [
    { value: "scale", label: "Rating Scale" },
    { value: "numbered_circles", label: "Numbered Circles" },
  ],
  file: [
    { value: "attachment", label: "Attachment Placeholder" },
    { value: "checklist", label: "Document Checklist" },
  ],
  image: [
    { value: "attachment", label: "Attachment / Photo Box" },
    { value: "checklist", label: "Document Checklist" },
  ],
  repeater: [
    { value: "table_bordered", label: "Bordered Cells" },
    { value: "table_grid", label: "Grid Layout" },
  ],
  table: [
    { value: "table_bordered", label: "Bordered Cells" },
    { value: "table_grid", label: "Grid Layout" },
  ],
  heading: [
    { value: "section_heading", label: "Section Heading" },
    { value: "numbered_section", label: "Numbered Section" },
    { value: "divider", label: "Heading with Divider" },
  ],
};

export function getDefaultPrintableStyle(type: string): PrintableFieldStyle {
  const list = PRINTABLE_STYLE_OPTIONS[type];
  return list?.[0]?.value || "underline";
}
