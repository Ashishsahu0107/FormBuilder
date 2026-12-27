import { useMemo } from "react";
import type { FormSchema } from "@/features/form-builder/types/schema";
import type { PrintSettings } from "@/features/form-builder/types/print";
import {
  getPaperDimensionsPx,
  toPx,
} from "@/features/form-builder/print/paper-sizes";
import { paginateFormForPrint } from "@/features/form-builder/print/print-pagination";
import { PrintableFieldRenderer } from "./PrintableFieldRenderer";

interface PrintableFormDocumentProps {
  schema: FormSchema;
  printSettings: PrintSettings;
  mode: "blank" | "filled" | "fill";
  answers?: Record<string, unknown>;
  errors?: Record<string, string>;
  onChange?: (fieldId: string, value: unknown) => void;
  selectedFieldId?: string | null;
  onSelectField?: (fieldId: string) => void;
  zoom?: number;
  activePage?: number | "all";
  submissionMeta?: {
    id?: string;
    submittedAt?: string;
    respondentName?: string;
    respondentEmail?: string;
  };
}

export function PrintableFormDocument({
  schema,
  printSettings,
  mode,
  answers = {},
  errors = {},
  onChange,
  selectedFieldId,
  onSelectField,
  zoom = 1,
  activePage = "all",
  submissionMeta,
}: PrintableFormDocumentProps) {
  const dims = useMemo(
    () => getPaperDimensionsPx(printSettings),
    [printSettings],
  );

  const pages = useMemo(
    () =>
      paginateFormForPrint(
        schema,
        printSettings,
        mode === "blank" ? "blank" : "filled",
        answers,
      ),
    [schema, printSettings, mode, answers],
  );

  const mTop = toPx(printSettings.margins.top, printSettings.unit);
  const mRight = toPx(printSettings.margins.right, printSettings.unit);
  const mBottom = toPx(printSettings.margins.bottom, printSettings.unit);
  const mLeft = toPx(printSettings.margins.left, printSettings.unit);

  const visiblePages =
    activePage === "all"
      ? pages
      : pages.filter((p) => p.pageNumber === activePage);

  const cols = printSettings.layout.columns || 1;
  const gridColsClass =
    cols === 3 ? "grid-cols-3" : cols === 2 ? "grid-cols-2" : "grid-cols-1";

  const isGrayscale = printSettings.layout.colorMode === "grayscale";
  const contentScale = (printSettings.scale || 100) / 100;

  return (
    <div className="print-document-root flex flex-col items-center gap-6">
      {visiblePages.map((page) => (
        <div
          key={page.pageNumber}
          className="print-page-wrapper"
          style={{
            width: `${dims.widthPx * zoom}px`,
            height: `${dims.heightPx * zoom}px`,
          }}
        >
          <div
            className="print-page relative bg-white shadow-lg origin-top-left overflow-hidden flex flex-col justify-between"
            style={{
              width: `${dims.widthPx}px`,
              height: `${dims.heightPx}px`,
              transform: `scale(${zoom})`,
              backgroundColor: printSettings.pageBackground || "#ffffff",
              paddingTop: `${mTop}px`,
              paddingRight: `${mRight}px`,
              paddingBottom: `${mBottom}px`,
              paddingLeft: `${mLeft}px`,
              filter: isGrayscale ? "grayscale(100%)" : undefined,
            }}
          >
            {/* Optional Page Border */}
            {printSettings.pageBorder.enabled && (
              <div
                className="pointer-events-none absolute inset-3"
                style={{
                  border: `${printSettings.pageBorder.width || 1}px ${
                    printSettings.pageBorder.style || "solid"
                  } ${printSettings.pageBorder.color || "#1f2937"}`,
                }}
              />
            )}

            {/* Top + Body */}
            <div
              className="relative z-10 flex-1 flex flex-col"
              style={{
                transform:
                  contentScale !== 1 ? `scale(${contentScale})` : undefined,
                transformOrigin: "top left",
                width: contentScale !== 1 ? `${100 / contentScale}%` : "100%",
              }}
            >
              {/* Header */}
              {printSettings.header.enabled && (
                <header
                  className="border-b border-gray-300 pb-2"
                  style={{
                    marginBottom: `${printSettings.header.spacing || 8}px`,
                    textAlign: printSettings.header.alignment || "left",
                  }}
                >
                  <div className="flex items-center gap-3 justify-between">
                    <div className="flex-1">
                      {printSettings.header.showFormTitle && (
                        <h1 className="text-lg font-bold text-gray-900 leading-tight">
                          {schema.title || "Untitled Form"}
                        </h1>
                      )}
                      {(printSettings.header.text || schema.description) && (
                        <p className="text-xs text-gray-600 mt-0.5">
                          {printSettings.header.text || schema.description}
                        </p>
                      )}
                    </div>
                    {printSettings.header.showLogo &&
                      schema.settings?.logoUrl && (
                        <img
                          src={schema.settings.logoUrl}
                          alt="Logo"
                          className="h-9 object-contain shrink-0"
                        />
                      )}
                  </div>
                </header>
              )}

              {/* Respondent Banner on Page 1 in Filled Mode */}
              {page.pageNumber === 1 && mode === "filled" && submissionMeta && (
                <div className="mb-3 px-3 py-1.5 rounded bg-gray-100 border border-gray-200 text-[11px] text-gray-700 flex flex-wrap gap-4">
                  {submissionMeta.id && (
                    <span>Submission: {submissionMeta.id.slice(0, 8)}</span>
                  )}
                  {(submissionMeta.respondentName ||
                    submissionMeta.respondentEmail) && (
                    <span>
                      Respondent:{" "}
                      {submissionMeta.respondentName ||
                        submissionMeta.respondentEmail}
                    </span>
                  )}
                  {submissionMeta.submittedAt && (
                    <span>
                      Date:{" "}
                      {new Date(submissionMeta.submittedAt).toLocaleString()}
                    </span>
                  )}
                </div>
              )}

              {/* Sections & Fields */}
              <div
                className="flex-1"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: `${printSettings.layout.sectionSpacing || 16}px`,
                }}
              >
                {page.chunks.map((chunk) => (
                  <div key={`${page.pageNumber}-${chunk.section.id}`}>
                    {chunk.showSectionHeader && chunk.section.title && (
                      <div className="border-b border-gray-200 pb-1 mb-2.5">
                        <h3 className="text-sm font-bold text-blue-800">
                          {chunk.section.title}
                        </h3>
                        {chunk.section.description && (
                          <p className="text-[11px] text-gray-500">
                            {chunk.section.description}
                          </p>
                        )}
                      </div>
                    )}

                    <div
                      className={`grid ${gridColsClass}`}
                      style={{
                        gap: `${printSettings.layout.fieldSpacing || 12}px`,
                      }}
                    >
                      {chunk.fields.map((entry) => {
                        const { field, config, questionNumber } = entry;
                        const spanClass =
                          cols === 1 || config.width === "full"
                            ? "col-span-full"
                            : config.width === "half" && cols === 3
                              ? "col-span-2"
                              : "col-span-1";

                        const isSelected = selectedFieldId === field.id;

                        return (
                          <div
                            key={field.id}
                            onClick={(e) => {
                              if (!onSelectField) return;
                              e.stopPropagation();
                              onSelectField(field.id);
                            }}
                            style={
                              config.width === "custom" && config.customWidthPct
                                ? { width: `${config.customWidthPct}%` }
                                : undefined
                            }
                            className={`${spanClass} ${
                              onSelectField
                                ? "cursor-pointer rounded p-1 -m-1 transition-all hover:bg-blue-50/40"
                                : ""
                            } ${
                              isSelected
                                ? "ring-2 ring-blue-500 bg-blue-50/30"
                                : ""
                            }`}
                          >
                            <PrintableFieldRenderer
                              field={field}
                              config={config}
                              questionNumber={questionNumber}
                              showQuestionNumbers={
                                printSettings.layout.showQuestionNumbers
                              }
                              mode={mode}
                              value={answers[field.id]}
                              error={errors[field.id]}
                              onChange={
                                onChange
                                  ? (val) => onChange(field.id, val)
                                  : undefined
                              }
                              colorMode={printSettings.layout.colorMode}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer + Page Numbering */}
            {(printSettings.footer.enabled ||
              printSettings.pageNumbering.enabled) && (
              <footer
                className="relative z-10 border-t border-gray-200 pt-1.5 flex items-center justify-between text-[10px] text-gray-500"
                style={{
                  marginTop: `${printSettings.footer.spacing || 8}px`,
                }}
              >
                <div
                  className="flex-1"
                  style={{
                    textAlign: printSettings.footer.alignment || "center",
                  }}
                >
                  {printSettings.footer.enabled && (
                    <span>
                      {[
                        printSettings.footer.text,
                        printSettings.footer.showTimestamp
                          ? new Date().toLocaleDateString()
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" • ")}
                    </span>
                  )}
                </div>
                {printSettings.pageNumbering.enabled && (
                  <div className="shrink-0 ml-3 font-medium">
                    {printSettings.pageNumbering.format === "page_x"
                      ? `Page ${page.pageNumber}`
                      : printSettings.pageNumbering.format === "x_slash_y"
                        ? `${page.pageNumber} / ${pages.length}`
                        : `Page ${page.pageNumber} of ${pages.length}`}
                  </div>
                )}
              </footer>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
