import { useState, useMemo } from "react";
import { useDraggable } from "@dnd-kit/core";
import {
  Search,
  Plus,
  Boxes,
  Pencil,
  Copy,
  Trash2,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { Input } from "@/shared/components/ui/input";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { useFieldGroups } from "@/features/field-groups/hooks/useFieldGroups";
import type { FieldGroup } from "@/features/field-groups/types/fieldGroups.types";
import {
  FIELD_CATEGORIES,
  FIELD_REGISTRY,
  type FieldDefinition,
} from "@/features/form-builder/utils/field-registry";
import type { FieldType, FormField } from "@/features/form-builder/types/schema";

interface DraggableFieldItemProps {
  definition: FieldDefinition;
  onAdd: (type: FieldType) => void;
}

function DraggableFieldItem({ definition, onAdd }: DraggableFieldItemProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette-${definition.type}`,
    data: {
      source: "library",
      fieldType: definition.type,
    },
  });

  const Icon = definition.icon;

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={() => onAdd(definition.type)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onAdd(definition.type);
        }
      }}
      title={`${definition.description} (Drag or click to add)`}
      className={`group flex items-center gap-2.5 p-2.5 rounded-lg border border-gray-200 bg-white hover:border-blue-400 hover:bg-blue-50/40 cursor-grab active:cursor-grabbing transition-all select-none ${
        isDragging ? "opacity-40 ring-2 ring-blue-400" : ""
      }`}
    >
      <div className="w-7 h-7 rounded-md bg-gray-100 group-hover:bg-blue-100 flex items-center justify-center shrink-0 transition-colors">
        <Icon className="w-3.5 h-3.5 text-gray-600 group-hover:text-blue-600" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-medium text-gray-800 truncate">
          {definition.label}
        </div>
      </div>
      <Plus className="w-3.5 h-3.5 text-gray-300 group-hover:text-blue-500 shrink-0" />
    </div>
  );
}

interface FieldLibraryProps {
  onAddField: (type: FieldType) => void;
  onInsertFieldGroup?: (fields: FormField[], groupName?: string) => void;
}

export function FieldLibrary({
  onAddField,
  onInsertFieldGroup,
}: FieldLibraryProps) {
  const [activeTab, setActiveTab] = useState<"fields" | "groups">("fields");
  const [search, setSearch] = useState("");
  const [editingGroup, setEditingGroup] = useState<FieldGroup | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [insertingId, setInsertingId] = useState<string | null>(null);

  const {
    groups,
    isLoading: groupsLoading,
    updateGroup,
    isUpdating,
    duplicateGroup,
    deleteGroup,
    insertGroup,
  } = useFieldGroups(activeTab === "groups" ? search : undefined);

  const filteredByCategory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FIELD_CATEGORIES.map((category) => ({
      category,
      items: FIELD_REGISTRY.filter(
        (item) =>
          item.category === category &&
          (!q ||
            item.label.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q)),
      ),
    })).filter((group) => group.items.length > 0);
  }, [search]);

  return (
    <aside className="w-64 lg:w-72 bg-white border-r border-gray-200 flex flex-col h-full shrink-0">
      <div className="p-3 border-b border-gray-100 space-y-2.5">
        <div className="flex items-center gap-1 p-1 bg-gray-100 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab("fields")}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              activeTab === "fields"
                ? "bg-white text-gray-900 shadow-xs"
                : "text-gray-500 hover:text-gray-800"
            }`}
          >
            Field Types
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("groups")}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors flex items-center justify-center gap-1.5 ${
              activeTab === "groups"
                ? "bg-white text-blue-600 shadow-xs"
                : "text-gray-500 hover:text-gray-800"
            }`}
          >
            <Boxes className="w-3.5 h-3.5" />
            Field Groups
          </button>
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              activeTab === "fields"
                ? "Search fields..."
                : "Search saved groups..."
            }
            className="pl-8 h-8 text-xs bg-gray-50 border-gray-200"
          />
        </div>
      </div>

      {activeTab === "fields" ? (
        <div className="flex-1 overflow-y-auto p-3 space-y-5">
          {filteredByCategory.map(({ category, items }) => (
            <div key={category}>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-2 px-0.5">
                {category}
              </h3>
              <div className="grid grid-cols-1 gap-1.5">
                {items.map((def) => (
                  <DraggableFieldItem
                    key={def.type}
                    definition={def}
                    onAdd={onAddField}
                  />
                ))}
              </div>
            </div>
          ))}

          {filteredByCategory.length === 0 && (
            <p className="text-xs text-gray-400 text-center py-8">
              No fields match "{search}"
            </p>
          )}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {groupsLoading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-24 rounded-xl border border-gray-200 bg-gray-50 animate-pulse"
                />
              ))}
            </div>
          ) : groups.length === 0 ? (
            <div className="text-center py-10 px-3">
              <Boxes className="w-8 h-8 text-gray-300 mx-auto mb-2" />
              <p className="text-xs font-medium text-gray-700">
                No Field Groups Saved
              </p>
              <p className="text-[11px] text-gray-400 mt-1 leading-relaxed">
                Select multiple fields on the canvas (Ctrl/Cmd + click or
                checkbox) and save them as a reusable group.
              </p>
            </div>
          ) : (
            groups.map((group) => (
              <div
                key={group.id}
                className="rounded-xl border border-gray-200 bg-white p-3 hover:border-blue-300 transition-colors space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h4 className="text-xs font-semibold text-gray-900 truncate">
                      {group.name}
                    </h4>
                    {group.description && (
                      <p className="text-[11px] text-gray-500 line-clamp-2 mt-0.5">
                        {group.description}
                      </p>
                    )}
                  </div>
                  <Badge
                    variant="secondary"
                    className="text-[10px] px-1.5 py-0 shrink-0"
                  >
                    {group.fields?.length || 0} fields
                  </Badge>
                </div>

                <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-gray-100">
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingGroup(group);
                        setEditName(group.name);
                        setEditDesc(group.description || "");
                      }}
                      className="p-1.5 rounded-md text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                      title="Edit Group"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateGroup(group.id)}
                      className="p-1.5 rounded-md text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                      title="Duplicate Group"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Delete field group "${group.name}"?`,
                          )
                        ) {
                          deleteGroup(group.id);
                        }
                      }}
                      className="p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      title="Delete Group"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    disabled={insertingId === group.id}
                    onClick={async () => {
                      if (!onInsertFieldGroup) return;
                      setInsertingId(group.id);
                      try {
                        const res = await insertGroup(group.id);
                        onInsertFieldGroup(res.data.data.fields, group.name);
                      } finally {
                        setInsertingId(null);
                      }
                    }}
                    className="h-7 px-2.5 text-[11px] gap-1 bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    {insertingId === group.id ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <>
                        <span>Insert</span>
                        <ArrowRight className="w-3 h-3" />
                      </>
                    )}
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <Dialog
        open={!!editingGroup}
        onOpenChange={(o) => !o && setEditingGroup(null)}
      >
        <DialogContent className="max-w-sm bg-white">
          <DialogHeader>
            <DialogTitle className="text-base">Edit Field Group</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editingGroup || !editName.trim()) return;
              await updateGroup({
                id: editingGroup.id,
                data: {
                  name: editName.trim(),
                  description: editDesc.trim(),
                },
              });
              setEditingGroup(null);
            }}
            className="space-y-3"
          >
            <div>
              <label className="text-xs font-medium text-gray-700 block mb-1">
                Group Name
              </label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-700 block mb-1">
                Description
              </label>
              <textarea
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                rows={3}
                className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm"
                placeholder="Optional description..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingGroup(null)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isUpdating}>
                {isUpdating ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </aside>
  );
}
