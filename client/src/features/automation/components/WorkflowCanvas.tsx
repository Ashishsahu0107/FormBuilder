import type { MutableRefObject } from "react";
import { GitBranch, Link2, Play, Trash2, X, Zap } from "lucide-react";
import type { WorkflowEdge, WorkflowNode } from "../types/automation.types";

interface DragState {
  nodeId: string;
  startX: number;
  startY: number;
  origX: number;
  origY: number;
}

interface WorkflowCanvasProps {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  selectedNodeId: string | null;
  connectingFrom: { nodeId: string; branch: "default" | "true" | "false" } | null;
  dragRef: MutableRefObject<DragState | null>;
  onSelectNode: (id: string) => void;
  onMoveNode: (nodeId: string, x: number, y: number) => void;
  onStartConnect: (
    nodeId: string,
    branch: "default" | "true" | "false",
  ) => void;
  onCompleteConnect: (targetNodeId: string) => void;
  onCancelConnect: () => void;
  onDeleteNode: (nodeId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
}

const NODE_WIDTH = 196;
const NODE_HEIGHT = 68;

export function WorkflowCanvas({
  nodes,
  edges,
  selectedNodeId,
  connectingFrom,
  dragRef,
  onSelectNode,
  onMoveNode,
  onStartConnect,
  onCompleteConnect,
  onCancelConnect,
  onDeleteNode,
  onDeleteEdge,
}: WorkflowCanvasProps) {
  const maxX = nodes.reduce((m, n) => Math.max(m, n.position.x), 300);
  const maxY = nodes.reduce((m, n) => Math.max(m, n.position.y), 300);
  const canvasWidth = Math.max(540, maxX + NODE_WIDTH + 80);
  const canvasHeight = Math.max(480, maxY + NODE_HEIGHT + 100);

  return (
    <div
      className="lg:col-span-6 relative h-[540px] rounded-xl border border-gray-200 bg-[#f8fafc] bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:18px_18px] overflow-auto shadow-inner"
      onPointerMove={(e) => {
        if (!dragRef.current) return;
        const dx = e.clientX - dragRef.current.startX;
        const dy = e.clientY - dragRef.current.startY;
        const nextX = Math.max(12, Math.round(dragRef.current.origX + dx));
        const nextY = Math.max(12, Math.round(dragRef.current.origY + dy));
        onMoveNode(dragRef.current.nodeId, nextX, nextY);
      }}
      onPointerUp={() => {
        dragRef.current = null;
      }}
    >
      <div
        className="relative"
        style={{ width: `${canvasWidth}px`, height: `${canvasHeight}px` }}
      >
        {/* Dynamic Bezier SVG Edges */}
        <svg
          width={canvasWidth}
          height={canvasHeight}
          className="absolute inset-0 pointer-events-none"
        >
          <defs>
            <marker
              id="wf-arrow-default"
              markerWidth="8"
              markerHeight="8"
              refX="6"
              refY="3"
              orient="auto"
            >
              <path d="M0,0 L0,6 L6,3 z" fill="#64748b" />
            </marker>
            <marker
              id="wf-arrow-true"
              markerWidth="8"
              markerHeight="8"
              refX="6"
              refY="3"
              orient="auto"
            >
              <path d="M0,0 L0,6 L6,3 z" fill="#16a34a" />
            </marker>
            <marker
              id="wf-arrow-false"
              markerWidth="8"
              markerHeight="8"
              refX="6"
              refY="3"
              orient="auto"
            >
              <path d="M0,0 L0,6 L6,3 z" fill="#dc2626" />
            </marker>
          </defs>

          {edges.map((edge) => {
            const src = nodes.find((n) => n.id === edge.source);
            const tgt = nodes.find((n) => n.id === edge.target);
            if (!src || !tgt) return null;
            const x1 = src.position.x + NODE_WIDTH / 2;
            const y1 = src.position.y + NODE_HEIGHT;
            const x2 = tgt.position.x + NODE_WIDTH / 2;
            const y2 = tgt.position.y - 2;
            const deltaY = Math.max(40, Math.abs(y2 - y1) * 0.5);
            const d = `M ${x1} ${y1} C ${x1} ${y1 + deltaY}, ${x2} ${y2 - deltaY}, ${x2} ${y2}`;
            const stroke =
              edge.branch === "true"
                ? "#16a34a"
                : edge.branch === "false"
                  ? "#dc2626"
                  : "#64748b";
            const markerId =
              edge.branch === "true"
                ? "wf-arrow-true"
                : edge.branch === "false"
                  ? "wf-arrow-false"
                  : "wf-arrow-default";

            return (
              <path
                key={edge.id}
                d={d}
                fill="none"
                stroke={stroke}
                strokeWidth={2}
                markerEnd={`url(#${markerId})`}
              />
            );
          })}
        </svg>

        {/* Interactive Edge Midpoint Labels & Delete Buttons */}
        {edges.map((edge) => {
          const src = nodes.find((n) => n.id === edge.source);
          const tgt = nodes.find((n) => n.id === edge.target);
          if (!src || !tgt) return null;
          const midX = (src.position.x + tgt.position.x + NODE_WIDTH) / 2;
          const midY = (src.position.y + NODE_HEIGHT + tgt.position.y) / 2;
          return (
            <button
              key={`ctrl_${edge.id}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDeleteEdge(edge.id);
              }}
              title="Click to remove connection"
              style={{ left: `${midX}px`, top: `${midY}px` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 z-10 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold border shadow-2xs transition-all hover:bg-red-50 hover:text-red-600 hover:border-red-300 ${
                edge.branch === "true"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : edge.branch === "false"
                    ? "bg-red-50 text-red-700 border-red-200"
                    : "bg-white text-gray-500 border-gray-200"
              }`}
            >
              {edge.branch === "true"
                ? "TRUE"
                : edge.branch === "false"
                  ? "FALSE"
                  : ""}
              <X className="w-2.5 h-2.5" />
            </button>
          );
        })}

        {/* Workflow Nodes */}
        {nodes.map((node) => {
          const isSelected = selectedNodeId === node.id;
          const isTrigger = node.kind === "trigger";
          const isCondition = node.kind === "condition";
          const accentBar = isTrigger
            ? "bg-blue-600"
            : isCondition
              ? "bg-amber-500"
              : "bg-indigo-600";
          const badgeColor = isTrigger
            ? "text-blue-700"
            : isCondition
              ? "text-amber-700"
              : "text-indigo-700";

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
              onClick={(e) => {
                e.stopPropagation();
                if (connectingFrom && connectingFrom.nodeId !== node.id) {
                  onCompleteConnect(node.id);
                  return;
                }
                onSelectNode(node.id);
              }}
              style={{
                left: `${node.position.x}px`,
                top: `${node.position.y}px`,
                width: `${NODE_WIDTH}px`,
              }}
              className={`absolute rounded-xl border bg-white overflow-hidden shadow-sm cursor-grab active:cursor-grabbing select-none transition-shadow z-20 ${
                isSelected
                  ? "border-blue-500 ring-2 ring-blue-100 shadow-md"
                  : connectingFrom && connectingFrom.nodeId !== node.id
                    ? "border-blue-300 hover:border-blue-500 hover:ring-2 hover:ring-blue-100"
                    : "border-gray-200 hover:border-gray-300 hover:shadow"
              }`}
            >
              <div className={`h-1 w-full ${accentBar}`} />
              <div className="p-2.5">
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wide flex items-center gap-1 ${badgeColor}`}
                  >
                    {isTrigger ? (
                      <Zap className="w-3 h-3" />
                    ) : isCondition ? (
                      <GitBranch className="w-3 h-3" />
                    ) : (
                      <Play className="w-3 h-3" />
                    )}
                    {node.kind}
                  </span>
                  <div className="flex items-center gap-0.5">
                    {isCondition ? (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onStartConnect(node.id, "true");
                          }}
                          title="Connect TRUE branch"
                          className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                        >
                          +T
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onStartConnect(node.id, "false");
                          }}
                          title="Connect FALSE branch"
                          className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 hover:bg-red-100"
                        >
                          +F
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onStartConnect(node.id, "default");
                        }}
                        title="Connect to another step"
                        className="p-1 rounded text-gray-400 hover:text-blue-600 hover:bg-blue-50"
                      >
                        <Link2 className="w-3 h-3" />
                      </button>
                    )}
                    {!isTrigger && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteNode(node.id);
                        }}
                        title="Delete step"
                        className="p-1 rounded text-gray-400 hover:text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-xs font-semibold text-gray-900 truncate mt-1.5">
                  {node.label}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {connectingFrom && (
        <div className="sticky bottom-3 mx-3 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs shadow-lg flex items-center justify-between z-30">
          <span>
            Click any target step to connect (
            <strong className="uppercase">{connectingFrom.branch}</strong>)
          </span>
          <button
            type="button"
            onClick={onCancelConnect}
            className="underline font-medium hover:text-blue-100"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}
