import { useState, useRef, useEffect } from "react";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  GripVertical,
  Copy,
  Trash2,
  ArrowUp,
  ArrowDown,
  Plus,
  ClipboardPaste,
  Layers,
  FileText,
  ZoomIn,
  ZoomOut,
  ArrowLeft,
  ArrowRight,
  Pencil,
  Check,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Magnet,
  Boxes,
  X,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { FieldRenderer } from "@/features/form-builder/fields/FieldRenderer";
import {
  DEFAULT_PRINT_SETTINGS,
  getPaperDimensionsPx,
  toPx,
} from "@/features/form-builder/print/paper-sizes";
import type { PaperSize } from "@/features/form-builder/types/print";
import type {
  FormField,
  FormSchema,
  FormSection,
  FormSettings,
} from "@/features/form-builder/types/schema";

type ResizeDirection = "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw";

const RESIZE_HANDLES: {
  dir: ResizeDirection;
  className: string;
}[] = [
  {
    dir: "nw",
    className: "-top-1.5 -left-1.5 w-3 h-3 rounded-xs cursor-nwse-resize",
  },
  {
    dir: "n",
    className:
      "-top-1 left-1/2 -translate-x-1/2 w-7 h-2 rounded-full cursor-ns-resize",
  },
  {
    dir: "ne",
    className: "-top-1.5 -right-1.5 w-3 h-3 rounded-xs cursor-nesw-resize",
  },
  {
    dir: "e",
    className:
      "top-1/2 -right-1 -translate-y-1/2 w-2 h-7 rounded-full cursor-ew-resize",
  },
  {
    dir: "se",
    className: "-bottom-1.5 -right-1.5 w-3 h-3 rounded-xs cursor-nwse-resize",
  },
  {
    dir: "s",
    className:
      "-bottom-1 left-1/2 -translate-x-1/2 w-7 h-2 rounded-full cursor-ns-resize",
  },
  {
    dir: "sw",
    className: "-bottom-1.5 -left-1.5 w-3 h-3 rounded-xs cursor-nesw-resize",
  },
  {
    dir: "w",
    className:
      "top-1/2 -left-1 -translate-y-1/2 w-2 h-7 rounded-full cursor-ew-resize",
  },
];

interface SortableFieldCardProps {
  field: FormField;
  sectionCols: number;
  gridRef: React.RefObject<HTMLDivElement | null>;
  isSelected: boolean;
  isMultiSelected?: boolean;
  isFirst: boolean;
  isLast: boolean;
  onSelect: () => void;
  onToggleMultiSelect?: () => void;
  onDuplicate: () => void;
  onCopy: () => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onResizeLayout: (layout: FormField["layout"]) => void;
}

function SortableFieldCard({
  field,
  sectionCols,
  gridRef,
  isSelected,
  isMultiSelected = false,
  isFirst,
  isLast,
  onSelect,
  onToggleMultiSelect,
  onDuplicate,
  onCopy,
  onDelete,
  onMoveUp,
  onMoveDown,
  onResizeLayout,
}: SortableFieldCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [liveResize, setLiveResize] = useState<{
    width?: number;
    minHeight?: number;
    label: string;
  } | null>(null);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
    isOver,
  } = useSortable({
    id: field.id,
    data: {
      source: "canvas",
      field,
    },
  });

  const setCombinedRef = (node: HTMLDivElement | null) => {
    setNodeRef(node);
    cardRef.current = node;
  };

  useEffect(() => {
    return () => {
      document.body.classList.remove("select-none");
    };
  }, []);

  const handleResizePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    dir: ResizeDirection,
  ) => {
    e.stopPropagation();
    e.preventDefault();
    if (!isSelected) onSelect();

    const cardEl = cardRef.current;
    if (!cardEl) return;

    const cardRect = cardEl.getBoundingClientRect();
    const gridWidth =
      gridRef.current?.getBoundingClientRect().width || cardRect.width;
    const startX = e.clientX;
    const startY = e.clientY;
    const startW = cardRect.width;
    const startH = cardRect.height;

    const affectsHorizontal = dir.includes("e") || dir.includes("w");
    const affectsVertical = dir.includes("n") || dir.includes("s");

    let latestWidth = startW;
    let latestHeight = startH;

    document.body.classList.add("select-none");

    const computeMetrics = (clientX: number, clientY: number) => {
      let nextW = startW;
      let nextH = startH;

      if (dir.includes("e")) nextW = startW + (clientX - startX);
      if (dir.includes("w")) nextW = startW + (startX - clientX);
      if (dir.includes("s")) nextH = startH + (clientY - startY);
      if (dir.includes("n")) nextH = startH + (startY - clientY);

      nextW = Math.max(120, Math.min(gridWidth, nextW));
      nextH = Math.max(64, Math.min(600, nextH));
      return { nextW, nextH };
    };

    const onPointerMove = (moveEvent: PointerEvent) => {
      const { nextW, nextH } = computeMetrics(
        moveEvent.clientX,
        moveEvent.clientY,
      );
      latestWidth = nextW;
      latestHeight = nextH;

      const snappedCols =
        sectionCols > 1
          ? Math.max(
              1,
              Math.min(
                sectionCols,
                Math.round((nextW / gridWidth) * sectionCols),
              ),
            )
          : 1;
      const pct = Math.max(
        20,
        Math.min(100, Math.round((nextW / gridWidth) * 100)),
      );

      const widthLabel =
        sectionCols > 1 ? `${snappedCols}/${sectionCols} cols` : `${pct}%`;
      const heightLabel = `${Math.round(nextH)}px`;

      setLiveResize({
        width: affectsHorizontal ? Math.round(nextW) : undefined,
        minHeight: affectsVertical ? Math.round(nextH) : undefined,
        label:
          affectsHorizontal && affectsVertical
            ? `${widthLabel} × ${heightLabel}`
            : affectsHorizontal
              ? widthLabel
              : heightLabel,
      });
    };

    const onPointerUp = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      document.body.classList.remove("select-none");
      setLiveResize(null);

      const nextLayout: NonNullable<FormField["layout"]> = {
        ...field.layout,
      };

      if (affectsHorizontal) {
        const currentX = field.layout?.xPct ?? 0;
        const maxAllowedW = Math.max(20, 100 - currentX);
        const pct = Math.max(
          20,
          Math.min(maxAllowedW, Math.round((latestWidth / gridWidth) * 100)),
        );
        nextLayout.widthPct = pct;
        nextLayout.customWidth = pct >= 96 ? undefined : pct;
        nextLayout.width = pct >= 96 ? "full" : pct <= 35 ? "third" : "half";
        nextLayout.colSpan = undefined;
      }

      if (affectsVertical) {
        const roundedH = Math.round(latestHeight);
        nextLayout.minHeight = roundedH <= 76 ? undefined : roundedH;
      }

      onResizeLayout(nextLayout);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
  };

  const effectiveWidthPct =
    field.layout?.widthPct ??
    field.layout?.customWidth ??
    (field.liveDisplay?.width === "half"
      ? 50
      : field.liveDisplay?.width === "third"
        ? 33
        : 100);
  const clampedWidthPct = Math.max(20, Math.min(100, effectiveWidthPct));
  const clampedXPct = Math.max(
    0,
    Math.min(100 - clampedWidthPct, field.layout?.xPct ?? 0),
  );

  const alignField = (pos: "left" | "center" | "right") => {
    const nextW = clampedWidthPct;
    const nextX =
      pos === "left"
        ? 0
        : pos === "center"
          ? Math.max(0, Math.round((100 - nextW) / 2))
          : Math.max(0, 100 - nextW);
    onResizeLayout({
      ...field.layout,
      widthPct: nextW,
      xPct: nextX,
    });
  };

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: liveResize ? "none" : transition,
    width: liveResize?.width
      ? `${liveResize.width}px`
      : `${clampedWidthPct}%`,
    marginLeft: liveResize?.width ? undefined : `${clampedXPct}%`,
    maxWidth: "100%",
    minHeight: liveResize?.minHeight
      ? `${liveResize.minHeight}px`
      : field.layout?.minHeight
        ? `${field.layout.minHeight}px`
        : undefined,
    zIndex: liveResize ? 40 : isSelected ? 20 : undefined,
  };

  return (
    <div
      ref={setCombinedRef}
      style={style}
      onClick={(e) => {
        e.stopPropagation();
        if ((e.ctrlKey || e.metaKey) && onToggleMultiSelect) {
          onToggleMultiSelect();
          return;
        }
        onSelect();
      }}
      className={`group relative rounded-lg border bg-white p-3.5 transition-all cursor-pointer hover:z-20 ${
        isDragging ? "opacity-40 shadow-lg ring-2 ring-blue-400" : ""
      } ${isOver && !isDragging ? "border-t-4 border-t-blue-500" : ""} ${
        isMultiSelected
          ? "border-indigo-500 ring-2 ring-indigo-200 bg-indigo-50/20 shadow-sm"
          : isSelected
            ? "border-blue-500 ring-2 ring-blue-100 shadow-sm"
            : "border-gray-200 hover:border-gray-300"
      }`}
    >
      {/* Multi-select checkbox */}
      {onToggleMultiSelect && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleMultiSelect();
          }}
          title="Select for Field Group (or Ctrl/Cmd+Click)"
          className={`absolute -top-2.5 left-3 w-5 h-5 rounded border flex items-center justify-center z-30 transition-all ${
            isMultiSelected
              ? "bg-indigo-600 border-indigo-600 text-white opacity-100 shadow-xs"
              : "bg-white border-gray-300 text-transparent opacity-0 group-hover:opacity-100 hover:border-indigo-400"
          }`}
        >
          <Check className="w-3 h-3" />
        </button>
      )}
      {/* 8-point Resize Handles when selected */}
      {isSelected &&
        RESIZE_HANDLES.map((h) => (
          <div
            key={h.dir}
            role="slider"
            aria-label={`Resize ${h.dir}`}
            title="Drag to resize"
            onPointerDown={(e) => handleResizePointerDown(e, h.dir)}
            onClick={(e) => e.stopPropagation()}
            className={`absolute z-20 bg-white border-2 border-blue-600 shadow-xs hover:bg-blue-600 hover:scale-110 transition-transform touch-none ${h.className}`}
          />
        ))}

      {/* Live Resize Dimension Badge */}
      {liveResize && (
        <div className="absolute -bottom-7 left-1/2 -translate-x-1/2 z-40 px-2 py-0.5 rounded bg-gray-900 text-white text-[10px] font-medium whitespace-nowrap shadow-md pointer-events-none">
          {liveResize.label}
        </div>
      )}

      {/* Top Action Bar on hover/selected */}
      <div
        className={`absolute -top-4 right-4 flex items-center gap-0.5 bg-white border border-gray-200 rounded-md shadow-sm px-1 py-0.5 z-30 transition-opacity ${
          isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
        }`}
      >
        <button
          type="button"
          {...listeners}
          {...attributes}
          title="Drag to reorder"
          className="p-1 text-gray-400 hover:text-gray-700 cursor-grab active:cursor-grabbing"
        >
          <GripVertical className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={isFirst}
          onClick={(e) => {
            e.stopPropagation();
            onMoveUp();
          }}
          title="Move Up"
          className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-30"
        >
          <ArrowUp className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={isLast}
          onClick={(e) => {
            e.stopPropagation();
            onMoveDown();
          }}
          title="Move Down"
          className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-30"
        >
          <ArrowDown className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            alignField("left");
          }}
          title="Align Left"
          className={`p-1 hover:text-blue-600 ${
            clampedXPct === 0 ? "text-blue-600" : "text-gray-400"
          }`}
        >
          <AlignLeft className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            alignField("center");
          }}
          title="Align Center"
          className="p-1 text-gray-400 hover:text-blue-600"
        >
          <AlignCenter className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            alignField("right");
          }}
          title="Align Right"
          className="p-1 text-gray-400 hover:text-blue-600"
        >
          <AlignRight className="w-3.5 h-3.5" />
        </button>
        <div className="w-px h-3.5 bg-gray-200 mx-0.5" />
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onCopy();
          }}
          title="Copy (Ctrl+C)"
          className="p-1 text-gray-400 hover:text-blue-600"
        >
          <ClipboardPaste className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDuplicate();
          }}
          title="Duplicate"
          className="p-1 text-gray-400 hover:text-blue-600"
        >
          <Copy className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          title="Delete (Del)"
          className="p-1 text-gray-400 hover:text-red-600"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Render field preview in canvas mode */}
      <div className="pointer-events-none">
        <FieldRenderer field={field} mode="canvas" />
      </div>
    </div>
  );
}

interface DroppableSectionProps {
  section: FormSection;
  isSelected: boolean;
  selectedFieldId: string | null;
  selectedFieldIds?: string[];
  canDelete: boolean;
  hasCopiedField: boolean;
  onSelectSection: () => void;
  onDeleteSection: () => void;
  onSelectField: (fieldId: string) => void;
  onToggleMultiSelectField?: (fieldId: string) => void;
  onDuplicateField: (fieldId: string) => void;
  onCopyField: (fieldId: string) => void;
  onPasteField: () => void;
  onDeleteField: (fieldId: string) => void;
  onMoveFieldOffset: (fieldId: string, dir: "up" | "down") => void;
  onUpdateField: (fieldId: string, patch: Partial<FormField>) => void;
}

function DroppableSection({
  section,
  isSelected,
  selectedFieldId,
  selectedFieldIds = [],
  canDelete,
  hasCopiedField,
  onSelectSection,
  onDeleteSection,
  onSelectField,
  onToggleMultiSelectField,
  onDuplicateField,
  onCopyField,
  onPasteField,
  onDeleteField,
  onMoveFieldOffset,
  onUpdateField,
}: DroppableSectionProps) {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const { setNodeRef, isOver } = useDroppable({
    id: section.id,
    data: {
      source: "section",
      sectionId: section.id,
    },
  });

  return (
    <div
      ref={setNodeRef}
      onClick={onSelectSection}
      className={`rounded-xl border bg-white/95 shadow-2xs transition-all ${
        isOver
          ? "border-blue-500 ring-2 ring-blue-100 bg-blue-50/10"
          : isSelected && !selectedFieldId
            ? "border-blue-400 ring-2 ring-blue-50"
            : "border-gray-200"
      }`}
    >
      {/* Paper Page Header */}
      <div className="px-4 py-2.5 border-b border-gray-100 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Layers className="w-3.5 h-3.5 text-gray-400 shrink-0" />
            <h3 className="text-xs font-semibold text-gray-800 truncate">
              {section.title || "Page"}
            </h3>
          </div>
          {section.description && (
            <p className="text-[11px] text-gray-500 mt-0.5 truncate">
              {section.description}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {hasCopiedField && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onPasteField();
              }}
              className="h-7 px-2 text-xs text-blue-600"
            >
              Paste Field
            </Button>
          )}
          {canDelete && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={(e) => {
                e.stopPropagation();
                onDeleteSection();
              }}
              className="h-7 w-7 text-gray-400 hover:text-red-600"
              title="Delete Paper"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Free-Positioned Fields Inside Paper Boundaries */}
      <div className="p-4 pt-5">
        <SortableContext
          items={section.fields.map((f) => f.id)}
          strategy={verticalListSortingStrategy}
        >
          {section.fields.length > 0 ? (
            <div ref={gridRef} className="space-y-4 w-full overflow-visible">
              {section.fields.map((field, index) => (
                <div
                  key={field.id}
                  className="w-full min-w-0 max-w-full"
                >
                  <SortableFieldCard
                    field={field}
                    sectionCols={1}
                    gridRef={gridRef}
                    isSelected={selectedFieldId === field.id}
                    isMultiSelected={selectedFieldIds.includes(field.id)}
                    isFirst={index === 0}
                    isLast={index === section.fields.length - 1}
                    onSelect={() => onSelectField(field.id)}
                    onToggleMultiSelect={
                      onToggleMultiSelectField
                        ? () => onToggleMultiSelectField(field.id)
                        : undefined
                    }
                    onDuplicate={() => onDuplicateField(field.id)}
                    onCopy={() => onCopyField(field.id)}
                    onDelete={() => onDeleteField(field.id)}
                    onMoveUp={() => onMoveFieldOffset(field.id, "up")}
                    onMoveDown={() => onMoveFieldOffset(field.id, "down")}
                    onResizeLayout={(layout) =>
                      onUpdateField(field.id, { layout })
                    }
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="border-2 border-dashed border-gray-200 rounded-lg py-10 text-center text-xs text-gray-400">
              Drag a field here or click a field in the library to add it
            </div>
          )}
        </SortableContext>
      </div>
    </div>
  );
}

interface FormCanvasProps {
  schema: FormSchema;
  selectedFieldId: string | null;
  selectedFieldIds?: string[];
  selectedSectionId: string | null;
  hasCopiedField: boolean;
  onSelectSection: (sectionId: string) => void;
  onSelectField: (fieldId: string | null, sectionId: string) => void;
  onToggleMultiSelectField?: (fieldId: string) => void;
  onClearMultiSelect?: () => void;
  onSaveAsFieldGroup?: (fields: FormField[]) => void;
  onAddSection: () => void;
  onDeleteSection: (sectionId: string) => void;
  onDuplicateField: (fieldId: string) => void;
  onCopyField: (fieldId: string) => void;
  onPasteField: (sectionId: string) => void;
  onDeleteField: (fieldId: string) => void;
  onMoveFieldOffset: (fieldId: string, dir: "up" | "down") => void;
  onUpdateField: (fieldId: string, patch: Partial<FormField>) => void;
  onUpdateSection?: (sectionId: string, updates: Partial<FormSection>) => void;
  onReorderSections?: (sections: FormSection[]) => void;
  onUpdateSettings?: (updates: Partial<FormSettings>) => void;
  onSelectHeading?: () => void;
}

const DEFAULT_PAPER_MARGINS = {
  top: 15,
  right: 15,
  bottom: 15,
  left: 15,
};

export function FormCanvas({
  schema,
  selectedFieldId,
  selectedFieldIds = [],
  selectedSectionId,
  hasCopiedField,
  onSelectSection,
  onSelectField,
  onToggleMultiSelectField,
  onClearMultiSelect,
  onSaveAsFieldGroup,
  onAddSection,
  onDeleteSection,
  onDuplicateField,
  onCopyField,
  onPasteField,
  onDeleteField,
  onMoveFieldOffset,
  onUpdateField,
  onUpdateSection,
  onReorderSections,
  onUpdateSettings,
  onSelectHeading,
}: FormCanvasProps) {
  const [confirmDelete, setConfirmDelete] = useState<{
    type: "field" | "section";
    id: string;
    label: string;
  } | null>(null);
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const [editingStepTitle, setEditingStepTitle] = useState("");
  const paperContentRef = useRef<HTMLDivElement | null>(null);
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const [contentHeightPx, setContentHeightPx] = useState(0);
  const [workspaceWidth, setWorkspaceWidth] = useState(0);

  const paperLayout = schema.settings?.paperLayout || {};
  const paperSize: PaperSize = paperLayout.paperSize || "A4";
  const orientation = paperLayout.orientation || "portrait";
  const unit = paperLayout.unit || "mm";
  const customWidth = paperLayout.customWidth || 210;
  const customHeight = paperLayout.customHeight || 297;
  const margins = paperLayout.margins || DEFAULT_PAPER_MARGINS;
  const zoom = paperLayout.zoom || 0.9;

  const dims = getPaperDimensionsPx({
    ...DEFAULT_PRINT_SETTINGS,
    paperSize,
    orientation,
    unit,
    customWidth,
    customHeight,
  });

  const mTop = toPx(margins.top, unit);
  const mRight = toPx(margins.right, unit);
  const mBottom = toPx(margins.bottom, unit);
  const mLeft = toPx(margins.left, unit);

  useEffect(() => {
    const el = paperContentRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setContentHeightPx(el.scrollHeight);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [schema, paperSize, orientation, margins, zoom]);

  useEffect(() => {
    const ws = workspaceRef.current;
    if (!ws) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? ws.clientWidth;
      if (w > 0) setWorkspaceWidth(w);
    });
    ro.observe(ws);
    return () => ro.disconnect();
  }, []);

  const effectiveZoom =
    workspaceWidth > 0
      ? Math.min(zoom, Math.max(0.32, (workspaceWidth - 32) / dims.widthPx))
      : zoom;

  const updatePaperLayout = (
    patch: Partial<NonNullable<FormSettings["paperLayout"]>>,
  ) => {
    onUpdateSettings?.({
      paperLayout: {
        ...paperLayout,
        enabled: true,
        ...patch,
      },
    });
  };

  const isMultiStep = !!schema.settings?.isMultiStep;
  const activeStepSection =
    schema.sections.find((s) => s.id === selectedSectionId) ||
    schema.sections[0];
  const visibleSections = isMultiStep
    ? activeStepSection
      ? [activeStepSection]
      : []
    : schema.sections;

  const moveStep = (idx: number, dir: -1 | 1) => {
    if (!onReorderSections) return;
    const target = idx + dir;
    if (target < 0 || target >= schema.sections.length) return;
    const next = [...schema.sections];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    onReorderSections(next);
  };

  const pageCount = Math.max(
    1,
    Math.ceil(Math.max(contentHeightPx, dims.heightPx) / dims.heightPx),
  );

  return (
    <main
      className="flex-1 bg-gray-100/90 flex flex-col min-w-0 overflow-hidden"
      onClick={() => onSelectField(null, selectedSectionId || "")}
    >
      {/* Top Paper Layout & Stepper Controls */}
      <div
        className="bg-white border-b border-gray-200 px-3 py-2 flex flex-col gap-2 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Row 1: Paper Size, Orientation, Margins, Zoom */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 font-semibold text-gray-700">
              <FileText className="w-3.5 h-3.5 text-blue-600" />
              Paper:
            </span>
            <select
              value={paperSize}
              onChange={(e) =>
                updatePaperLayout({ paperSize: e.target.value as PaperSize })
              }
              className="h-7 rounded border border-gray-200 px-2 text-xs bg-white font-medium"
            >
              <option value="A4">A4 (210×297 mm)</option>
              <option value="A3">A3 (297×420 mm)</option>
              <option value="A5">A5 (148×210 mm)</option>
              <option value="Letter">Letter (8.5×11 in)</option>
              <option value="Legal">Legal (8.5×14 in)</option>
              <option value="Tabloid">Tabloid (11×17 in)</option>
              <option value="Custom">Custom Size</option>
            </select>

            {paperSize === "Custom" && (
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={50}
                  max={2000}
                  value={customWidth}
                  onChange={(e) =>
                    updatePaperLayout({
                      customWidth: Number(e.target.value) || 210,
                    })
                  }
                  className="w-14 h-7 rounded border border-gray-200 px-1.5 text-xs"
                  title="Width (mm)"
                />
                <span className="text-gray-400">×</span>
                <input
                  type="number"
                  min={50}
                  max={2000}
                  value={customHeight}
                  onChange={(e) =>
                    updatePaperLayout({
                      customHeight: Number(e.target.value) || 297,
                    })
                  }
                  className="w-14 h-7 rounded border border-gray-200 px-1.5 text-xs"
                  title="Height (mm)"
                />
                <span className="text-[11px] text-gray-400">mm</span>
              </div>
            )}

            <select
              value={orientation}
              onChange={(e) =>
                updatePaperLayout({
                  orientation: e.target.value as "portrait" | "landscape",
                })
              }
              className="h-7 rounded border border-gray-200 px-2 text-xs bg-white"
            >
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
            </select>

            <div className="hidden sm:flex items-center gap-1 border-l pl-2 border-gray-200">
              <span className="text-[11px] text-gray-500">Margin:</span>
              <input
                type="number"
                min={0}
                max={60}
                value={margins.top}
                onChange={(e) => {
                  const v = Math.max(0, Number(e.target.value) || 0);
                  updatePaperLayout({
                    margins: { top: v, right: v, bottom: v, left: v },
                  });
                }}
                className="w-12 h-7 rounded border border-gray-200 px-1.5 text-xs"
                title="Page margin (mm)"
              />
              <span className="text-[11px] text-gray-400">mm</span>
            </div>

            <span className="hidden md:inline-block text-[11px] text-gray-400">
              {dims.widthMm} × {dims.heightMm} mm • {pageCount}{" "}
              {pageCount === 1 ? "page" : "pages"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <label className="flex items-center gap-1.5 px-2 py-1 rounded border border-gray-200 bg-gray-50 cursor-pointer text-[11px] font-medium text-gray-700">
              <input
                type="checkbox"
                checked={paperLayout.snapToGrid ?? true}
                onChange={(e) =>
                  updatePaperLayout({ snapToGrid: e.target.checked })
                }
                className="rounded"
              />
              <Magnet className="w-3 h-3 text-blue-600" />
              Snap
            </label>

            <label className="flex items-center gap-1.5 px-2 py-1 rounded border border-gray-200 bg-gray-50 cursor-pointer text-[11px] font-medium text-gray-700">
              <input
                type="checkbox"
                checked={isMultiStep}
                onChange={(e) =>
                  onUpdateSettings?.({ isMultiStep: e.target.checked })
                }
                className="rounded"
              />
              Multi-Step
            </label>

            <div className="flex items-center gap-0.5 border border-gray-200 rounded px-1 py-0.5 bg-gray-50">
              <button
                type="button"
                onClick={() =>
                  updatePaperLayout({
                    zoom: Math.max(0.5, +(zoom - 0.1).toFixed(2)),
                  })
                }
                className="p-0.5 text-gray-600 hover:text-gray-900"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-medium w-9 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() =>
                  updatePaperLayout({
                    zoom: Math.min(1.25, +(zoom + 0.1).toFixed(2)),
                  })
                }
                className="p-0.5 text-gray-600 hover:text-gray-900"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Interactive Stepper Bar when Multi-Step is enabled */}
        {isMultiStep && (
          <div className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-gray-100">
            {schema.sections.map((sec, idx) => {
              const isActive = activeStepSection?.id === sec.id;
              const isEditing = editingStepId === sec.id;
              return (
                <div
                  key={sec.id}
                  className={`group flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs shrink-0 transition-colors ${
                    isActive
                      ? "bg-blue-50 border-blue-500 text-blue-800 font-semibold"
                      : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  {isEditing ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={editingStepTitle}
                        onChange={(e) => setEditingStepTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            onUpdateSection?.(sec.id, {
                              title: editingStepTitle || `Step ${idx + 1}`,
                            });
                            setEditingStepId(null);
                          }
                        }}
                        autoFocus
                        className="w-28 h-6 px-1.5 text-xs bg-white border border-blue-400 rounded"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateSection?.(sec.id, {
                            title: editingStepTitle || `Step ${idx + 1}`,
                          });
                          setEditingStepId(null);
                        }}
                        className="p-0.5 text-emerald-600"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSection(sec.id);
                        onSelectField(null, sec.id);
                      }}
                      className="flex items-center gap-1.5"
                    >
                      <span
                        className={`w-4 h-4 rounded-full text-[10px] flex items-center justify-center ${
                          isActive
                            ? "bg-blue-600 text-white"
                            : "bg-gray-300 text-gray-700"
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="max-w-[120px] truncate">
                        {sec.title || `Step ${idx + 1}`}
                      </span>
                      <span className="text-[10px] text-gray-400">
                        ({sec.fields.length})
                      </span>
                    </button>
                  )}

                  {isActive && !isEditing && (
                    <div className="flex items-center gap-0.5 pl-1 border-l border-blue-200">
                      <button
                        type="button"
                        title="Rename Step"
                        onClick={() => {
                          setEditingStepId(sec.id);
                          setEditingStepTitle(sec.title || `Step ${idx + 1}`);
                        }}
                        className="p-0.5 text-blue-600 hover:text-blue-800"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        title="Move Step Left"
                        disabled={idx === 0}
                        onClick={() => moveStep(idx, -1)}
                        className="p-0.5 text-blue-600 hover:text-blue-800 disabled:opacity-30"
                      >
                        <ArrowLeft className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        title="Move Step Right"
                        disabled={idx === schema.sections.length - 1}
                        onClick={() => moveStep(idx, 1)}
                        className="p-0.5 text-blue-600 hover:text-blue-800 disabled:opacity-30"
                      >
                        <ArrowRight className="w-3 h-3" />
                      </button>
                      {schema.sections.length > 1 && (
                        <button
                          type="button"
                          title="Delete Step"
                          onClick={() =>
                            setConfirmDelete({
                              type: "section",
                              id: sec.id,
                              label: sec.title || `Step ${idx + 1}`,
                            })
                          }
                          className="p-0.5 text-red-500 hover:text-red-700"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onAddSection()}
              className="h-7 px-2.5 text-xs gap-1 shrink-0 border-dashed"
            >
              <Plus className="w-3.5 h-3.5" /> Add Step
            </Button>
          </div>
        )}
      </div>

      {/* Scrollable Paper Workspace */}
      <div
        ref={workspaceRef}
        className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-8 flex justify-center items-start bg-slate-100/80"
      >
        <div
          style={{
            width: `${dims.widthPx * effectiveZoom}px`,
            minHeight: `${Math.max(dims.heightPx, contentHeightPx) * effectiveZoom}px`,
          }}
        >
          <div
            ref={paperContentRef}
            className="relative bg-white shadow-[0_10px_35px_rgba(15,23,42,0.1)] border border-gray-300/90 rounded-[2px] origin-top-left box-border overflow-x-hidden"
            style={{
              width: `${dims.widthPx}px`,
              minHeight: `${dims.heightPx}px`,
              transform: `scale(${effectiveZoom})`,
              paddingTop: `${mTop}px`,
              paddingRight: `${mRight}px`,
              paddingBottom: `${mBottom}px`,
              paddingLeft: `${mLeft}px`,
            }}
          >
            {/* Printable Margin Guide */}
            <div
              className="pointer-events-none absolute border border-dashed border-slate-200/90"
              style={{
                top: `${mTop}px`,
                right: `${mRight}px`,
                bottom: `${mBottom}px`,
                left: `${mLeft}px`,
              }}
            />

            {/* Page Boundary Guides */}
            {Array.from({ length: Math.max(0, pageCount - 1) }).map((_, i) => (
              <div
                key={i}
                className="pointer-events-none absolute left-0 right-0 border-t-2 border-dashed border-blue-300 z-20 flex justify-end pr-2"
                style={{ top: `${(i + 1) * dims.heightPx}px` }}
              >
                <span className="-mt-2.5 bg-blue-50 text-blue-700 text-[10px] font-medium px-1.5 rounded border border-blue-200">
                  Page {i + 1} / Page {i + 2}
                </span>
              </div>
            ))}

            <div className="relative z-10 space-y-6">
              {/* Proper Paper Heading Card (Strictly Clamped Inside Paper) */}
              {(() => {
                const hs = schema.settings?.headingSettings;
                const align = hs?.alignment || "left";
                const alignCls =
                  align === "center"
                    ? "text-center"
                    : align === "right"
                      ? "text-right"
                      : "text-left";
                const padCls =
                  hs?.spacing === "compact"
                    ? "p-4"
                    : hs?.spacing === "relaxed"
                      ? "p-7"
                      : "p-5 sm:p-6";
                const safeWidthPct = Math.max(
                  30,
                  Math.min(100, hs?.widthPct ?? 100),
                );
                const maxOffsetPct = Math.max(0, 100 - safeWidthPct);
                const safeOffsetPct = Math.max(
                  0,
                  Math.min(maxOffsetPct, hs?.offsetX ?? 0),
                );
                const safeFontSize = Math.max(
                  14,
                  Math.min(48, hs?.fontSize ?? 22),
                );
                const safeRadius = Math.max(
                  0,
                  Math.min(24, hs?.borderRadius ?? 12),
                );
                const safeLogoSize = Math.max(
                  24,
                  Math.min(96, hs?.logoSize ?? 40),
                );
                const safeMarginTop = Math.max(
                  0,
                  Math.min(60, hs?.marginTop ?? 0),
                );
                const safeMarginBottom = Math.max(
                  0,
                  Math.min(60, hs?.marginBottom ?? 0),
                );
                const borderStyle = hs?.borderStyle || "solid";
                const borderCls =
                  borderStyle === "none"
                    ? "border-transparent"
                    : borderStyle === "dashed"
                      ? "border-dashed border-gray-300"
                      : "border-gray-200/90";
                const showAccent = hs?.showAccentBar !== false;
                const accentColor = hs?.accentColor || "#2563eb";

                return (
                  <div
                    className="w-full max-w-full box-border"
                    style={{
                      marginTop: `${safeMarginTop}px`,
                      marginBottom: `${safeMarginBottom}px`,
                    }}
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectHeading?.();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelectHeading?.();
                        }
                      }}
                      title="Click to adjust and design paper heading"
                      className={`group relative border shadow-xs overflow-hidden max-w-full box-border cursor-pointer transition-all hover:ring-2 hover:ring-blue-300 ${borderCls}`}
                      style={{
                        width: `${safeWidthPct}%`,
                        marginLeft: `${safeOffsetPct}%`,
                        backgroundColor: hs?.backgroundColor || "#ffffff",
                        borderRadius: `${safeRadius}px`,
                      }}
                    >
                      <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute top-2 right-2 z-10 px-2 py-0.5 rounded bg-gray-900/80 text-white text-[10px] font-medium">
                        Click to design heading
                      </span>
                      {showAccent && (
                        <div
                          className="h-1.5 w-full"
                          style={{
                            background: hs?.accentColor
                              ? accentColor
                              : "linear-gradient(to right, #2563eb, #4f46e5)",
                          }}
                        />
                      )}
                      <div className={`${padCls} ${alignCls}`}>
                        {schema.settings?.logoUrl && (
                          <img
                            src={schema.settings.logoUrl}
                            alt="Form logo"
                            className={`mb-3 object-contain max-w-full ${
                              align === "center"
                                ? "mx-auto"
                                : align === "right"
                                  ? "ml-auto"
                                  : ""
                            }`}
                            style={{ height: `${safeLogoSize}px` }}
                          />
                        )}
                        {hs?.organization && (
                          <p
                            className="text-[11px] font-semibold uppercase tracking-wider mb-1 break-words"
                            style={{ color: accentColor }}
                          >
                            {hs.organization}
                          </p>
                        )}
                        <h1
                          className="tracking-tight break-words"
                          style={{
                            fontSize: `${safeFontSize}px`,
                            fontWeight: Number(hs?.fontWeight || 700),
                            color: hs?.textColor || "#111827",
                          }}
                        >
                          {schema.title || "Untitled Form"}
                        </h1>
                        {hs?.subtitle && (
                          <p className="text-xs font-medium text-gray-500 mt-1 break-words">
                            {hs.subtitle}
                          </p>
                        )}
                        {schema.description && (
                          <p className="text-sm text-gray-600 mt-1.5 leading-relaxed break-words">
                            {schema.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Active Paper or All Papers */}
              {visibleSections.map((section) => (
                <DroppableSection
                  key={section.id}
                  section={section}
                  isSelected={selectedSectionId === section.id}
                  selectedFieldId={selectedFieldId}
                  selectedFieldIds={selectedFieldIds}
                  canDelete={schema.sections.length > 1}
                  hasCopiedField={hasCopiedField}
                  onSelectSection={() => {
                    onSelectField(null, section.id);
                    onSelectSection(section.id);
                  }}
                  onDeleteSection={() =>
                    setConfirmDelete({
                      type: "section",
                      id: section.id,
                      label: section.title || "Untitled Paper",
                    })
                  }
                  onSelectField={(fId) => onSelectField(fId, section.id)}
                  onToggleMultiSelectField={onToggleMultiSelectField}
                  onDuplicateField={onDuplicateField}
                  onCopyField={onCopyField}
                  onPasteField={() => onPasteField(section.id)}
                  onDeleteField={(fieldId) => {
                    const target = section.fields.find((f) => f.id === fieldId);
                    setConfirmDelete({
                      type: "field",
                      id: fieldId,
                      label: target?.label || "this field",
                    });
                  }}
                  onMoveFieldOffset={onMoveFieldOffset}
                  onUpdateField={onUpdateField}
                />
              ))}

              {/* Single Add Paper Button */}
              <div className="flex justify-center pt-2 pb-6">
                <Button
                  type="button"
                  variant="outline"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddSection();
                  }}
                  className="gap-2 bg-white border-dashed border-gray-300 hover:border-blue-400 hover:text-blue-600"
                >
                  <Plus className="w-4 h-4" /> Add Paper
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Floating Multi-Select Field Group Action Bar */}
      {selectedFieldIds.length > 0 && onSaveAsFieldGroup && (
        <div className="fixed bottom-16 md:bottom-6 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-4 py-2.5 rounded-full bg-slate-900 text-white shadow-xl border border-slate-700">
          <span className="text-xs font-medium">
            {selectedFieldIds.length}{" "}
            {selectedFieldIds.length === 1 ? "field" : "fields"} selected
          </span>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              const allFields = schema.sections.flatMap((s) => s.fields);
              const picked = allFields.filter((f) =>
                selectedFieldIds.includes(f.id),
              );
              if (picked.length > 0) onSaveAsFieldGroup(picked);
            }}
            className="h-7 px-3 text-xs gap-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-full"
          >
            <Boxes className="w-3.5 h-3.5" /> Save as Field Group
          </Button>
          {onClearMultiSelect && (
            <button
              type="button"
              onClick={onClearMultiSelect}
              className="p-1 rounded-full text-slate-300 hover:text-white hover:bg-slate-800"
              title="Clear selection"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={!!confirmDelete}
        onOpenChange={(open) => !open && setConfirmDelete(null)}
      >
        <DialogContent className="max-w-sm bg-white rounded-xl p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-gray-900">
              Delete{" "}
              {confirmDelete?.type === "section"
                ? isMultiStep
                  ? "Step"
                  : "Section"
                : "Field"}
              ?
            </DialogTitle>
          </DialogHeader>
          <p className="text-xs text-gray-600 mt-1">
            Are you sure you want to remove{" "}
            <span className="font-semibold">{confirmDelete?.label}</span>? You
            can undo this action with Ctrl+Z.
          </p>
          <div className="flex justify-end gap-2 mt-5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmDelete(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={() => {
                if (!confirmDelete) return;
                if (confirmDelete.type === "section") {
                  onDeleteSection(confirmDelete.id);
                } else {
                  onDeleteField(confirmDelete.id);
                }
                setConfirmDelete(null);
              }}
            >
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}
