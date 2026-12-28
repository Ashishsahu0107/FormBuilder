import { useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  Zap,
  GitBranch,
  Mail,
  Bell,
  Webhook,
  UserPlus,
  CheckCircle,
  Clock,
  RefreshCw,
  Share2,
  Plus,
  Play,
  Trash2,
  Power,
  Save,
  Link2,
  History,
} from "lucide-react";
import { automationService } from "../api/automation.service";
import type {
  WorkflowActionType,
  WorkflowAutomationItem,
  WorkflowConditionOperator,
  WorkflowEdge,
  WorkflowNode,
  WorkflowTriggerType,
} from "../types/automation.types";
import type { FormField } from "@/features/form-builder/types/schema";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Badge } from "@/shared/components/ui/badge";

import { ACTION_OPTIONS, createDefaultWorkflowDraft } from "./workflowBuilderConstants";
import { WorkflowNodeSettingsPanel } from "./WorkflowNodeSettingsPanel";
import { WorkflowExecutionLogs } from "./WorkflowExecutionLogs";
import { WorkflowLeftPalette } from "./WorkflowLeftPalette";

interface WorkflowBuilderPanelProps {
  formId: string;
  fields: FormField[];
}

export function WorkflowBuilderPanel({
  formId,
  fields,
}: WorkflowBuilderPanelProps) {
  const queryClient = useQueryClient();
  const [subView, setSubView] = useState<"editor" | "logs">("editor");
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string | null>(
    null,
  );
  const [draft, setDraft] = useState(createDefaultWorkflowDraft);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    "node_trigger",
  );
  const [connectingFrom, setConnectingFrom] = useState<{
    nodeId: string;
    branch: "default" | "true" | "false";
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [lastTestResult, setLastTestResult] = useState<any>(null);
  const dragRef = useRef<{
    nodeId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const { data: wfRes } = useQuery({
    queryKey: ["workflows", formId],
    queryFn: () => automationService.getWorkflows(formId),
  });

  const { data: execRes, refetch: refetchExecs } = useQuery({
    queryKey: ["workflow-executions", formId],
    queryFn: () => automationService.getWorkflowExecutions(formId),
  });

  const workflows = wfRes?.data?.data || [];
  const executions = execRes?.data?.data || [];

  const selectWorkflow = (wf: WorkflowAutomationItem) => {
    setSelectedWorkflowId(wf.id);
    setDraft({
      name: wf.name,
      triggerType: wf.triggerType,
      enabled: wf.enabled,
      scheduledAt: wf.scheduledAt
        ? new Date(wf.scheduledAt).toISOString().slice(0, 16)
        : undefined,
      nodes: wf.nodes || [],
      edges: wf.edges || [],
    });
    setSelectedNodeId(wf.nodes?.[0]?.id || null);
    setLastTestResult(null);
  };

  const handleNewWorkflow = () => {
    setSelectedWorkflowId(null);
    const fresh = createDefaultWorkflowDraft();
    setDraft(fresh);
    setSelectedNodeId("node_trigger");
    setLastTestResult(null);
  };

  const addNode = (
    kind: "condition" | "action",
    actionType?: WorkflowActionType,
  ) => {
    const id = `node_${Date.now().toString(36)}`;
    const yOffset = 40 + draft.nodes.length * 120;
    const newNode: WorkflowNode =
      kind === "condition"
        ? {
            id,
            kind: "condition",
            label: "Condition Branch",
            position: { x: 260, y: Math.min(340, yOffset) },
            config: {
              logicOperator: "AND",
              rules: [
                {
                  fieldId: fields[0]?.id || "",
                  operator: "equals",
                  value: "",
                },
              ],
            },
          }
        : {
            id,
            kind: "action",
            label:
              ACTION_OPTIONS.find((a) => a.value === actionType)?.label ||
              "Action",
            position: { x: 260, y: Math.min(360, yOffset) },
            config: {
              actionType: actionType || "create_notification",
            },
          };

    setDraft((prev) => ({
      ...prev,
      nodes: [...prev.nodes, newNode],
    }));
    setSelectedNodeId(id);
  };

  const updateSelectedNode = (patch: Partial<WorkflowNode>) => {
    if (!selectedNodeId) return;
    setDraft((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) =>
        n.id === selectedNodeId ? { ...n, ...patch } : n,
      ),
    }));
  };

  const deleteNode = (nodeId: string) => {
    setDraft((prev) => ({
      ...prev,
      nodes: prev.nodes.filter((n) => n.id !== nodeId),
      edges: prev.edges.filter(
        (e) => e.source !== nodeId && e.target !== nodeId,
      ),
    }));
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
  };

  const handleSave = async (enableOverride?: boolean): Promise<string | null> => {
    if (!draft.name.trim()) {
      toast.error("Workflow name is required");
      return null;
    }
    setSaving(true);
    try {
      const payload = {
        ...draft,
        enabled: enableOverride ?? draft.enabled,
        scheduledAt: draft.scheduledAt
          ? new Date(draft.scheduledAt).toISOString()
          : null,
      };
      if (selectedWorkflowId) {
        const res = await automationService.updateWorkflow(
          formId,
          selectedWorkflowId,
          payload,
        );
        setDraft((prev) => ({ ...prev, enabled: res.data.data.enabled }));
        toast.success("Workflow updated");
        queryClient.invalidateQueries({ queryKey: ["workflows", formId] });
        return res.data.data.id;
      } else {
        const res = await automationService.createWorkflow(formId, payload);
        setSelectedWorkflowId(res.data.data.id);
        toast.success("Workflow saved");
        queryClient.invalidateQueries({ queryKey: ["workflows", formId] });
        return res.data.data.id;
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to save workflow");
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      const wfId = selectedWorkflowId || (await handleSave());
      if (!wfId) return;
      const sampleData: Record<string, unknown> = {};
      for (const f of fields) {
        sampleData[f.id] = f.type === "number" || f.type === "rating" ? 5 : "sample";
      }
      const res = await automationService.testWorkflow(formId, wfId, sampleData);
      setLastTestResult(res.data.data);
      refetchExecs();
      toast.success(
        res.data.data.status === "success"
          ? "Workflow test passed"
          : "Workflow test completed with errors",
      );
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Test run failed");
    } finally {
      setTesting(false);
    }
  };

  const selectedNode =
    draft.nodes.find((n) => n.id === selectedNodeId) || null;

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-200">
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={selectedWorkflowId || ""}
            onChange={(e) => {
              const found = workflows.find((w) => w.id === e.target.value);
              if (found) selectWorkflow(found);
              else handleNewWorkflow();
            }}
            className="h-8 rounded-lg border border-gray-200 px-2.5 text-xs bg-white"
          >
            <option value="">+ New Draft Workflow</option>
            {workflows.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.enabled ? "Active" : "Inactive"})
              </option>
            ))}
          </select>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleNewWorkflow}
            className="h-8 text-xs gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> New
          </Button>

          <Button
            type="button"
            size="sm"
            variant={subView === "logs" ? "default" : "outline"}
            onClick={() => setSubView(subView === "logs" ? "editor" : "logs")}
            className="h-8 text-xs gap-1"
          >
            <History className="w-3.5 h-3.5" /> Execution Logs ({executions.length})
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={testing}
            onClick={handleTest}
            className="h-8 text-xs gap-1"
          >
            <Play className="w-3.5 h-3.5 text-emerald-600" />
            {testing ? "Testing..." : "Test Workflow"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={draft.enabled ? "outline" : "default"}
            disabled={saving}
            onClick={() => handleSave(!draft.enabled)}
            className="h-8 text-xs gap-1"
          >
            <Power className="w-3.5 h-3.5" />
            {draft.enabled ? "Deactivate" : "Activate"}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={saving}
            onClick={() => handleSave()}
            className="h-8 text-xs gap-1 bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Save className="w-3.5 h-3.5" /> Save
          </Button>
          {selectedWorkflowId && (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={async () => {
                await automationService.deleteWorkflow(formId, selectedWorkflowId);
                queryClient.invalidateQueries({ queryKey: ["workflows", formId] });
                handleNewWorkflow();
                toast.success("Workflow deleted");
              }}
              className="h-8 w-8 text-red-500 hover:bg-red-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      </div>

      {subView === "logs" ? (
        <WorkflowExecutionLogs executions={executions} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <WorkflowLeftPalette
            name={draft.name}
            onNameChange={(name) => setDraft((p) => ({ ...p, name }))}
            onAddNode={addNode}
          />

          {/* Center Drag-and-Drop Canvas */}
          <div
            className="lg:col-span-5 relative min-h-[420px] rounded-xl border border-gray-200 bg-slate-50 overflow-auto"
            onPointerMove={(e) => {
              if (!dragRef.current) return;
              const dx = e.clientX - dragRef.current.startX;
              const dy = e.clientY - dragRef.current.startY;
              const targetId = dragRef.current.nodeId;
              const nextX = Math.max(8, dragRef.current.origX + dx);
              const nextY = Math.max(8, dragRef.current.origY + dy);
              setDraft((prev) => ({
                ...prev,
                nodes: prev.nodes.map((n) =>
                  n.id === targetId
                    ? { ...n, position: { x: nextX, y: nextY } }
                    : n,
                ),
              }));
            }}
            onPointerUp={() => {
              dragRef.current = null;
            }}
          >
            {/* SVG Edges */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              {draft.edges.map((edge) => {
                const src = draft.nodes.find((n) => n.id === edge.source);
                const tgt = draft.nodes.find((n) => n.id === edge.target);
                if (!src || !tgt) return null;
                const x1 = src.position.x + 90;
                const y1 = src.position.y + 58;
                const x2 = tgt.position.x + 90;
                const y2 = tgt.position.y;
                const stroke =
                  edge.branch === "true"
                    ? "#16a34a"
                    : edge.branch === "false"
                      ? "#dc2626"
                      : "#64748b";
                return (
                  <g key={edge.id}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={stroke}
                      strokeWidth={2}
                    />
                  </g>
                );
              })}
            </svg>

            {draft.nodes.map((node) => {
              const isSelected = selectedNodeId === node.id;
              return (
                <div
                  key={node.id}
                  onPointerDown={(e) => {
                    dragRef.current = {
                      nodeId: node.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origX: node.position.x,
                      origY: node.position.y,
                    };
                  }}
                  onClick={() => {
                    if (connectingFrom && connectingFrom.nodeId !== node.id) {
                      const newEdge: WorkflowEdge = {
                        id: `edge_${Date.now().toString(36)}`,
                        source: connectingFrom.nodeId,
                        target: node.id,
                        branch: connectingFrom.branch,
                      };
                      setDraft((prev) => ({
                        ...prev,
                        edges: [...prev.edges, newEdge],
                      }));
                      setConnectingFrom(null);
                      return;
                    }
                    setSelectedNodeId(node.id);
                  }}
                  style={{
                    left: `${node.position.x}px`,
                    top: `${node.position.y}px`,
                  }}
                  className={`absolute w-44 rounded-xl border bg-white p-2.5 shadow-xs cursor-move select-none ${
                    isSelected
                      ? "border-blue-500 ring-2 ring-blue-100"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-bold uppercase text-blue-600 flex items-center gap-1">
                      <Zap className="w-3 h-3" /> {node.kind}
                    </span>
                    <div className="flex items-center gap-1">
                      {node.kind === "condition" ? (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConnectingFrom({
                                nodeId: node.id,
                                branch: "true",
                              });
                            }}
                            title="Connect TRUE branch"
                            className="text-[9px] px-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-200"
                          >
                            +T
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConnectingFrom({
                                nodeId: node.id,
                                branch: "false",
                              });
                            }}
                            title="Connect FALSE branch"
                            className="text-[9px] px-1 rounded bg-red-50 text-red-700 border border-red-200"
                          >
                            +F
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConnectingFrom({
                              nodeId: node.id,
                              branch: "default",
                            });
                          }}
                          title="Connect to next node"
                          className="p-0.5 text-gray-400 hover:text-blue-600"
                        >
                          <Link2 className="w-3 h-3" />
                        </button>
                      )}
                      {node.kind !== "trigger" && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteNode(node.id);
                          }}
                          className="p-0.5 text-gray-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs font-semibold text-gray-900 truncate mt-1">
                    {node.label}
                  </p>
                </div>
              );
            })}

            {connectingFrom && (
              <div className="sticky bottom-2 left-2 right-2 mx-2 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] flex items-center justify-between">
                <span>Click target node to connect ({connectingFrom.branch})</span>
                <button
                  type="button"
                  onClick={() => setConnectingFrom(null)}
                  className="underline"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          <WorkflowNodeSettingsPanel
            selectedNode={selectedNode}
            draft={draft}
            fields={fields}
            lastTestResult={lastTestResult}
            onUpdateDraft={setDraft}
            onUpdateSelectedNode={updateSelectedNode}
          />
        </div>
      )}
    </div>
  );
}
