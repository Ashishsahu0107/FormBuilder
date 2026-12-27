import { useState } from "react";
import { nanoid } from "nanoid";
import { Plus, Trash2, GitBranch } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import type {
  FormSchema,
  LogicRule,
  Condition,
  LogicAction,
} from "@/features/form-builder/types/schema";

interface LogicBuilderModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schema: FormSchema;
  onUpdateLogic: (logic: LogicRule[]) => void;
}

const OPERATORS: { value: Condition["operator"]; label: string }[] = [
  { value: "equals", label: "Equals" },
  { value: "not_equals", label: "Not Equals" },
  { value: "contains", label: "Contains" },
  { value: "not_contains", label: "Does Not Contain" },
  { value: "starts_with", label: "Starts With" },
  { value: "ends_with", label: "Ends With" },
  { value: "greater_than", label: "Greater Than" },
  { value: "less_than", label: "Less Than" },
  { value: "is_empty", label: "Is Empty" },
  { value: "is_not_empty", label: "Is Not Empty" },
];

const ACTIONS: { value: LogicAction["type"]; label: string }[] = [
  { value: "SHOW", label: "Show Field" },
  { value: "HIDE", label: "Hide Field" },
  { value: "REQUIRE", label: "Make Required" },
  { value: "OPTIONAL", label: "Make Optional" },
  { value: "JUMP_TO_PAGE", label: "Jump to Page" },
  { value: "END_FORM", label: "End Form (Custom Message)" },
];

export function LogicBuilderModal({
  open,
  onOpenChange,
  schema,
  onUpdateLogic,
}: LogicBuilderModalProps) {
  const allFields = schema.sections.flatMap((s) => s.fields);
  const [rules, setRules] = useState<LogicRule[]>(schema.logic || []);

  const addRule = () => {
    const firstFieldId = allFields[0]?.id || "";
    const secondFieldId = allFields[1]?.id || firstFieldId;
    const newRule: LogicRule = {
      id: `rule_${nanoid(6)}`,
      conditionOperator: "ALL",
      conditions: [{ fieldId: firstFieldId, operator: "equals", value: "" }],
      actions: [{ type: "SHOW", fieldId: secondFieldId }],
    };
    const next = [...rules, newRule];
    setRules(next);
    onUpdateLogic(next);
  };

  const updateRule = (idx: number, updated: LogicRule) => {
    const next = rules.map((r, i) => (i === idx ? updated : r));
    setRules(next);
    onUpdateLogic(next);
  };

  const deleteRule = (idx: number) => {
    const next = rules.filter((_, i) => i !== idx);
    setRules(next);
    onUpdateLogic(next);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col p-0 overflow-hidden bg-white">
        <DialogHeader className="px-6 py-4 border-b border-gray-200 flex flex-row items-center justify-between">
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <GitBranch className="w-4 h-4 text-blue-600" />
            Conditional Logic Rules
          </DialogTitle>
          <Button
            type="button"
            size="sm"
            onClick={addRule}
            disabled={allFields.length === 0}
            className="gap-1 mr-6"
          >
            <Plus className="w-3.5 h-3.5" /> Add Rule
          </Button>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {rules.length === 0 ? (
            <div className="text-center py-12 text-xs text-gray-400 border-2 border-dashed border-gray-200 rounded-xl">
              {allFields.length === 0
                ? "Add fields to your form first before creating conditional logic."
                : 'No logic rules yet. Click "Add Rule" to show, hide, or require fields dynamically.'}
            </div>
          ) : (
            rules.map((rule, rIdx) => (
              <div
                key={rule.id}
                className="border border-gray-200 rounded-xl p-4 bg-gray-50/50 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-gray-700">
                    <span>WHEN</span>
                    <select
                      value={rule.conditionOperator}
                      onChange={(e) =>
                        updateRule(rIdx, {
                          ...rule,
                          conditionOperator: e.target.value as "ALL" | "ANY",
                        })
                      }
                      className="h-7 rounded border border-gray-200 px-2 bg-white text-xs"
                    >
                      <option value="ALL">ALL conditions match (AND)</option>
                      <option value="ANY">ANY condition matches (OR)</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteRule(rIdx)}
                    className="text-gray-400 hover:text-red-600 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Conditions */}
                <div className="space-y-2">
                  {rule.conditions.map((cond, cIdx) => (
                    <div
                      key={cIdx}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <select
                        value={cond.fieldId}
                        onChange={(e) => {
                          const nextConds = [...rule.conditions];
                          nextConds[cIdx] = {
                            ...cond,
                            fieldId: e.target.value,
                          };
                          updateRule(rIdx, { ...rule, conditions: nextConds });
                        }}
                        className="h-8 rounded border border-gray-200 px-2 text-xs bg-white flex-1 min-w-[140px]"
                      >
                        {allFields.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.label}
                          </option>
                        ))}
                      </select>

                      <select
                        value={cond.operator}
                        onChange={(e) => {
                          const nextConds = [...rule.conditions];
                          nextConds[cIdx] = {
                            ...cond,
                            operator: e.target.value as Condition["operator"],
                          };
                          updateRule(rIdx, { ...rule, conditions: nextConds });
                        }}
                        className="h-8 rounded border border-gray-200 px-2 text-xs bg-white"
                      >
                        {OPERATORS.map((op) => (
                          <option key={op.value} value={op.value}>
                            {op.label}
                          </option>
                        ))}
                      </select>

                      {!["is_empty", "is_not_empty"].includes(
                        cond.operator,
                      ) && (
                        <Input
                          value={String(cond.value ?? "")}
                          onChange={(e) => {
                            const nextConds = [...rule.conditions];
                            nextConds[cIdx] = {
                              ...cond,
                              value: e.target.value,
                            };
                            updateRule(rIdx, {
                              ...rule,
                              conditions: nextConds,
                            });
                          }}
                          placeholder="Value"
                          className="h-8 text-xs w-36 bg-white"
                        />
                      )}

                      {rule.conditions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextConds = rule.conditions.filter(
                              (_, i) => i !== cIdx,
                            );
                            updateRule(rIdx, {
                              ...rule,
                              conditions: nextConds,
                            });
                          }}
                          className="text-red-500 text-xs px-1"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateRule(rIdx, {
                        ...rule,
                        conditions: [
                          ...rule.conditions,
                          {
                            fieldId: allFields[0]?.id || "",
                            operator: "equals",
                            value: "",
                          },
                        ],
                      })
                    }
                    className="text-xs text-blue-600 hover:underline"
                  >
                    + Add Condition
                  </button>
                </div>

                {/* Actions */}
                <div className="pt-2 border-t border-gray-200 space-y-2">
                  <span className="text-xs font-semibold text-gray-700 block">
                    THEN
                  </span>
                  {rule.actions.map((act, aIdx) => (
                    <div
                      key={aIdx}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <select
                        value={act.type}
                        onChange={(e) => {
                          const nextActs = [...rule.actions];
                          nextActs[aIdx] = {
                            ...act,
                            type: e.target.value as LogicAction["type"],
                          };
                          updateRule(rIdx, { ...rule, actions: nextActs });
                        }}
                        className="h-8 rounded border border-gray-200 px-2 text-xs bg-white"
                      >
                        {ACTIONS.map((a) => (
                          <option key={a.value} value={a.value}>
                            {a.label}
                          </option>
                        ))}
                      </select>

                      {act.type === "JUMP_TO_PAGE" ? (
                        <select
                          value={String(act.value || "")}
                          onChange={(e) => {
                            const nextActs = [...rule.actions];
                            nextActs[aIdx] = { ...act, value: e.target.value };
                            updateRule(rIdx, { ...rule, actions: nextActs });
                          }}
                          className="h-8 rounded border border-gray-200 px-2 text-xs bg-white flex-1"
                        >
                          <option value="">Select target page</option>
                          {schema.sections.map((s, idx) => (
                            <option key={s.id} value={s.id}>
                              Page {idx + 1}: {s.title || "Untitled"}
                            </option>
                          ))}
                        </select>
                      ) : act.type === "END_FORM" ? (
                        <Input
                          value={act.message || ""}
                          onChange={(e) => {
                            const nextActs = [...rule.actions];
                            nextActs[aIdx] = {
                              ...act,
                              message: e.target.value,
                            };
                            updateRule(rIdx, { ...rule, actions: nextActs });
                          }}
                          placeholder="Custom termination message..."
                          className="h-8 text-xs flex-1 bg-white"
                        />
                      ) : (
                        <select
                          value={act.fieldId}
                          onChange={(e) => {
                            const nextActs = [...rule.actions];
                            nextActs[aIdx] = {
                              ...act,
                              fieldId: e.target.value,
                            };
                            updateRule(rIdx, { ...rule, actions: nextActs });
                          }}
                          className="h-8 rounded border border-gray-200 px-2 text-xs bg-white flex-1"
                        >
                          {allFields.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
