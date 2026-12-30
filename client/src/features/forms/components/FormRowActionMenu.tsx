import type { RefObject } from "react";
import {
  Archive,
  CheckCircle,
  Copy,
  Edit3,
  Eye,
  Inbox,
  Palette,
  Share2,
  ShieldCheck,
  Trash,
} from "lucide-react";

interface FormRowActionMenuProps {
  menuRef: RefObject<HTMLDivElement | null>;
  openMenu: {
    form: any;
    top: number;
    right: number;
    openUp: boolean;
  };
  onClose: () => void;
  onNavigate: (path: string) => void;
  onApprove: (id: string) => void;
  onOpenApproval: (form: any) => void;
  onShare: (form: any) => void;
  onDuplicate: (id: string) => void;
  onArchive: (id: string) => void;
  onDelete: (form: any) => void;
}

export function FormRowActionMenu({
  menuRef,
  openMenu,
  onClose,
  onNavigate,
  onApprove,
  onOpenApproval,
  onShare,
  onDuplicate,
  onArchive,
  onDelete,
}: FormRowActionMenuProps) {
  const { form, top, right, openUp } = openMenu;
  return (
    <div
      ref={menuRef}
      role="menu"
      style={{
        top,
        right,
        transform: openUp ? "translateY(-100%)" : undefined,
      }}
      className="fixed z-50 w-48 bg-white rounded-xl border border-gray-200 shadow-lg py-1.5 text-sm"
    >
      {form.availableActions?.approve && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onClose();
            onApprove(form.id);
          }}
          className="w-full px-3.5 py-2 text-left text-xs font-medium text-emerald-700 hover:bg-emerald-50 flex items-center gap-2.5"
        >
          <CheckCircle className="w-4 h-4 text-emerald-600" />
          Approve
        </button>
      )}
      {form.availableActions?.edit !== false && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onClose();
            onNavigate(`/forms/${form.id}/builder`);
          }}
          className="w-full px-3.5 py-2 text-left text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2.5"
        >
          <Edit3 className="w-4 h-4 text-gray-500" />
          Edit in Builder
        </button>
      )}
      {form.availableActions?.design !== false && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onClose();
            onNavigate(`/forms/${form.id}/design`);
          }}
          className="w-full px-3.5 py-2 text-left text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2.5"
        >
          <Palette className="w-4 h-4 text-purple-600" />
          Design Theme
        </button>
      )}
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          onOpenApproval(form);
        }}
        className="w-full px-3.5 py-2 text-left text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2.5"
      >
        <ShieldCheck className="w-4 h-4 text-blue-600" />
        Approval &amp; Review
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          onShare(form);
        }}
        className="w-full px-3.5 py-2 text-left text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2.5"
      >
        <Share2 className="w-4 h-4 text-emerald-600" />
        Publish &amp; Share
      </button>
      {form.availableActions?.viewSubmissions !== false && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onClose();
            onNavigate(`/forms/${form.id}/submissions`);
          }}
          className="w-full px-3.5 py-2 text-left text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2.5"
        >
          <Inbox className="w-4 h-4 text-gray-500" />
          Responses
        </button>
      )}
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          onNavigate(`/forms/${form.id}/preview`);
        }}
        className="w-full px-3.5 py-2 text-left text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2.5"
      >
        <Eye className="w-4 h-4 text-gray-500" />
        Preview
      </button>
      {form.availableActions?.duplicate !== false && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onClose();
            onDuplicate(form.id);
          }}
          className="w-full px-3.5 py-2 text-left text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2.5"
        >
          <Copy className="w-4 h-4 text-gray-500" />
          Duplicate
        </button>
      )}
      <div className="my-1 border-t border-gray-100" />
      {form.availableActions?.archive && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onClose();
            onArchive(form.id);
          }}
          className="w-full px-3.5 py-2 text-left text-xs font-medium text-amber-700 hover:bg-amber-50 flex items-center gap-2.5"
        >
          <Archive className="w-4 h-4 text-amber-600" />
          Archive
        </button>
      )}
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          onDelete(form);
        }}
        className="w-full px-3.5 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50 flex items-center gap-2.5"
      >
        <Trash className="w-4 h-4 text-red-500" />
        Delete
      </button>
    </div>
  );
}
