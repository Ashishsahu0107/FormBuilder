import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  CheckCircle2,
  Clock,
  Loader2,
  MessageSquare,
  Send,
  ShieldCheck,
  XCircle,
  AlertTriangle,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { useUiConfig } from "@/shared/hooks/useUiConfig";
import {
  workflowService,
  type FormApprovalEntry,
} from "@/features/forms/api/workflow.service";

interface ApprovalWorkflowModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formId: string;
  formTitle: string;
  status: string;
  availableActions?: {
    submitReview?: boolean;
    startReview?: boolean;
    approve?: boolean;
    reject?: boolean;
  };
  onStatusChanged?: () => void;
}

const PROGRESS_STEPS = [
  { key: "DRAFT", label: "Draft" },
  { key: "SUBMITTED", label: "Submitted" },
  { key: "UNDER_REVIEW", label: "Under Review" },
  { key: "APPROVED", label: "Approved" },
];

function getStepState(currentStatus: string, stepKey: string) {
  if (currentStatus === "REJECTED" && stepKey === "APPROVED") {
    return "rejected";
  }
  const order: Record<string, number> = {
    DRAFT: 0,
    REJECTED: 1,
    SUBMITTED: 1,
    UNDER_REVIEW: 2,
    APPROVED: 3,
    PUBLISHED: 3,
    ACTIVE: 3,
    DEACTIVATED: 3,
    ARCHIVED: 3,
  };
  const currentIdx = order[currentStatus] ?? 0;
  const stepIdx = order[stepKey] ?? 0;
  if (stepIdx < currentIdx) return "done";
  if (stepIdx === currentIdx) return "active";
  return "pending";
}

export function ApprovalWorkflowModal({
  open,
  onOpenChange,
  formId,
  formTitle,
  status,
  availableActions,
  onStatusChanged,
}: ApprovalWorkflowModalProps) {
  const queryClient = useQueryClient();
  const { getFormStatusMeta, can } = useUiConfig();
  const statusMeta = getFormStatusMeta(status);
  const isApprover = can("canApproveForm");

  const [commentInput, setCommentInput] = useState("");
  const [confirmMode, setConfirmMode] = useState<"approve" | "reject" | null>(
    null,
  );
  const [actionComment, setActionComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    data: approvalsRes,
    isLoading: historyLoading,
    isError: historyError,
  } = useQuery({
    queryKey: ["form-approvals", formId],
    queryFn: () => workflowService.getApprovals(formId),
    enabled: open && Boolean(formId),
  });

  const history: FormApprovalEntry[] = approvalsRes?.data?.data || [];

  const canSubmit =
    availableActions?.submitReview ??
    (status === "DRAFT" || status === "REJECTED");
  const canStartReview =
    availableActions?.startReview ?? (isApprover && status === "SUBMITTED");
  const canApproveOrReject =
    (availableActions?.approve ?? isApprover) &&
    (status === "SUBMITTED" || status === "UNDER_REVIEW");

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ["form-approvals", formId] });
    queryClient.invalidateQueries({ queryKey: ["forms-management"] });
    queryClient.invalidateQueries({ queryKey: ["form", formId] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] });
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
    onStatusChanged?.();
  };

  const runAction = async (fn: () => Promise<unknown>, successMsg: string) => {
    setIsSubmitting(true);
    try {
      await fn();
      toast.success(successMsg);
      setConfirmMode(null);
      setActionComment("");
      refreshAll();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Action failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddComment = async () => {
    const trimmed = commentInput.trim();
    if (!trimmed) return;
    await runAction(
      () => workflowService.addComment(formId, trimmed),
      "Comment added",
    );
    setCommentInput("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[88vh] flex flex-col bg-white p-0 overflow-hidden">
        <DialogHeader className="px-6 py-4 border-b border-gray-100">
          <div className="flex items-center justify-between gap-3 pr-6">
            <div>
              <DialogTitle className="text-base font-bold text-gray-900">
                Approval &amp; Review Workflow
              </DialogTitle>
              <p className="text-xs text-gray-500 mt-0.5 truncate max-w-md">
                {formTitle}
              </p>
            </div>
            <Badge
              variant="outline"
              className={`text-xs font-medium ${statusMeta.badgeClass}`}
            >
              {statusMeta.label}
            </Badge>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* 4-Step Progress Indicator */}
          <div className="bg-gray-50/80 border border-gray-200 rounded-xl p-4">
            <div className="grid grid-cols-4 gap-2">
              {PROGRESS_STEPS.map((step, idx) => {
                const state = getStepState(status, step.key);
                const label =
                  status === "REJECTED" && step.key === "APPROVED"
                    ? "Rejected"
                    : step.label;
                return (
                  <div key={step.key} className="flex flex-col items-center text-center">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border ${
                        state === "rejected"
                          ? "bg-rose-100 text-rose-700 border-rose-300"
                          : state === "done"
                            ? "bg-emerald-600 text-white border-emerald-600"
                            : state === "active"
                              ? "bg-blue-600 text-white border-blue-600"
                              : "bg-white text-gray-400 border-gray-200"
                      }`}
                    >
                      {state === "rejected" ? (
                        <XCircle className="w-4 h-4" />
                      ) : state === "done" ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        idx + 1
                      )}
                    </div>
                    <span className="text-[11px] font-medium text-gray-700 mt-1.5">
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Rejection Callout */}
          {status === "REJECTED" && history[0]?.action === "REJECTED" && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 flex items-start gap-2.5 text-xs text-rose-800">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Form Rejected — Changes Requested</p>
                {history[0].comment && (
                  <p className="mt-1 text-rose-700">{history[0].comment}</p>
                )}
                <p className="mt-1 text-[11px] text-rose-600">
                  Edit your form fields if needed, then resubmit for approval.
                </p>
              </div>
            </div>
          )}

          {/* Contextual Workflow Actions */}
          {(canSubmit || canStartReview || canApproveOrReject) && (
            <div className="rounded-xl border border-gray-200 p-4 space-y-3 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-gray-800 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                  Available Actions
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {canSubmit && (
                    <Button
                      size="sm"
                      disabled={isSubmitting}
                      onClick={() =>
                        runAction(
                          () =>
                            workflowService.submitForReview(
                              formId,
                              actionComment.trim() || undefined,
                            ),
                          status === "REJECTED"
                            ? "Form resubmitted for approval"
                            : "Form submitted for approval",
                        )
                      }
                      className="h-8 text-xs gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
                    >
                      {isSubmitting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      {status === "REJECTED"
                        ? "Resubmit for Approval"
                        : "Submit for Approval"}
                    </Button>
                  )}

                  {canStartReview && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isSubmitting}
                      onClick={() =>
                        runAction(
                          () => workflowService.startReview(formId),
                          "Form marked as Under Review",
                        )
                      }
                      className="h-8 text-xs gap-1.5 border-amber-300 text-amber-700 hover:bg-amber-50"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      Start Review
                    </Button>
                  )}

                  {canApproveOrReject && confirmMode === null && (
                    <>
                      <Button
                        size="sm"
                        disabled={isSubmitting}
                        onClick={() => setConfirmMode("approve")}
                        className="h-8 text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isSubmitting}
                        onClick={() => setConfirmMode("reject")}
                        className="h-8 text-xs gap-1.5 border-rose-300 text-rose-700 hover:bg-rose-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reject
                      </Button>
                    </>
                  )}
                </div>
              </div>

              {confirmMode && (
                <div className="pt-3 border-t border-gray-100 space-y-2.5">
                  <p className="text-xs font-medium text-gray-800">
                    {confirmMode === "approve"
                      ? "Confirm approval of this form (optional note):"
                      : "Confirm rejection — please provide a reason (required):"}
                  </p>
                  <textarea
                    value={actionComment}
                    onChange={(e) => setActionComment(e.target.value)}
                    rows={2}
                    placeholder={
                      confirmMode === "approve"
                        ? "Optional approval note..."
                        : "Explain why this form is being rejected..."
                    }
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                  <div className="flex justify-end gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={isSubmitting}
                      onClick={() => {
                        setConfirmMode(null);
                        setActionComment("");
                      }}
                      className="h-8 text-xs"
                    >
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      disabled={
                        isSubmitting ||
                        (confirmMode === "reject" && !actionComment.trim())
                      }
                      onClick={() => {
                        if (confirmMode === "approve") {
                          runAction(
                            () =>
                              workflowService.approve(
                                formId,
                                actionComment.trim() || undefined,
                              ),
                            "Form approved",
                          );
                        } else {
                          runAction(
                            () =>
                              workflowService.reject(
                                formId,
                                actionComment.trim(),
                              ),
                            "Form rejected",
                          );
                        }
                      }}
                      className={`h-8 text-xs text-white ${
                        confirmMode === "approve"
                          ? "bg-emerald-600 hover:bg-emerald-700"
                          : "bg-rose-600 hover:bg-rose-700"
                      }`}
                    >
                      {isSubmitting
                        ? "Processing..."
                        : confirmMode === "approve"
                          ? "Confirm Approve"
                          : "Confirm Reject"}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Add Review Comment / Suggestion */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-gray-800 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-gray-500" />
              Comments &amp; Suggestions
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddComment();
                  }
                }}
                placeholder="Add a review comment or suggestion..."
                className="flex-1 h-9 rounded-lg border border-gray-200 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              <Button
                size="sm"
                variant="outline"
                disabled={isSubmitting || !commentInput.trim()}
                onClick={handleAddComment}
                className="h-9 text-xs"
              >
                Post
              </Button>
            </div>
          </div>

          {/* Complete Approval History */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-gray-800">
              Approval History
            </h4>
            {historyLoading ? (
              <div className="space-y-2">
                <div className="h-12 rounded-lg bg-gray-100 animate-pulse" />
                <div className="h-12 rounded-lg bg-gray-100 animate-pulse" />
              </div>
            ) : historyError ? (
              <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg p-3">
                Failed to load approval history.
              </p>
            ) : history.length === 0 ? (
              <p className="text-xs text-gray-400 bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
                No approval activity recorded yet.
              </p>
            ) : (
              <div className="space-y-2">
                {history.map((item) => {
                  const actor =
                    typeof item.by === "object" && item.by
                      ? item.by.name || item.by.email
                      : String(item.by);
                  const actorRole =
                    typeof item.by === "object" && item.by ? item.by.role : "";
                  return (
                    <div
                      key={item.id}
                      className="rounded-lg border border-gray-200 p-3 text-xs space-y-1 bg-white"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-gray-900">
                            {actor}
                          </span>
                          {actorRole && (
                            <Badge variant="outline" className="text-[10px]">
                              {actorRole}
                            </Badge>
                          )}
                          <Badge variant="secondary" className="text-[10px]">
                            {item.action.replace(/_/g, " ")}
                          </Badge>
                        </div>
                        <span className="text-[11px] text-gray-400">
                          {new Date(item.createdAt).toLocaleString()}
                        </span>
                      </div>
                      {item.comment && (
                        <p className="text-gray-700 bg-gray-50 rounded px-2.5 py-1.5 mt-1">
                          {item.comment}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
