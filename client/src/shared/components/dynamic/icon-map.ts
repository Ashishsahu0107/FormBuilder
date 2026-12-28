import {
  LayoutDashboard,
  FileText,
  Inbox,
  BarChart3,
  Layers,
  QrCode,
  ShieldCheck,
  Users,
  Settings,
  HelpCircle,
  Building2,
  CreditCard,
  Repeat,
  Receipt,
  TrendingUp,
  LifeBuoy,
  ShieldAlert,
  Plus,
  Circle,
  type LucideIcon,
} from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  LayoutDashboard,
  FileText,
  Inbox,
  BarChart3,
  Layers,
  QrCode,
  ShieldCheck,
  Users,
  Settings,
  HelpCircle,
  Building2,
  CreditCard,
  Repeat,
  Receipt,
  TrendingUp,
  LifeBuoy,
  ShieldAlert,
  Plus,
};

export function resolveDynamicIcon(name?: string): LucideIcon {
  if (!name) return Circle;
  return ICON_MAP[name] || Circle;
}
