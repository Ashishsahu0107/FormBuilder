import type { FormField } from "@/features/form-builder/types/schema";
import type { PrintFieldConfig } from "@/features/form-builder/types/print";
import { getDefaultPrintableStyle } from "./printable-styles";

interface PrintableFieldRendererProps {
  field: FormField;
  config: PrintFieldConfig;
  questionNumber: number | null;
  showQuestionNumbers: boolean;
  mode: "blank" | "filled" | "fill";
  value?: unknown;
  error?: string;
  onChange?: (val: unknown) => void;
  colorMode?: "color" | "grayscale";
}

function formatVal(val: unknown): string {
  if (val === undefined || val === null) return "";
  if (Array.isArray(val)) return val.map(String).join(", ");
  if (typeof val === "object") return JSON.stringify(val);
  return String(val);
}

export function PrintableFieldRenderer({
  field,
  config,
  questionNumber,
  showQuestionNumbers,
  mode,
  value,
  error,
  onChange,
  colorMode = "color",
}: PrintableFieldRendererProps) {
  const style = config.style || getDefaultPrintableStyle(field.type);
  const borderStyle = config.borderStyle || "solid";
  const borderW = config.borderThickness || 1;
  const borderRadius = config.borderRadius ?? 2;
  const fontSize = config.fontSize || 11;
  const lineCount =
    config.lines ||
    (field.type === "textarea" ? 4 : field.type === "address" ? 3 : 1);
  const lineSpacing = config.lineSpacing || 22;
  const boxW = config.boxWidth || 20;
  const boxH = config.boxHeight || 24;
  const borderColor = colorMode === "grayscale" ? "#374151" : "#6b7280";
  const accentColor = colorMode === "grayscale" ? "#111827" : "#1d4ed8";

  const showNum = config.showNumber ?? showQuestionNumbers;
  const showReq = config.showRequired ?? true;
  const displayValue = mode === "blank" ? "" : formatVal(value);
  const isInteractive = mode === "fill" && !!onChange;

  if (field.type === "divider") {
    return (
      <div
        className="w-full my-2"
        style={{ borderTop: `${borderW}px ${borderStyle} #d1d5db` }}
      />
    );
  }

  if (field.type === "spacer") {
    return <div style={{ height: `${config.height || 24}px` }} />;
  }

  if (field.type === "heading") {
    return (
      <div
        className={
          style === "divider" ? "border-b border-gray-400 pb-1 mb-1" : "pb-0.5"
        }
      >
        <h4
          className="font-bold text-gray-900"
          style={{ fontSize: `${fontSize + 3}px` }}
        >
          {style === "numbered_section" && questionNumber
            ? `${questionNumber}. `
            : ""}
          {field.label || "Heading"}
        </h4>
      </div>
    );
  }

  if (field.type === "paragraph") {
    return (
      <p
        className="text-gray-700 leading-relaxed"
        style={{ fontSize: `${fontSize}px` }}
      >
        {field.description || field.label}
      </p>
    );
  }

  const labelEl =
    config.labelPosition !== "hidden" ? (
      <div
        className={`text-gray-900 flex items-baseline gap-1 ${
          config.labelPosition === "left" ? "w-1/3 shrink-0 pr-3 pt-1" : "mb-1"
        }`}
        style={{
          fontSize: `${fontSize}px`,
          fontWeight:
            config.labelFontWeight === "normal"
              ? 400
              : config.labelFontWeight === "medium"
                ? 500
                : config.labelFontWeight === "bold"
                  ? 700
                  : 600,
        }}
      >
        {showNum && questionNumber !== null && (
          <span className="shrink-0">{questionNumber}.</span>
        )}
        <span>{field.label || field.name}</span>
        {showReq && field.required && (
          <span
            style={{ color: colorMode === "grayscale" ? "#111827" : "#dc2626" }}
          >
            *
          </span>
        )}
      </div>
    ) : null;

  const renderAnswerArea = () => {
    // 1. Choice Fields (Radio, Yes/No, Checkbox, Select, Multiselect)
    if (
      field.type === "radio" ||
      field.type === "yesno" ||
      field.type === "checkbox" ||
      field.type === "select" ||
      field.type === "multiselect"
    ) {
      if (style === "empty_box") {
        if (isInteractive) {
          return (
            <select
              value={String(value || "")}
              onChange={(e) => onChange(e.target.value)}
              className="w-full bg-transparent px-2 py-1 text-gray-900 focus:outline-none"
              style={{
                border: `${borderW}px ${borderStyle} ${borderColor}`,
                borderRadius: `${borderRadius}px`,
                height: `${config.height || 30}px`,
                fontSize: `${fontSize}px`,
              }}
            >
              <option value="">Select...</option>
              {(field.options || []).map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          );
        }
        return (
          <div
            className="w-full px-2 flex items-center text-gray-900"
            style={{
              border: `${borderW}px ${borderStyle} ${borderColor}`,
              borderRadius: `${borderRadius}px`,
              minHeight: `${config.height || 28}px`,
              fontSize: `${fontSize}px`,
            }}
          >
            {displayValue}
          </div>
        );
      }

      const opts =
        field.type === "yesno"
          ? [
              { label: "Yes", value: "yes" },
              { label: "No", value: "no" },
            ]
          : field.options || [];

      const isMulti = field.type === "checkbox" || field.type === "multiselect";
      const isCircle =
        (field.type === "radio" ||
          field.type === "yesno" ||
          style === "circles") &&
        style !== "checkbox_list" &&
        style !== "square_boxes";

      const selectedSet = new Set(
        Array.isArray(value)
          ? value.map(String)
          : value !== undefined && value !== null && value !== ""
            ? [String(value)]
            : [],
      );

      const toggleOption = (optVal: string) => {
        if (!isInteractive) return;
        if (isMulti) {
          const next = new Set(selectedSet);
          if (next.has(optVal)) next.delete(optVal);
          else next.add(optVal);
          onChange(Array.from(next));
        } else {
          onChange(optVal);
        }
      };

      const layoutClass =
        style === "horizontal" || style === "inline" || field.type === "yesno"
          ? "flex flex-wrap gap-x-5 gap-y-1.5"
          : style === "grid"
            ? "grid grid-cols-2 sm:grid-cols-3 gap-2"
            : "flex flex-col gap-1.5";

      return (
        <div className={layoutClass}>
          {opts.map((opt) => {
            const checked =
              mode !== "blank" &&
              (selectedSet.has(opt.value) || selectedSet.has(opt.label));
            return (
              <div
                key={opt.value}
                onClick={() => toggleOption(opt.value)}
                className={`flex items-center gap-2 ${
                  isInteractive ? "cursor-pointer hover:opacity-80" : ""
                }`}
                style={{ fontSize: `${fontSize - 0.5}px` }}
              >
                <span
                  className={`inline-flex items-center justify-center shrink-0 ${
                    isCircle ? "rounded-full" : "rounded-xs"
                  }`}
                  style={{
                    width: "14px",
                    height: "14px",
                    border: `1.2px solid ${checked ? accentColor : borderColor}`,
                    backgroundColor: checked ? accentColor : "transparent",
                  }}
                >
                  {checked && (
                    <span className="text-white text-[9px] font-bold leading-none">
                      {isCircle ? "●" : "✓"}
                    </span>
                  )}
                </span>
                <span className="text-gray-900">{opt.label}</span>
              </div>
            );
          })}
        </div>
      );
    }

    // 2. Character / Digit / DDMMYYYY Boxes
    if (
      style === "char_boxes" ||
      style === "digit_boxes" ||
      style === "ddmmyyyy"
    ) {
      if (isInteractive) {
        return (
          <input
            type={
              field.type === "date" || field.type === "dob" ? "date" : "text"
            }
            value={String(value || "")}
            onChange={(e) => onChange(e.target.value)}
            className="w-full bg-transparent px-2 py-1 text-gray-900 tracking-widest font-mono focus:outline-none"
            style={{
              border: `${borderW}px ${borderStyle} ${borderColor}`,
              borderRadius: `${borderRadius}px`,
              height: `${boxH + 6}px`,
              fontSize: `${fontSize}px`,
            }}
          />
        );
      }

      const count =
        config.charBoxes && config.charBoxes > 0
          ? config.charBoxes
          : style === "ddmmyyyy"
            ? 8
            : style === "digit_boxes"
              ? 10
              : 14;
      const chars = displayValue.replace(/[^a-zA-Z0-9]/g, "").split("");
      return (
        <div className="flex flex-wrap items-center gap-1">
          {Array.from({ length: count }).map((_, idx) => (
            <div key={idx} className="flex items-center gap-1">
              {style === "ddmmyyyy" && (idx === 2 || idx === 4) && (
                <span className="text-gray-500 font-bold text-xs px-0.5">
                  /
                </span>
              )}
              <div
                className="flex items-center justify-center font-mono font-semibold text-gray-900"
                style={{
                  width: `${boxW}px`,
                  height: `${boxH}px`,
                  border: `${borderW}px ${borderStyle} ${borderColor}`,
                  borderRadius: `${borderRadius}px`,
                  fontSize: `${fontSize}px`,
                }}
              >
                {chars[idx] || ""}
              </div>
            </div>
          ))}
        </div>
      );
    }

    // 3. Signature
    if (field.type === "signature") {
      if (isInteractive) {
        return (
          <input
            type="text"
            value={String(value || "")}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Type full name as signature..."
            className="w-full bg-transparent px-3 py-2 italic font-serif text-gray-900 focus:outline-none"
            style={{
              border:
                style === "signature_line"
                  ? "none"
                  : `${borderW}px ${borderStyle} ${borderColor}`,
              borderBottom: `${borderW}px ${borderStyle} ${borderColor}`,
              height: `${config.height || 54}px`,
              fontSize: `${fontSize + 2}px`,
            }}
          />
        );
      }

      return (
        <div className="space-y-1">
          <div
            className="flex items-center px-3 overflow-hidden"
            style={{
              height: `${config.height || 58}px`,
              width: style === "signature_line" ? "260px" : "100%",
              maxWidth: "320px",
              border:
                style === "signature_line"
                  ? "none"
                  : `${borderW}px ${borderStyle} ${borderColor}`,
              borderBottom: `${borderW}px ${borderStyle} ${borderColor}`,
              borderRadius:
                style === "signature_line" ? 0 : `${borderRadius}px`,
            }}
          >
            {mode === "filled" && displayValue ? (
              displayValue.startsWith("data:image/") ? (
                <img
                  src={displayValue}
                  alt="Signature"
                  className="max-h-12 object-contain"
                />
              ) : (
                <span className="italic font-serif text-base text-gray-900">
                  {displayValue}
                </span>
              )
            ) : null}
          </div>
          <div className="flex items-center justify-between max-w-[320px] text-[10px] text-gray-500">
            <span>Signature</span>
            {style === "signature_date" && (
              <span>Date: ____ / ____ / ________</span>
            )}
          </div>
        </div>
      );
    }

    // 4. Rating / Slider
    if (field.type === "rating" || field.type === "slider") {
      const current = Number(mode === "blank" ? 0 : value) || 0;
      const items = [1, 2, 3, 4, 5];
      return (
        <div className="flex items-center gap-3 py-1">
          {items.map((n) => {
            const active = mode !== "blank" && n <= current;
            return (
              <button
                key={n}
                type="button"
                disabled={!isInteractive}
                onClick={() => isInteractive && onChange(n)}
                className={`w-7 h-7 flex items-center justify-center text-xs font-semibold transition-colors ${
                  style === "stars" ? "text-base" : "rounded-full"
                }`}
                style={{
                  border:
                    style === "stars"
                      ? "none"
                      : `1.2px solid ${active ? accentColor : borderColor}`,
                  backgroundColor:
                    style === "stars"
                      ? "transparent"
                      : active
                        ? accentColor
                        : "transparent",
                  color:
                    style === "stars"
                      ? active
                        ? accentColor
                        : "#9ca3af"
                      : active
                        ? "#ffffff"
                        : "#111827",
                }}
              >
                {style === "stars" ? (active ? "★" : "☆") : n}
              </button>
            );
          })}
        </div>
      );
    }

    // 5. File / Image Upload
    if (field.type === "file" || field.type === "image") {
      return (
        <div
          className="px-3 py-2.5 text-xs text-gray-600 flex items-center justify-between"
          style={{
            border: `${borderW}px dashed ${borderColor}`,
            borderRadius: `${borderRadius}px`,
            minHeight: `${config.height || 40}px`,
          }}
        >
          <span>
            {mode !== "blank" && displayValue
              ? `Attached: ${displayValue}`
              : style === "checklist"
                ? "[  ] Document Attached   [  ] Verified"
                : "Attach supporting document / photo"}
          </span>
        </div>
      );
    }

    // 6. Repeater / Table
    if (
      field.type === "repeater" ||
      field.type === "table" ||
      style === "table_bordered" ||
      style === "table_grid"
    ) {
      const tCfg = field.tableConfig;
      const tableCols =
        tCfg?.columns && tCfg.columns.length > 0
          ? tCfg.columns
          : Array.from({ length: config.tableCols || 3 }).map((_, idx) => ({
              id: `col_${idx + 1}`,
              name: `col_${idx + 1}`,
              label: `Column ${idx + 1}`,
              type: "text" as const,
              width: undefined,
            }));

      const rawRows = Array.isArray(value)
        ? (value as Record<string, unknown>[])
        : [];
      const rowCount =
        mode === "filled" && rawRows.length > 0
          ? rawRows.length
          : config.tableRows ||
            (tCfg?.rowMode === "fixed"
              ? tCfg.fixedRows || 3
              : Math.max(tCfg?.minRows || 3, 3));

      const showHeader = tCfg?.showHeader ?? true;
      const bordered =
        borderStyle !== "none" && (tCfg?.bordered ?? true);
      const cellBorder = bordered
        ? `${borderW}px ${borderStyle} ${borderColor}`
        : `1px solid #e5e7eb`;
      const rowHeight = config.height || tCfg?.rowHeight || 28;
      const align = config.alignment || tCfg?.alignment || "left";

      return (
        <table className="w-full border-collapse text-xs">
          {showHeader && (
            <thead>
              <tr>
                {tableCols.map((col) => (
                  <th
                    key={col.id}
                    className={`bg-gray-100 px-2 py-1.5 font-semibold text-gray-800 text-${align}`}
                    style={{
                      width: col.width || undefined,
                      border: cellBorder,
                      fontSize: `${Math.max(8, fontSize - 1)}px`,
                    }}
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {Array.from({ length: rowCount }).map((_, rIdx) => {
              const rowObj = rawRows[rIdx] || {};
              return (
                <tr key={rIdx} style={{ height: `${rowHeight}px` }}>
                  {tableCols.map((col) => {
                    const colKey = col.name || col.id;
                    const cellVal =
                      mode === "blank" ? undefined : rowObj[colKey];
                    const cellText =
                      col.type === "checkbox"
                        ? cellVal
                          ? "☑"
                          : "☐"
                        : cellVal !== undefined && cellVal !== null
                          ? String(cellVal)
                          : "";
                    return (
                      <td
                        key={col.id}
                        className={`px-2 py-1 text-gray-900 text-${align}`}
                        style={{
                          border: cellBorder,
                          fontSize: `${Math.max(8, fontSize - 1)}px`,
                        }}
                      >
                        {cellText}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      );
    }

    // 7. Address
    if (field.type === "address") {
      if (isInteractive) {
        return (
          <textarea
            rows={3}
            value={String(value || "")}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Street, City, State, Postal Code"
            className="w-full bg-transparent px-2 py-1 text-gray-900 focus:outline-none resize-none"
            style={{
              border: `${borderW}px ${borderStyle} ${borderColor}`,
              borderRadius: `${borderRadius}px`,
              fontSize: `${fontSize}px`,
            }}
          />
        );
      }
      if (style === "separate_boxes") {
        return (
          <div className="grid grid-cols-2 gap-2">
            {["Street Address", "City", "State / Province", "Postal Code"].map(
              (lbl, idx) => (
                <div
                  key={lbl}
                  className={idx === 0 ? "col-span-2" : ""}
                  style={{
                    border: `${borderW}px ${borderStyle} ${borderColor}`,
                    borderRadius: `${borderRadius}px`,
                    minHeight: "28px",
                    padding: "3px 6px",
                  }}
                >
                  <span className="text-[9px] text-gray-400 block">{lbl}</span>
                  {idx === 0 && mode === "filled" && (
                    <span className="text-xs text-gray-900">
                      {displayValue}
                    </span>
                  )}
                </div>
              ),
            )}
          </div>
        );
      }
    }

    // 8. Box / Large Box / Blank Rectangle / Ruled / Underline / Dotted
    const isBoxStyle =
      style === "box" ||
      style === "large_box" ||
      style === "small_box" ||
      style === "blank_rectangle" ||
      style === "large_multiline";

    if (isInteractive) {
      const isLong = field.type === "textarea" || lineCount > 1;
      return isLong ? (
        <textarea
          rows={lineCount}
          value={String(value || "")}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || ""}
          className="w-full bg-transparent px-2 py-1 text-gray-900 focus:outline-none"
          style={{
            border: isBoxStyle
              ? `${borderW}px ${borderStyle} ${borderColor}`
              : "none",
            borderBottom: !isBoxStyle
              ? `${borderW}px ${borderStyle} ${borderColor}`
              : undefined,
            borderRadius: isBoxStyle ? `${borderRadius}px` : 0,
            fontSize: `${fontSize}px`,
            lineHeight: `${lineSpacing}px`,
          }}
        />
      ) : (
        <input
          type={field.type === "number" ? "number" : "text"}
          value={String(value || "")}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || ""}
          className="bg-transparent px-1.5 py-0.5 text-gray-900 focus:outline-none"
          style={{
            width: style === "small_box" ? "160px" : "100%",
            border: isBoxStyle
              ? `${borderW}px ${borderStyle} ${borderColor}`
              : "none",
            borderBottom: !isBoxStyle
              ? `${borderW}px ${borderStyle} ${borderColor}`
              : undefined,
            borderRadius: isBoxStyle ? `${borderRadius}px` : 0,
            height: `${config.height || 28}px`,
            fontSize: `${fontSize}px`,
          }}
        />
      );
    }

    if (isBoxStyle) {
      const defaultH =
        style === "large_box" ||
        style === "blank_rectangle" ||
        style === "large_multiline"
          ? 78
          : 30;
      return (
        <div
          className="px-2.5 py-1.5 text-gray-900 whitespace-pre-wrap break-words"
          style={{
            width: style === "small_box" ? "160px" : "100%",
            minHeight: `${config.height || defaultH}px`,
            border: `${borderW}px ${borderStyle} ${borderColor}`,
            borderRadius: `${borderRadius}px`,
            fontSize: `${fontSize}px`,
          }}
        >
          {displayValue}
        </div>
      );
    }

    // Default: Underline / Multiple lines / Ruled / Dotted
    const isDotted =
      style === "dotted" || style === "dotted_area" || borderStyle === "dotted";
    return (
      <div className="relative w-full">
        {mode === "filled" && displayValue && (
          <div
            className="text-gray-900 whitespace-pre-wrap break-words px-0.5"
            style={{
              fontSize: `${fontSize}px`,
              lineHeight: `${lineSpacing}px`,
            }}
          >
            {displayValue}
          </div>
        )}
        {(mode === "blank" || !displayValue) &&
          Array.from({ length: lineCount }).map((_, idx) => (
            <div
              key={idx}
              style={{
                height: `${lineSpacing}px`,
                borderBottom: `${borderW}px ${isDotted ? "dotted" : borderStyle === "none" ? "solid" : borderStyle} ${borderColor}`,
              }}
            />
          ))}
        {mode === "filled" && displayValue && (
          <div
            style={{
              borderBottom: `${borderW}px ${isDotted ? "dotted" : borderStyle} ${borderColor}`,
            }}
          />
        )}
      </div>
    );
  };

  const alignClass =
    config.alignment === "center"
      ? "text-center"
      : config.alignment === "right"
        ? "text-right"
        : "text-left";

  return (
    <div
      className={`${
        config.labelPosition === "left" ? "flex items-start" : "block"
      } ${alignClass}`}
      style={{
        paddingBottom: `${config.answerSpace ?? 6}px`,
      }}
    >
      {labelEl}
      <div
        className={
          config.labelPosition === "left" ? "flex-1 min-w-0" : "w-full"
        }
      >
        {renderAnswerArea()}
        {error && (
          <p className="text-[11px] text-red-600 mt-0.5 font-medium">{error}</p>
        )}
      </div>
    </div>
  );
}
