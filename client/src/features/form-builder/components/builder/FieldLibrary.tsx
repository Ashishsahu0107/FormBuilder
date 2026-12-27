import { useState, useMemo } from "react";
import { useDraggable } from "@dnd-kit/core";
import { Search, Plus } from "lucide-react";
import { Input } from "@/shared/components/ui/input";
import {
  FIELD_CATEGORIES,
  FIELD_REGISTRY,
  type FieldDefinition,
} from "@/features/form-builder/utils/field-registry";
import type { FieldType } from "@/features/form-builder/types/schema";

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
}

export function FieldLibrary({ onAddField }: FieldLibraryProps) {
  const [search, setSearch] = useState("");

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
      <div className="p-3 border-b border-gray-100">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">
          Field Library
        </h2>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search fields..."
            className="pl-8 h-8 text-xs bg-gray-50 border-gray-200"
          />
        </div>
      </div>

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
    </aside>
  );
}
