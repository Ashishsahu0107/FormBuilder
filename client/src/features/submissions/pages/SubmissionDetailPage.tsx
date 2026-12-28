import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Star,
  Archive,
  Trash2,
  Send,
  FileText,
  Printer,
  Download,
} from "lucide-react";
import { submissionsService } from "@/features/submissions/api/submissions.service";
import { formsService } from "@/features/forms/api/forms.service";
import { printService } from "@/features/form-builder/api/print.service";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { SubmissionDetailSkeleton } from "@/features/submissions/components/SubmissionsSkeleton";
import { Input } from "@/shared/components/ui/input";

export function SubmissionDetailPage() {
  const { id, subId } = useParams<{ id: string; subId: string }>();
  const navigate = useNavigate();
  const [noteText, setNoteText] = useState("");
  const [addingNote, setAddingNote] = useState(false);

  const { data: formRes } = useQuery({
    queryKey: ["form-detail", id],
    queryFn: () => formsService.getById(id!),
    enabled: !!id,
  });

  const {
    data: subRes,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ["submission-detail", id, subId],
    queryFn: () => submissionsService.getById(id!, subId!),
    enabled: !!id && !!subId,
  });

  const form = formRes?.data?.data;
  const submission = subRes?.data?.data?.submission;
  const prevId = subRes?.data?.data?.prevId;
  const nextId = subRes?.data?.data?.nextId;

  // Auto mark as read when opened
  useEffect(() => {
    if (id && subId && submission && !submission.isRead) {
      submissionsService.update(id, subId, { isRead: true }).then(() => {
        refetch();
      });
    }
  }, [id, subId, submission, refetch]);

  const handleStatusChange = async (status: string) => {
    if (!id || !subId) return;
    await submissionsService.update(id, subId, { status });
    toast.success(`Status updated to ${status}`);
    refetch();
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !subId || !noteText.trim()) return;
    setAddingNote(true);
    try {
      await submissionsService.addNote(id, subId, noteText.trim());
      setNoteText("");
      toast.success("Note added");
      refetch();
    } finally {
      setAddingNote(false);
    }
  };

  const handleDelete = async () => {
    if (!id || !subId) return;
    await submissionsService.delete(id, subId);
    toast.success("Response deleted");
    navigate(`/forms/${id}/submissions`);
  };

  if (isLoading) {
    return <SubmissionDetailSkeleton />;
  }

  if (!submission) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-red-500">
        Response not found
      </div>
    );
  }

  // Build field label map from form schema
  const fieldMap = new Map<
    string,
    { label: string; type: string; tableConfig?: any }
  >();
  for (const sec of form?.currentVersion?.schema?.sections || []) {
    for (const f of sec.fields || []) {
      fieldMap.set(f.id, {
        label: f.label || f.name,
        type: f.type,
        tableConfig: f.tableConfig,
      });
    }
  }

  const entries = Object.entries(submission.data || {});

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(`/forms/${id}/submissions`)}
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold font-mono text-gray-900">
                {submission.referenceNumber}
              </h1>
              <Badge variant="outline" className="text-xs capitalize">
                {submission.status}
              </Badge>
            </div>
            <p className="text-xs text-gray-500">{form?.title || "Form"}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              navigate(
                `/forms/${id}/print-designer?mode=filled&submissionId=${subId}`,
              )
            }
            className="gap-1.5 text-xs"
            title="Print Filled Form"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Print View</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              try {
                await printService.exportPdf(
                  id!,
                  { mode: "filled", submissionId: subId! },
                  `${form?.slug || "submission"}-${submission.referenceNumber || subId}.pdf`,
                );
                toast.success("Filled PDF downloaded");
              } catch {
                toast.error("Failed to download PDF");
              }
            }}
            className="gap-1.5 text-xs"
            title="Download Filled PDF"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Filled PDF</span>
          </Button>
          <Button
            variant="outline"
            size="icon"
            disabled={!prevId}
            onClick={() =>
              prevId && navigate(`/forms/${id}/submissions/${prevId}`)
            }
            title="Previous Response"
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            disabled={!nextId}
            onClick={() =>
              nextId && navigate(`/forms/${id}/submissions/${nextId}`)
            }
            title="Next Response"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>

          <Button
            variant="outline"
            size="icon"
            onClick={async () => {
              await submissionsService.update(id!, subId!, {
                isStarred: !submission.isStarred,
              });
              refetch();
            }}
          >
            <Star
              className={`w-4 h-4 ${
                submission.isStarred
                  ? "fill-amber-400 text-amber-400"
                  : "text-gray-400"
              }`}
            />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={async () => {
              await submissionsService.update(id!, subId!, {
                isArchived: !submission.isArchived,
              });
              toast.success(submission.isArchived ? "Restored" : "Archived");
              refetch();
            }}
          >
            <Archive className="w-4 h-4 text-amber-600" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={handleDelete}
            className="text-red-500 border-red-200 hover:bg-red-50"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto py-8 px-4 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Submitted Answers */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 shadow-xs p-6 space-y-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-gray-500 border-b border-gray-100 pb-3">
            Submitted Answers
          </h2>

          {entries.length > 0 ? (
            <div className="divide-y divide-gray-100">
              {entries.map(([key, val]) => {
                const meta = fieldMap.get(key);
                const label = meta?.label || key;
                const isDataImage =
                  typeof val === "string" && val.startsWith("data:image/");
                const isFileObj =
                  typeof val === "object" &&
                  val !== null &&
                  !Array.isArray(val) &&
                  "name" in (val as any);

                return (
                  <div key={key} className="py-3.5 space-y-1">
                    <div className="text-xs font-semibold text-gray-500">
                      {label}
                    </div>
                    {isDataImage ? (
                      <img
                        src={val as string}
                        alt={label}
                        className="max-h-36 border rounded bg-white p-1"
                      />
                    ) : isFileObj ? (
                      <div className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border bg-gray-50 text-xs">
                        <FileText className="w-4 h-4 text-blue-600" />
                        <span>{(val as any).name}</span>
                        {(val as any).dataUrl && (
                          <a
                            href={(val as any).dataUrl}
                            download={(val as any).name}
                            className="text-blue-600 hover:underline ml-2"
                          >
                            Download
                          </a>
                        )}
                      </div>
                    ) : Array.isArray(val) &&
                      val.length > 0 &&
                      typeof val[0] === "object" &&
                      val[0] !== null ? (
                      <div className="overflow-x-auto rounded-lg border border-gray-200 mt-1">
                        <table className="w-full border-collapse text-xs">
                          <thead>
                            <tr className="bg-gray-50">
                              {(
                                meta?.tableConfig?.columns ||
                                Object.keys(val[0]).map((k) => ({
                                  id: k,
                                  name: k,
                                  label: k,
                                }))
                              ).map((col: any) => (
                                <th
                                  key={col.id || col.name}
                                  className="border-b border-r last:border-r-0 border-gray-200 px-2.5 py-1.5 text-left font-semibold text-gray-700"
                                >
                                  {col.label || col.name}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {val.map((rowObj: any, rIdx: number) => (
                              <tr key={rIdx} className="border-b last:border-b-0 border-gray-100">
                                {(
                                  meta?.tableConfig?.columns ||
                                  Object.keys(val[0]).map((k) => ({
                                    id: k,
                                    name: k,
                                    label: k,
                                  }))
                                ).map((col: any) => {
                                  const colKey = col.name || col.id;
                                  const cVal = rowObj?.[colKey];
                                  return (
                                    <td
                                      key={colKey}
                                      className="border-r last:border-r-0 border-gray-100 px-2.5 py-1.5 text-gray-800"
                                    >
                                      {typeof cVal === "boolean"
                                        ? cVal
                                          ? "Yes"
                                          : "No"
                                        : cVal !== undefined && cVal !== null
                                          ? String(cVal)
                                          : "—"}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : Array.isArray(val) ? (
                      <div className="text-sm text-gray-900">
                        {val.join(", ")}
                      </div>
                    ) : typeof val === "object" && val !== null ? (
                      <div className="text-sm text-gray-900">
                        {Object.values(val as Record<string, string>)
                          .filter(Boolean)
                          .join(", ")}
                      </div>
                    ) : (
                      <div className="text-sm text-gray-900">
                        {String(val ?? "—")}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-gray-400">No answers recorded.</p>
          )}
        </div>

        {/* Right: Metadata, Status & Internal Notes */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-gray-200 shadow-xs p-5 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
              Response Metadata
            </h3>
            <div className="space-y-2 text-xs">
              <div>
                <span className="text-gray-400 block">Submitted At</span>
                <span className="text-gray-800 font-medium">
                  {new Date(submission.createdAt).toLocaleString()}
                </span>
              </div>
              {submission.respondent?.email && (
                <div>
                  <span className="text-gray-400 block">Respondent</span>
                  <span className="text-gray-800 font-medium">
                    {submission.respondent.email}
                  </span>
                </div>
              )}
              <div>
                <span className="text-gray-400 block">IP Address</span>
                <span className="text-gray-800 font-mono">
                  {submission.metadata?.ipAddress || "—"}
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-gray-100 space-y-1.5">
              <label className="text-xs font-semibold text-gray-700 block">
                Review Status
              </label>
              <select
                value={submission.status}
                onChange={(e) => handleStatusChange(e.target.value)}
                className="w-full h-9 rounded-md border border-gray-200 px-2.5 text-xs bg-white"
              >
                <option value="pending">Pending</option>
                <option value="reviewed">Reviewed</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 shadow-xs p-5 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
              Internal Notes
            </h3>

            <div className="space-y-2.5 max-h-60 overflow-y-auto">
              {(submission.notes || []).length > 0 ? (
                submission.notes.map((n: any) => (
                  <div
                    key={n.id}
                    className="p-2.5 rounded-lg bg-gray-50 border border-gray-100 text-xs"
                  >
                    <p className="text-gray-800">{n.text}</p>
                    <p className="text-[10px] text-gray-400 mt-1">
                      {n.authorName} • {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-gray-400">No internal notes yet.</p>
              )}
            </div>

            <form onSubmit={handleAddNote} className="flex gap-2">
              <Input
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Add a note..."
                className="h-8 text-xs"
              />
              <Button
                type="submit"
                size="icon"
                disabled={addingNote}
                className="h-8 w-8 shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </Button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
