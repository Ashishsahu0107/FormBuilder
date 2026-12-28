import { useRef, useState, useEffect } from "react";
import { Upload, X, FileText, Eraser, Loader2 } from "lucide-react";
import type {
  FormField,
  FieldOption,
} from "@/features/form-builder/types/schema";
import { formatCalculatedValue } from "@/features/form-builder/logic/calculation";
import {
  getAlignmentClass,
  getLiveInputStyleClasses,
} from "@/features/form-builder/utils/display-settings";

interface FieldRendererProps {
  field: FormField;
  value?: unknown;
  allValues?: Record<string, unknown>;
  onChange?: (value: unknown) => void;
  mode?: "preview" | "public" | "canvas";
  error?: string;
}

function SignaturePad({
  value,
  onChange,
  disabled,
  readOnly,
}: {
  value?: string;
  onChange?: (val: string) => void;
  disabled?: boolean;
  readOnly?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [drawing, setDrawing] = useState(false);

  const getPos = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if ("touches" in e && e.touches.length > 0) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top,
      };
    }
    const me = e as React.MouseEvent;
    return { x: me.clientX - rect.left, y: me.clientY - rect.top };
  };

  const startDraw = (e: React.MouseEvent | React.TouchEvent) => {
    if (disabled || readOnly) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#111827";
    setDrawing(true);
  };

  const moveDraw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!drawing || disabled || readOnly) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endDraw = () => {
    if (!drawing) return;
    setDrawing(false);
    if (canvasRef.current) {
      onChange?.(canvasRef.current.toDataURL("image/png"));
    }
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    onChange?.("");
  };

  return (
    <div className="space-y-1.5">
      <div className="relative border border-gray-300 rounded-md bg-white overflow-hidden">
        <canvas
          ref={canvasRef}
          width={480}
          height={140}
          onMouseDown={startDraw}
          onMouseMove={moveDraw}
          onMouseUp={endDraw}
          onMouseLeave={endDraw}
          onTouchStart={startDraw}
          onTouchMove={moveDraw}
          onTouchEnd={endDraw}
          className="w-full h-32 touch-none cursor-crosshair block"
        />
        {!value && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-gray-400">
            Sign here
          </span>
        )}
      </div>
      {!readOnly && !disabled && (
        <button
          type="button"
          onClick={clear}
          className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800"
        >
          <Eraser className="w-3 h-3" /> Clear signature
        </button>
      )}
    </div>
  );
}

export function FieldRenderer({
  field,
  value,
  allValues,
  onChange,
  mode = "public",
  error,
}: FieldRendererProps) {
  const baseClass = "w-full";
  const isCanvas = mode === "canvas";
  const isDisabled = !!field.disabled;
  const [optionSearch, setOptionSearch] = useState("");
  const [apiOptions, setApiOptions] = useState<FieldOption[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [optionsError, setOptionsError] = useState("");

  useEffect(() => {
    if (
      field.type !== "select" ||
      field.dataSource?.type !== "api" ||
      !field.dataSource.endpoint ||
      isCanvas
    ) {
      return;
    }
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setOptionsLoading(true);
          setOptionsError("");
        }
        return fetch(field.dataSource!.endpoint!);
      })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((json) => {
        if (cancelled) return;
        const arr = Array.isArray(json)
          ? json
          : Array.isArray(json?.data)
            ? json.data
            : [];
        const vKey = field.dataSource?.valueKey || "value";
        const lKey = field.dataSource?.labelKey || "label";
        setApiOptions(
          arr.map((item: any) => ({
            value: String(item[vKey] ?? item.id ?? item),
            label: String(item[lKey] ?? item.name ?? item),
          })),
        );
      })
      .catch(() => {
        if (!cancelled) setOptionsError("Failed to load options");
      })
      .finally(() => {
        if (!cancelled) setOptionsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [
    field.type,
    field.dataSource?.type,
    field.dataSource?.endpoint,
    field.dataSource?.valueKey,
    field.dataSource?.labelKey,
    isCanvas,
  ]);

  if (field.hidden && !isCanvas) return null;

  const liveDisplay = field.liveDisplay;
  const alignCls = getAlignmentClass(liveDisplay?.alignment);
  const liveInputCls = getLiveInputStyleClasses(liveDisplay?.inputStyle);
  const isLeftLabel = liveDisplay?.labelPosition === "left";

  const renderLabel = () => (
    <div className={alignCls}>
      <label className="block text-sm font-medium text-gray-700">
        {field.label}
        {field.required && <span className="text-red-500 ml-1">*</span>}
        {field.hidden && isCanvas && (
          <span className="ml-2 text-[10px] uppercase bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">
            Hidden
          </span>
        )}
      </label>
      {field.description && (
        <p className="text-xs text-gray-500">{field.description}</p>
      )}
    </div>
  );

  const wrapField = (control: React.ReactNode) => (
    <div
      data-live-input-style={liveDisplay?.inputStyle || "default"}
      data-live-align={liveDisplay?.alignment || "left"}
      data-live-label-pos={liveDisplay?.labelPosition || "top"}
      className={
        isLeftLabel
          ? "flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4"
          : "space-y-1"
      }
    >
      {isLeftLabel ? (
        <>
          <div className="sm:w-1/3 shrink-0 pt-1">{renderLabel()}</div>
          <div className={`flex-1 min-w-0 space-y-1 ${alignCls}`}>{control}</div>
        </>
      ) : (
        <>
          {renderLabel()}
          <div className={`space-y-1 ${alignCls}`}>{control}</div>
        </>
      )}
    </div>
  );

  switch (field.type) {
    case "text":
    case "email":
    case "phone":
    case "url":
    case "password":
      return wrapField(
        <>
          <input
            type={
              field.type === "phone"
                ? "tel"
                : field.type === "url"
                  ? "url"
                  : field.type
            }
            placeholder={field.placeholder}
            value={(value as string) ?? ""}
            onChange={(e) => onChange?.(e.target.value)}
            disabled={isDisabled}
            readOnly={isCanvas}
            className={`${baseClass} border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white ${liveInputCls} ${alignCls} ${error ? "border-red-500" : ""}`}
          />
          {error && <p className="text-xs text-red-500">{error}</p>}
        </>,
      );

    case "textarea":
      return wrapField(
        <>
          <textarea
            placeholder={field.placeholder}
            value={(value as string) ?? ""}
            onChange={(e) => onChange?.(e.target.value)}
            disabled={isDisabled}
            readOnly={isCanvas}
            rows={liveDisplay?.rows || (field.config?.rows as number) || 4}
            className={`${baseClass} border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y bg-white ${liveInputCls} ${alignCls} ${error ? "border-red-500" : ""}`}
          />
          {error && <p className="text-xs text-red-500">{error}</p>}
        </>,
      );

    case "number":
      return wrapField(
        <>
          <input
            type="number"
            placeholder={field.placeholder}
            value={value === undefined || value === null ? "" : String(value)}
            onChange={(e) =>
              onChange?.(e.target.value === "" ? "" : e.target.valueAsNumber)
            }
            disabled={isDisabled}
            readOnly={isCanvas}
            min={field.config?.min as number}
            max={field.config?.max as number}
            step={field.config?.step as number}
            className={`${baseClass} border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white ${liveInputCls} ${alignCls} ${error ? "border-red-500" : ""}`}
          />
          {error && <p className="text-xs text-red-500">{error}</p>}
        </>,
      );

    case "select": {
      let resolvedOptions: FieldOption[] = field.options || [];
      if (field.dataSource?.type === "api") {
        resolvedOptions = apiOptions;
      } else if (
        field.dataSource?.parentFieldId &&
        field.dataSource?.cascadingMap
      ) {
        const parentVal = String(
          allValues?.[field.dataSource.parentFieldId] ?? "",
        );
        resolvedOptions = field.dataSource.cascadingMap[parentVal] || [];
      }

      const isSearchable = !!(field.searchable || field.config?.searchable);
      const filteredOptions =
        isSearchable && optionSearch.trim()
          ? resolvedOptions.filter((o) =>
              o.label.toLowerCase().includes(optionSearch.trim().toLowerCase()),
            )
          : resolvedOptions;

      return wrapField(
        <>
          {isSearchable && !isCanvas && (
            <input
              type="text"
              value={optionSearch}
              onChange={(e) => setOptionSearch(e.target.value)}
              placeholder="Search options..."
              className="w-full border border-gray-200 rounded-md px-2.5 py-1 text-xs mb-1 bg-gray-50"
            />
          )}
          <div className="relative">
            <select
              value={(value as string) ?? ""}
              onChange={(e) => onChange?.(e.target.value)}
              disabled={isDisabled || isCanvas || optionsLoading}
              className={`${baseClass} border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white ${liveInputCls} ${alignCls} ${error ? "border-red-500" : ""}`}
            >
              <option value="">
                {optionsLoading
                  ? "Loading options..."
                  : field.placeholder || "Select an option"}
              </option>
              {filteredOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {optionsLoading && (
              <Loader2 className="w-4 h-4 animate-spin text-gray-400 absolute right-8 top-2.5" />
            )}
          </div>
          {optionsError && (
            <p className="text-xs text-amber-600">{optionsError}</p>
          )}
          {error && <p className="text-xs text-red-500">{error}</p>}
        </>,
      );
    }

    case "multiselect": {
      const selected = Array.isArray(value) ? (value as string[]) : [];
      return (
        <div className="space-y-1.5">
          {renderLabel()}
          <div className="flex flex-wrap gap-2 p-2.5 border border-gray-300 rounded-md bg-white">
            {(field.options || []).map((opt) => {
              const active = selected.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={isDisabled || isCanvas}
                  onClick={() => {
                    onChange?.(
                      active
                        ? selected.filter((v) => v !== opt.value)
                        : [...selected, opt.value],
                    );
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                    active
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
      );
    }

    case "radio": {
      const isHorizontal =
        liveDisplay?.optionsLayout === "horizontal" ||
        field.config?.layout === "horizontal";
      return wrapField(
        <>
          <div
            className={`flex ${isHorizontal ? "flex-row flex-wrap gap-4" : "flex-col gap-2"}`}
          >
            {(field.options || []).map((opt) => (
              <label
                key={opt.value}
                className="flex items-center gap-2 cursor-pointer"
              >
                <input
                  type="radio"
                  name={field.id}
                  value={opt.value}
                  checked={value === opt.value}
                  onChange={() => onChange?.(opt.value)}
                  disabled={isDisabled || isCanvas}
                />
                <span className="text-sm text-gray-700">{opt.label}</span>
              </label>
            ))}
          </div>
          {error && <p className="text-xs text-red-500">{error}</p>}
        </>,
      );
    }

    case "yesno":
      return (
        <div className="space-y-1.5">
          {renderLabel()}
          <div className="inline-flex rounded-lg border border-gray-300 overflow-hidden bg-white">
            {["Yes", "No"].map((opt) => {
              const active = value === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={isDisabled || isCanvas}
                  onClick={() => onChange?.(opt)}
                  className={`px-5 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-blue-600 text-white"
                      : "bg-white text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
      );

    case "checkbox": {
      const isHorizontal = liveDisplay?.optionsLayout === "horizontal";
      return wrapField(
        <>
          <div
            className={`flex ${isHorizontal ? "flex-row flex-wrap gap-4" : "flex-col gap-2"}`}
          >
            {(field.options || []).map((opt) => (
              <label
                key={opt.value}
                className="flex items-center gap-2 cursor-pointer"
              >
                <input
                  type="checkbox"
                  value={opt.value}
                  checked={
                    Array.isArray(value)
                      ? (value as string[]).includes(opt.value)
                      : false
                  }
                  onChange={(e) => {
                    const current = Array.isArray(value)
                      ? (value as string[])
                      : [];
                    onChange?.(
                      e.target.checked
                        ? [...current, opt.value]
                        : current.filter((v) => v !== opt.value),
                    );
                  }}
                  disabled={isDisabled || isCanvas}
                />
                <span className="text-sm text-gray-700">{opt.label}</span>
              </label>
            ))}
          </div>
          {error && <p className="text-xs text-red-500">{error}</p>}
        </>,
      );
    }

    case "date":
    case "dob":
      return (
        <div className="space-y-1">
          {renderLabel()}
          <input
            type="date"
            value={(value as string) ?? ""}
            max={
              field.type === "dob"
                ? new Date().toISOString().split("T")[0]
                : undefined
            }
            onChange={(e) => onChange?.(e.target.value)}
            disabled={isDisabled}
            readOnly={isCanvas}
            className={`${baseClass} border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white ${error ? "border-red-500" : ""}`}
          />
          {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
      );

    case "time":
      return (
        <div className="space-y-1">
          {renderLabel()}
          <input
            type="time"
            value={(value as string) ?? ""}
            onChange={(e) => onChange?.(e.target.value)}
            disabled={isDisabled}
            readOnly={isCanvas}
            className={`${baseClass} border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white ${error ? "border-red-500" : ""}`}
          />
          {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
      );

    case "datetime":
      return (
        <div className="space-y-1">
          {renderLabel()}
          <input
            type="datetime-local"
            value={(value as string) ?? ""}
            onChange={(e) => onChange?.(e.target.value)}
            disabled={isDisabled}
            readOnly={isCanvas}
            className={`${baseClass} border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white ${error ? "border-red-500" : ""}`}
          />
          {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
      );

    case "file":
    case "image": {
      const fileVal = value as
        | { name: string; size: number; type: string; dataUrl?: string }
        | undefined;
      const accepted = (field.config?.acceptedTypes as string[]) || [];
      const maxSizeMB = (field.config?.maxSizeMB as number) || 5;

      return (
        <div className="space-y-1.5">
          {renderLabel()}
          {fileVal?.name ? (
            <div className="flex items-center justify-between p-3 border border-gray-200 rounded-md bg-gray-50">
              <div className="flex items-center gap-3 min-w-0">
                {field.type === "image" && fileVal.dataUrl ? (
                  <img
                    src={fileVal.dataUrl}
                    alt={fileVal.name}
                    className="w-10 h-10 object-cover rounded border"
                  />
                ) : (
                  <FileText className="w-5 h-5 text-blue-600 shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-medium text-gray-800 truncate">
                    {fileVal.name}
                  </p>
                  <p className="text-[11px] text-gray-400">
                    {(fileVal.size / 1024).toFixed(1)} KB
                  </p>
                </div>
              </div>
              {!isCanvas && !isDisabled && (
                <button
                  type="button"
                  onClick={() => onChange?.(undefined)}
                  className="p-1 text-gray-400 hover:text-red-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          ) : (
            <label
              className={`block border-2 border-dashed border-gray-300 rounded-md p-5 text-center transition-colors ${
                !isCanvas && !isDisabled
                  ? "cursor-pointer hover:border-blue-400 hover:bg-blue-50/30"
                  : ""
              }`}
            >
              <Upload className="w-5 h-5 text-gray-400 mx-auto mb-1.5" />
              <p className="text-xs font-medium text-gray-600">
                Click to upload {field.type === "image" ? "an image" : "a file"}
              </p>
              <p className="text-[11px] text-gray-400 mt-1">
                {accepted.length > 0 ? `${accepted.join(", ")} • ` : ""}
                Max {maxSizeMB} MB
              </p>
              {!isCanvas && (
                <input
                  type="file"
                  accept={accepted.join(",")}
                  disabled={isDisabled}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      onChange?.({
                        name: file.name,
                        size: file.size,
                        type: file.type,
                        dataUrl:
                          typeof reader.result === "string"
                            ? reader.result
                            : undefined,
                      });
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              )}
            </label>
          )}
          {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
      );
    }

    case "rating": {
      const max = (field.config?.max as number) || 5;
      const ratingVal = (value as number) || 0;
      return (
        <div className="space-y-1">
          {renderLabel()}
          <div className="flex gap-1">
            {Array.from({ length: max }).map((_, i) => (
              <button
                key={i}
                type="button"
                disabled={isDisabled || isCanvas}
                onClick={() => onChange?.(i + 1)}
                className={`text-2xl ${
                  i < ratingVal ? "text-yellow-400" : "text-gray-300"
                } hover:text-yellow-400 transition-colors`}
              >
                ★
              </button>
            ))}
          </div>
          {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
      );
    }

    case "slider": {
      const min = Number(field.config?.min ?? 1);
      const max = Number(field.config?.max ?? 10);
      const step = Number(field.config?.step ?? 1);
      const current = value !== undefined && value !== "" ? Number(value) : min;
      return (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div>{renderLabel()}</div>
            <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
              {current}
            </span>
          </div>
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={current}
            disabled={isDisabled || isCanvas}
            onChange={(e) => onChange?.(Number(e.target.value))}
            className="w-full accent-blue-600"
          />
          <div className="flex justify-between text-[11px] text-gray-400">
            <span>{(field.config?.minLabel as string) || min}</span>
            <span>{(field.config?.maxLabel as string) || max}</span>
          </div>
          {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
      );
    }

    case "signature":
      return (
        <div className="space-y-1">
          {renderLabel()}
          <SignaturePad
            value={value as string}
            onChange={(v) => onChange?.(v)}
            disabled={isDisabled}
            readOnly={isCanvas}
          />
          {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
      );

    case "address": {
      const addr = (value as Record<string, string>) || {};
      const updateAddr = (key: string, val: string) =>
        onChange?.({ ...addr, [key]: val });
      return (
        <div className="space-y-2">
          {renderLabel()}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              placeholder="Street Address Line 1"
              value={addr.line1 || ""}
              onChange={(e) => updateAddr("line1", e.target.value)}
              disabled={isDisabled}
              readOnly={isCanvas}
              className="sm:col-span-2 border border-gray-300 rounded-md px-3 py-2 text-sm bg-white"
            />
            <input
              type="text"
              placeholder="City"
              value={addr.city || ""}
              onChange={(e) => updateAddr("city", e.target.value)}
              disabled={isDisabled}
              readOnly={isCanvas}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm bg-white"
            />
            <input
              type="text"
              placeholder="State / Province"
              value={addr.state || ""}
              onChange={(e) => updateAddr("state", e.target.value)}
              disabled={isDisabled}
              readOnly={isCanvas}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm bg-white"
            />
            <input
              type="text"
              placeholder="Postal / ZIP Code"
              value={addr.postalCode || ""}
              onChange={(e) => updateAddr("postalCode", e.target.value)}
              disabled={isDisabled}
              readOnly={isCanvas}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm bg-white"
            />
            <input
              type="text"
              placeholder="Country"
              value={addr.country || ""}
              onChange={(e) => updateAddr("country", e.target.value)}
              disabled={isDisabled}
              readOnly={isCanvas}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm bg-white"
            />
          </div>
          {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
      );
    }

    case "heading": {
      const HeadingTag = `h${(field.config?.level as number) || 2}` as
        "h1" | "h2" | "h3" | "h4";
      return (
        <div className="pt-1">
          <HeadingTag className="text-lg font-bold text-gray-900">
            {String(field.config?.text || field.label)}
          </HeadingTag>
          {field.description && (
            <p className="text-xs text-gray-500 mt-0.5">{field.description}</p>
          )}
        </div>
      );
    }

    case "paragraph":
      return (
        <p className="text-sm text-gray-600 leading-relaxed">
          {String(field.description || field.config?.text || field.label)}
        </p>
      );

    case "divider":
      return <hr className="border-gray-200 my-2" />;

    case "spacer":
      return (
        <div style={{ height: `${Number(field.config?.height || 24)}px` }} />
      );

    case "image_block": {
      const imgUrl = field.config?.url as string;
      return imgUrl ? (
        <img
          src={imgUrl}
          alt={(field.config?.alt as string) || field.label}
          className="max-h-64 rounded-lg object-contain mx-auto"
        />
      ) : (
        <div className="border border-dashed border-gray-300 rounded-lg p-6 text-center text-xs text-gray-400">
          Image Block — Set an Image URL in properties
        </div>
      );
    }

    case "video": {
      const videoUrl = field.config?.url as string;
      return videoUrl ? (
        <div className="aspect-video w-full rounded-lg overflow-hidden bg-black">
          <iframe
            src={videoUrl}
            title={field.label}
            className="w-full h-full border-0"
            allowFullScreen
          />
        </div>
      ) : (
        <div className="border border-dashed border-gray-300 rounded-lg p-6 text-center text-xs text-gray-400">
          Video Embed — Set an embed URL in properties
        </div>
      );
    }

    case "page_break":
      return (
        <div className="flex items-center gap-3 py-2">
          <div className="flex-1 border-t-2 border-dashed border-blue-300" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-full">
            Page Break
          </span>
          <div className="flex-1 border-t-2 border-dashed border-blue-300" />
        </div>
      );

    case "hidden":
      return isCanvas ? (
        <div className="border border-dashed border-gray-300 rounded px-3 py-2 text-xs text-gray-500 bg-gray-50">
          Hidden Field: <span className="font-mono">{field.name}</span> ={" "}
          {String(field.defaultValue ?? "")}
        </div>
      ) : null;

    case "repeater": {
      const items = Array.isArray(value) ? value : [];
      const subFields = (field.config?.fields as FormField[]) || [];
      return (
        <div className="space-y-3 p-4 border border-gray-200 rounded-lg bg-gray-50">
          {renderLabel()}
          <div className="space-y-4">
            {items.map((item: any, index: number) => (
              <div
                key={index}
                className="flex gap-4 items-start bg-white p-4 border border-gray-200 rounded-md relative"
              >
                <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
                  {subFields.map((subField) => (
                    <div key={subField.id}>
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        {subField.label}
                      </label>
                      <input
                        type={subField.type === "number" ? "number" : "text"}
                        className="w-full border border-gray-300 rounded-md px-3 py-1.5 text-sm"
                        value={item[subField.name] || ""}
                        disabled={isDisabled}
                        readOnly={isCanvas}
                        onChange={(e) => {
                          const newItems = [...items];
                          newItems[index] = {
                            ...newItems[index],
                            [subField.name]: e.target.value,
                          };
                          onChange?.(newItems);
                        }}
                      />
                    </div>
                  ))}
                </div>
                {!isCanvas && (
                  <button
                    type="button"
                    onClick={() => {
                      const newItems = items.filter((_, i) => i !== index);
                      onChange?.(newItems);
                    }}
                    className="text-red-500 hover:text-red-700 font-bold p-1"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
          {!isCanvas && (
            <button
              type="button"
              onClick={() => onChange?.([...items, {}])}
              className="text-sm text-blue-600 font-medium hover:underline"
            >
              + Add Item
            </button>
          )}
        </div>
      );
    }

    case "table": {
      const tCfg = field.tableConfig || {
        columns: [
          { id: "col_1", name: "col_1", label: "Column 1", type: "text" as const },
          { id: "col_2", name: "col_2", label: "Column 2", type: "text" as const },
        ],
        rowMode: "dynamic" as const,
        fixedRows: 3,
        minRows: 1,
        maxRows: 20,
        showHeader: true,
        bordered: true,
        cellPadding: "normal" as const,
        rowHeight: 38,
      };
      const cols = tCfg.columns || [];
      const isFixed = tCfg.rowMode === "fixed";
      const fixedCount = Math.max(1, tCfg.fixedRows ?? 3);
      const minRows = isFixed ? fixedCount : Math.max(0, tCfg.minRows ?? 1);
      const maxRows = isFixed ? fixedCount : Math.max(minRows, tCfg.maxRows ?? 20);

      const rawRows = Array.isArray(value)
        ? (value as Record<string, unknown>[])
        : [];
      const targetInitialCount = isFixed ? fixedCount : Math.max(1, minRows);
      const rows: Record<string, unknown>[] =
        rawRows.length > 0
          ? isFixed
            ? Array.from({ length: fixedCount }, (_, i) => rawRows[i] || {})
            : rawRows
          : Array.from({ length: targetInitialCount }, () => ({}));

      const showHeader = liveDisplay?.showHeader ?? tCfg.showHeader ?? true;
      const bordered = liveDisplay?.bordered ?? tCfg.bordered ?? true;
      const paddingCls =
        (liveDisplay?.cellPadding || tCfg.cellPadding) === "compact"
          ? "px-2 py-1"
          : (liveDisplay?.cellPadding || tCfg.cellPadding) === "relaxed"
            ? "px-3.5 py-2.5"
            : "px-2.5 py-1.5";
      const rowH = liveDisplay?.rowHeight ?? tCfg.rowHeight ?? 38;
      const borderCls = bordered ? "border border-gray-200" : "border-b border-gray-100";

      const updateCell = (rowIdx: number, colKey: string, cellVal: unknown) => {
        const next = rows.map((r, i) =>
          i === rowIdx ? { ...r, [colKey]: cellVal } : r,
        );
        onChange?.(next);
      };

      const addRow = () => {
        if (rows.length >= maxRows) return;
        onChange?.([...rows, {}]);
      };

      const removeRow = (rowIdx: number) => {
        if (rows.length <= minRows) return;
        onChange?.(rows.filter((_, i) => i !== rowIdx));
      };

      return wrapField(
        <div className="space-y-2">
          <div
            className={`w-full overflow-x-auto rounded-lg bg-white ${
              bordered ? "border border-gray-200" : ""
            }`}
          >
            <table className="w-full border-collapse text-xs">
              {showHeader && (
                <thead>
                  <tr className="bg-gray-50">
                    {cols.map((col) => (
                      <th
                        key={col.id}
                        style={{ width: col.width || undefined }}
                        className={`${paddingCls} ${borderCls} font-semibold text-gray-700 ${alignCls} whitespace-nowrap`}
                      >
                        {col.label}
                        {col.required && (
                          <span className="text-red-500 ml-0.5">*</span>
                        )}
                      </th>
                    ))}
                    {!isFixed && !isCanvas && (
                      <th
                        className={`${paddingCls} ${borderCls} w-10 text-center text-gray-400`}
                      >
                        #
                      </th>
                    )}
                  </tr>
                </thead>
              )}
              <tbody>
                {rows.map((row, rIdx) => (
                  <tr key={rIdx} style={{ height: `${rowH}px` }}>
                    {cols.map((col) => {
                      const colKey = col.name || col.id;
                      const cellVal = row[colKey];
                      return (
                        <td
                          key={col.id}
                          className={`${paddingCls} ${borderCls} align-middle`}
                        >
                          {col.type === "checkbox" ? (
                            <div className="flex justify-center">
                              <input
                                type="checkbox"
                                checked={Boolean(cellVal)}
                                disabled={isDisabled || isCanvas}
                                onChange={(e) =>
                                  updateCell(rIdx, colKey, e.target.checked)
                                }
                                className="h-4 w-4 rounded border-gray-300 text-blue-600"
                              />
                            </div>
                          ) : col.type === "select" ? (
                            <select
                              value={String(cellVal ?? "")}
                              disabled={isDisabled || isCanvas}
                              onChange={(e) =>
                                updateCell(rIdx, colKey, e.target.value)
                              }
                              className={`w-full border border-gray-200 rounded px-2 py-1 text-xs bg-white focus:outline-none focus:border-blue-500 ${liveInputCls}`}
                            >
                              <option value="">
                                {col.placeholder || "Select..."}
                              </option>
                              {(col.options || []).map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type={col.type}
                              value={
                                cellVal === undefined || cellVal === null
                                  ? ""
                                  : String(cellVal)
                              }
                              placeholder={col.placeholder || ""}
                              disabled={isDisabled}
                              readOnly={isCanvas}
                              onChange={(e) =>
                                updateCell(
                                  rIdx,
                                  colKey,
                                  col.type === "number" && e.target.value !== ""
                                    ? Number(e.target.value)
                                    : e.target.value,
                                )
                              }
                              className={`w-full border border-gray-200 rounded px-2 py-1 text-xs bg-white focus:outline-none focus:border-blue-500 ${liveInputCls} ${alignCls}`}
                            />
                          )}
                        </td>
                      );
                    })}
                    {!isFixed && !isCanvas && (
                      <td
                        className={`${paddingCls} ${borderCls} text-center align-middle`}
                      >
                        <button
                          type="button"
                          disabled={rows.length <= minRows}
                          onClick={() => removeRow(rIdx)}
                          className="p-1 text-gray-400 hover:text-red-500 disabled:opacity-30"
                          title="Delete row"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!isFixed && !isCanvas && rows.length < maxRows && (
            <button
              type="button"
              onClick={addRow}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              + {tCfg.addButtonText || "Add Row"}
            </button>
          )}
          {error && <p className="text-xs text-red-500">{error}</p>}
        </div>,
      );
    }

    case "calculation": {
      const currency = field.config?.currency as string | undefined;
      const displayVal =
        value !== undefined && typeof value === "number"
          ? formatCalculatedValue(value, currency)
          : value !== undefined
            ? String(value)
            : isCanvas
              ? (field.config?.formula as string) || "No formula"
              : formatCalculatedValue(0, currency);
      return (
        <div className="space-y-1">
          {renderLabel()}
          <div className="w-full bg-gray-100 border border-gray-200 rounded-md px-3 py-2 text-sm text-gray-800 font-mono">
            {displayVal}
          </div>
        </div>
      );
    }

    default:
      return isCanvas ? (
        <div className="border border-dashed border-gray-300 rounded p-3 text-sm text-gray-400 text-center">
          {field.type} field
        </div>
      ) : null;
  }
}
