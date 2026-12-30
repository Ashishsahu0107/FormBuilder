import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import type { FormField } from "@/features/form-builder/types/schema";
import type {
  WorkflowConditionOperator,
  WorkflowExecutionItem,
  WorkflowNode,
  WorkflowTriggerType,
} from "../types/automation.types";
import { ACTION_OPTIONS, CONDITION_OPERATORS, TRIGGER_OPTIONS } from "./workflowBuilderConstants";

interface WorkflowNodeSettingsPanelProps {
  selectedNode: WorkflowNode | null;
  draft: { triggerType: WorkflowTriggerType; scheduledAt?: string; nodes: WorkflowNode[] };
  fields: FormField[];
  lastTestResult: WorkflowExecutionItem | null;
  onUpdateDraft: (updater: (prev: any) => any) => void;
  onUpdateSelectedNode: (patch: Partial<WorkflowNode>) => void;
}

export function WorkflowNodeSettingsPanel({
  selectedNode,
  draft,
  fields,
  lastTestResult,
  onUpdateDraft,
  onUpdateSelectedNode,
}: WorkflowNodeSettingsPanelProps) {
  const setDraft = onUpdateDraft;
  const updateSelectedNode = onUpdateSelectedNode;
  return (
    <div className="lg:col-span-3 border border-gray-200 rounded-xl p-3.5 bg-white space-y-3 h-fit">
            {!selectedNode ? (
              <p className="text-xs text-gray-400 text-center py-8">
                Select a node on the canvas to configure it.
              </p>
            ) : selectedNode.kind === "trigger" ? (
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase text-gray-700">
                  Trigger Configuration
                </h4>
                <div>
                  <Label className="text-xs">Trigger Event</Label>
                  <select
                    value={draft.triggerType}
                    onChange={(e) => {
                      const val = e.target.value as WorkflowTriggerType;
                      const lbl =
                        TRIGGER_OPTIONS.find((t) => t.value === val)?.label ||
                        val;
                      setDraft((p) => ({ ...p, triggerType: val }));
                      updateSelectedNode({
                        label: lbl,
                        config: { ...selectedNode.config, triggerType: val },
                      });
                    }}
                    className="mt-1 w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
                  >
                    {TRIGGER_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                {draft.triggerType === "scheduled_datetime" && (
                  <div>
                    <Label className="text-xs">Run At (Date & Time)</Label>
                    <Input
                      type="datetime-local"
                      value={draft.scheduledAt || ""}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, scheduledAt: e.target.value }))
                      }
                      className="mt-1 h-8 text-xs"
                    />
                  </div>
                )}
              </div>
            ) : selectedNode.kind === "condition" ? (
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase text-gray-700">
                  Condition Rules
                </h4>
                <div>
                  <Label className="text-xs">Combinator</Label>
                  <select
                    value={selectedNode.config?.logicOperator || "AND"}
                    onChange={(e) =>
                      updateSelectedNode({
                        config: {
                          ...selectedNode.config,
                          logicOperator: e.target.value,
                        },
                      })
                    }
                    className="mt-1 w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
                  >
                    <option value="AND">ALL conditions match (AND)</option>
                    <option value="OR">ANY condition matches (OR)</option>
                  </select>
                </div>
                {(selectedNode.config?.rules || []).map(
                  (rule: any, idx: number) => (
                    <div
                      key={idx}
                      className="p-2 rounded-lg bg-gray-50 border border-gray-200 space-y-1.5"
                    >
                      <select
                        value={rule.fieldId || ""}
                        onChange={(e) => {
                          const rules = [...(selectedNode.config?.rules || [])];
                          rules[idx] = { ...rule, fieldId: e.target.value };
                          updateSelectedNode({
                            config: { ...selectedNode.config, rules },
                          });
                        }}
                        className="w-full h-7 rounded border border-gray-200 px-2 text-xs bg-white"
                      >
                        <option value="">Select field...</option>
                        {fields.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                      <select
                        value={rule.operator || "equals"}
                        onChange={(e) => {
                          const rules = [...(selectedNode.config?.rules || [])];
                          rules[idx] = { ...rule, operator: e.target.value };
                          updateSelectedNode({
                            config: { ...selectedNode.config, rules },
                          });
                        }}
                        className="w-full h-7 rounded border border-gray-200 px-2 text-xs bg-white"
                      >
                        {CONDITION_OPERATORS.map((op) => (
                          <option key={op.value} value={op.value}>
                            {op.label}
                          </option>
                        ))}
                      </select>
                      <Input
                        value={rule.value || ""}
                        onChange={(e) => {
                          const rules = [...(selectedNode.config?.rules || [])];
                          rules[idx] = { ...rule, value: e.target.value };
                          updateSelectedNode({
                            config: { ...selectedNode.config, rules },
                          });
                        }}
                        placeholder="Comparison value..."
                        className="h-7 text-xs bg-white"
                      />
                    </div>
                  ),
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const rules = [
                      ...(selectedNode.config?.rules || []),
                      {
                        fieldId: fields[0]?.id || "",
                        operator: "equals",
                        value: "",
                      },
                    ];
                    updateSelectedNode({
                      config: { ...selectedNode.config, rules },
                    });
                  }}
                  className="w-full h-7 text-xs"
                >
                  + Add Rule
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase text-gray-700">
                  Action Settings
                </h4>
                <div>
                  <Label className="text-xs">Action Label</Label>
                  <Input
                    value={selectedNode.label}
                    onChange={(e) =>
                      updateSelectedNode({ label: e.target.value })
                    }
                    className="mt-1 h-8 text-xs"
                  />
                </div>
                {(selectedNode.config?.actionType === "send_webhook" ||
                  selectedNode.config?.actionType ===
                    "external_integration") && (
                  <div>
                    <Label className="text-xs">Destination URL</Label>
                    <Input
                      value={selectedNode.config?.url || ""}
                      onChange={(e) =>
                        updateSelectedNode({
                          config: {
                            ...selectedNode.config,
                            url: e.target.value,
                          },
                        })
                      }
                      placeholder="https://example.com/webhook"
                      className="mt-1 h-8 text-xs"
                    />
                  </div>
                )}
                {(selectedNode.config?.actionType === "send_email") && (
                  <>
                    <div>
                      <Label className="text-xs">Recipient Email</Label>
                      <Input
                        value={selectedNode.config?.to || ""}
                        onChange={(e) =>
                          updateSelectedNode({
                            config: {
                              ...selectedNode.config,
                              to: e.target.value,
                            },
                          })
                        }
                        placeholder="team@company.com"
                        className="mt-1 h-8 text-xs"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Subject</Label>
                      <Input
                        value={selectedNode.config?.subject || ""}
                        onChange={(e) =>
                          updateSelectedNode({
                            config: {
                              ...selectedNode.config,
                              subject: e.target.value,
                            },
                          })
                        }
                        placeholder="New submission: {{formTitle}}"
                        className="mt-1 h-8 text-xs"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Email Body</Label>
                      <textarea
                        rows={3}
                        value={selectedNode.config?.body || ""}
                        onChange={(e) =>
                          updateSelectedNode({
                            config: {
                              ...selectedNode.config,
                              body: e.target.value,
                            },
                          })
                        }
                        placeholder="Submission {{referenceNumber}} received for {{formTitle}}."
                        className="mt-1 w-full rounded-md border border-gray-200 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                      <p className="text-[10px] text-gray-400 mt-1">
                        Variables: {"{{formTitle}}"}, {"{{referenceNumber}}"}
                      </p>
                    </div>
                  </>
                )}
                {(selectedNode.config?.actionType === "create_notification" ||
                  selectedNode.config?.actionType === "send_reminder") && (
                  <>
                    <div>
                      <Label className="text-xs">
                        {selectedNode.config?.actionType === "send_reminder"
                          ? "Reminder Title"
                          : "Notification Title"}
                      </Label>
                      <Input
                        value={selectedNode.config?.title || ""}
                        onChange={(e) =>
                          updateSelectedNode({
                            config: {
                              ...selectedNode.config,
                              title: e.target.value,
                            },
                          })
                        }
                        placeholder="New submission on {{formTitle}}"
                        className="mt-1 h-8 text-xs"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Message</Label>
                      <textarea
                        rows={2}
                        value={selectedNode.config?.message || ""}
                        onChange={(e) =>
                          updateSelectedNode({
                            config: {
                              ...selectedNode.config,
                              message: e.target.value,
                            },
                          })
                        }
                        placeholder="Submission {{referenceNumber}} received."
                        className="mt-1 w-full rounded-md border border-gray-200 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>
                  </>
                )}
                {selectedNode.config?.actionType === "start_approval" && (
                  <div className="rounded-lg border border-blue-100 bg-blue-50/70 p-2.5 text-[11px] text-blue-800 space-y-1">
                    <p className="font-semibold">Starts Approval Review</p>
                    <p>
                      Moves the target item into the approval queue and notifies
                      authorized reviewers.
                    </p>
                  </div>
                )}
                {selectedNode.config?.actionType ===
                  "update_submission_status" && (
                  <div>
                    <Label className="text-xs">Target Status</Label>
                    <select
                      value={selectedNode.config?.status || "reviewed"}
                      onChange={(e) =>
                        updateSelectedNode({
                          config: {
                            ...selectedNode.config,
                            status: e.target.value,
                          },
                        })
                      }
                      className="mt-1 w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
                    >
                      <option value="pending">Pending</option>
                      <option value="reviewed">Reviewed</option>
                      <option value="approved">Approved</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </div>
                )}
                {selectedNode.config?.actionType === "assign_submission" && (
                  <div>
                    <Label className="text-xs">Team Member User ID or Email</Label>
                    <Input
                      value={selectedNode.config?.assigneeId || ""}
                      onChange={(e) =>
                        updateSelectedNode({
                          config: {
                            ...selectedNode.config,
                            assigneeId: e.target.value,
                          },
                        })
                      }
                      placeholder="Enter user ID or email address"
                      className="mt-1 h-8 text-xs"
                    />
                    <p className="text-[10px] text-gray-400 mt-1">
                      Assigns incoming submissions to this team member for
                      follow-up.
                    </p>
                  </div>
                )}
              </div>
            )}

            {lastTestResult && (
              <div className="p-2.5 rounded-lg border border-blue-200 bg-blue-50/70 text-[11px] space-y-1">
                <p className="font-semibold text-blue-900">
                  Last Test Result: {lastTestResult.status.toUpperCase()}
                </p>
                {(lastTestResult.stepLogs || []).map((s: any, idx: number) => (
                  <p key={idx} className="text-blue-800">
                    • {s.label}: {s.message}
                  </p>
                ))}
              </div>
            )}
    </div>
  );
}
