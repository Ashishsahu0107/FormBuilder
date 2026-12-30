import { useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Plus, Play, Trash2, Power, Save, History } from "lucide-react";
import { automationService } from "../api/automation.service";
import type {
  WorkflowActionType,
  WorkflowAutomationItem,
  WorkflowEdge,
  WorkflowNode,
} from "../types/automation.types";
import type { FormField } from "@/features/form-builder/types/schema";
import { Button } from "@/shared/components/ui/button";
import {
  ACTION_OPTIONS,
  createDefaultWorkflowDraft,
} from "./workflowBuilderConstants";
import { WorkflowNodeSettingsPanel } from "./WorkflowNodeSettingsPanel";
import { WorkflowExecutionLogs } from "./WorkflowExecutionLogs";
import { WorkflowCanvas } from "./WorkflowCanvas";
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
            className={`h-8 text-xs gap-1 ${
              draft.enabled
                ? "text-amber-700 border-amber-300 hover:bg-amber-50"
                : "bg-emerald-600 hover:bg-emerald-700 text-white"
            }`}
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
              title="Delete workflow"
              onClick={async () => {
                if (
                  !window.confirm(
                    "Delete this workflow permanently? Execution logs will no longer run.",
                  )
                ) {
                  return;
                }
                await automationService.deleteWorkflow(
                  formId,
                  selectedWorkflowId,
                );
                queryClient.invalidateQueries({
                  queryKey: ["workflows", formId],
                });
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

          <WorkflowCanvas
            nodes={draft.nodes}
            edges={draft.edges}
            selectedNodeId={selectedNodeId}
            connectingFrom={connectingFrom}
            dragRef={dragRef}
            onSelectNode={setSelectedNodeId}
            onMoveNode={(nodeId, x, y) =>
              setDraft((prev) => ({
                ...prev,
                nodes: prev.nodes.map((n) =>
                  n.id === nodeId ? { ...n, position: { x, y } } : n,
                ),
              }))
            }
            onStartConnect={(nodeId, branch) =>
              setConnectingFrom({ nodeId, branch })
            }
            onCompleteConnect={(targetNodeId) => {
              if (!connectingFrom || connectingFrom.nodeId === targetNodeId) {
                return;
              }
              const exists = draft.edges.some(
                (e) =>
                  e.source === connectingFrom.nodeId &&
                  e.target === targetNodeId &&
                  (e.branch || "default") === connectingFrom.branch,
              );
              if (exists) {
                toast("These steps are already connected");
                setConnectingFrom(null);
                return;
              }
              const newEdge: WorkflowEdge = {
                id: `edge_${Date.now().toString(36)}`,
                source: connectingFrom.nodeId,
                target: targetNodeId,
                branch: connectingFrom.branch,
              };
              setDraft((prev) => ({
                ...prev,
                edges: [...prev.edges, newEdge],
              }));
              setConnectingFrom(null);
            }}
            onCancelConnect={() => setConnectingFrom(null)}
            onDeleteNode={deleteNode}
            onDeleteEdge={(edgeId) =>
              setDraft((prev) => ({
                ...prev,
                edges: prev.edges.filter((e) => e.id !== edgeId),
              }))
            }
          />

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
