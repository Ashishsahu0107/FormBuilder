import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Download,
  Eye,
  Activity,
  List,
  Search,
  Star,
  MailOpen,
  Mail,
  Archive,
  Trash2,
} from "lucide-react";
import { submissionsService } from "@/features/submissions/api/submissions.service";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import {
  SkeletonChartCard,
  SkeletonStatCard,
} from "@/shared/components/ui/skeleton";
import { SubmissionsTable } from "../components/SubmissionsTable";
import { SubmissionsAnalyticsTab } from "../components/SubmissionsAnalyticsTab";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/shared/components/ui/tabs";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

type FilterTab = "all" | "unread" | "read" | "starred" | "archived";

export function SubmissionsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState("data");
  const [filterTab, setFilterTab] = useState<FilterTab>("all");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [exportOpen, setExportOpen] = useState(false);

  const {
    data: subsQuery,
    isLoading: isSubsLoading,
    refetch,
  } = useQuery({
    queryKey: [
      "submissions",
      id,
      page,
      filterTab,
      search,
      statusFilter,
      startDate,
      endDate,
      sortOrder,
    ],
    queryFn: () =>
      submissionsService.getAll(id!, {
        page,
        limit: 10,
        filter: filterTab,
        status: statusFilter !== "ALL" ? statusFilter : undefined,
        search: search.trim() || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        sortOrder,
      }),
    enabled: !!id,
  });

  const { data: analyticsQuery } = useQuery({
    queryKey: ["analytics", id],
    queryFn: () => submissionsService.getAnalytics(id!),
    enabled: !!id,
  });

  const submissions = subsQuery?.data?.data || [];
  const counts = subsQuery?.data?.counts || {
    all: 0,
    unread: 0,
    read: 0,
    starred: 0,
    archived: 0,
  };
  const pagination = subsQuery?.data?.pagination;
  const analytics = analyticsQuery?.data?.data;

  const handleExport = async (format: "csv" | "xlsx" | "pdf" | "json") => {
    if (!id) return;
    setExportOpen(false);
    try {
      const res = await submissionsService.exportFile(id, format, {
        ids: selectedIds.length > 0 ? selectedIds.join(",") : undefined,
        filter: filterTab,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `submissions-${id}.${format}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success(`Exported ${format.toUpperCase()}`);
    } catch {
      toast.error("No submissions match the export criteria");
    }
  };

  const handleToggleSelectAll = () => {
    if (selectedIds.length === submissions.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(submissions.map((s: any) => s._id));
    }
  };

  const handleToggleSelect = (subId: string) => {
    setSelectedIds((prev) =>
      prev.includes(subId) ? prev.filter((x) => x !== subId) : [...prev, subId],
    );
  };

  const handleBulk = async (
    action:
      "mark_read" | "mark_unread" | "star" | "unstar" | "archive" | "delete",
  ) => {
    if (!id || selectedIds.length === 0) return;
    await submissionsService.bulk(id, action, selectedIds);
    setSelectedIds([]);
    toast.success("Bulk action completed");
    refetch();
    queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] });
  };

  const handleQuickUpdate = async (
    subId: string,
    payload: { isRead?: boolean; isStarred?: boolean; isArchived?: boolean },
  ) => {
    if (!id) return;
    await submissionsService.update(id, subId, payload);
    refetch();
  };

  const handleDeleteOne = async (subId: string) => {
    if (!id) return;
    await submissionsService.delete(id, subId);
    toast.success("Response deleted");
    refetch();
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/forms")}
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-lg font-bold text-gray-900">Form Responses</h1>
            <p className="text-xs text-gray-500">
              Manage, review, and export submissions
            </p>
          </div>
        </div>

        {/* Export Menu */}
        <div className="relative">
          <Button
            variant="outline"
            onClick={() => setExportOpen((o) => !o)}
            className="gap-2"
          >
            <Download className="w-4 h-4" />
            Export {selectedIds.length > 0 ? `(${selectedIds.length})` : ""}
          </Button>
          {exportOpen && (
            <div className="absolute right-0 mt-1 w-44 bg-white rounded-lg border border-gray-200 shadow-xl py-1 z-30">
              {(["csv", "xlsx", "pdf", "json"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => handleExport(fmt)}
                  className="w-full text-left px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 uppercase"
                >
                  Export {fmt}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      <main className="max-w-7xl mx-auto py-6 px-4 sm:px-6 space-y-5">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="data" className="gap-2">
              <List className="w-4 h-4" /> Responses
            </TabsTrigger>
            <TabsTrigger value="analytics" className="gap-2">
              <Activity className="w-4 h-4" /> Analytics
            </TabsTrigger>
          </TabsList>

          <TabsContent value="data" className="space-y-4 mt-4">
            {/* Filter Navigation */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ["all", "All Responses", counts.all],
                  ["unread", "Unread", counts.unread],
                  ["read", "Read", counts.read],
                  ["starred", "Starred", counts.starred],
                  ["archived", "Archived", counts.archived],
                ] as const
              ).map(([key, label, count]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setFilterTab(key);
                    setPage(1);
                    setSelectedIds([]);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    filterTab === key
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  {label}{" "}
                  <span
                    className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] ${
                      filterTab === key
                        ? "bg-blue-500 text-white"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              ))}
            </div>

            {/* Unified Parent Card: Search, Date Filters, Fixed-Height Table & Pagination */}
            <div className="bg-white rounded-xl shadow-xs border border-gray-200 overflow-hidden flex flex-col">
              {/* Search & Date Filters */}
              <div className="flex flex-wrap items-center gap-2.5 p-4 border-b border-gray-100">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search reference or email..."
                    className="pl-9 h-9 text-xs"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="h-9 rounded-lg border border-gray-200 px-2.5 text-xs font-medium text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>

                <div className="w-36 shrink-0">
                  <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setPage(1);
                    }}
                    className="h-9 text-xs"
                    title="Start date"
                  />
                </div>
                <div className="w-36 shrink-0">
                  <Input
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setPage(1);
                    }}
                    className="h-9 text-xs"
                    title="End date"
                  />
                </div>

                <select
                  value={sortOrder}
                  onChange={(e) =>
                    setSortOrder(e.target.value as "asc" | "desc")
                  }
                  className="h-9 rounded-lg border border-gray-200 px-2.5 text-xs font-medium text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                >
                  <option value="desc">Newest First</option>
                  <option value="asc">Oldest First</option>
                </select>
              </div>

              {/* Bulk Action Bar */}
              {selectedIds.length > 0 && (
                <div className="bg-blue-50 border-b border-blue-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-blue-800">
                    {selectedIds.length} selected
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleBulk("mark_read")}
                      className="h-7 text-xs bg-white"
                    >
                      Mark Read
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleBulk("mark_unread")}
                      className="h-7 text-xs bg-white"
                    >
                      Mark Unread
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleBulk("star")}
                      className="h-7 text-xs bg-white"
                    >
                      Star
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleBulk("archive")}
                      className="h-7 text-xs bg-white"
                    >
                      Archive
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleBulk("delete")}
                      className="h-7 text-xs bg-white text-red-600 border-red-200"
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              )}

              {isSubsLoading ? (
                <div className="h-[calc(100vh-360px)] min-h-[340px] p-6 space-y-3 overflow-hidden">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-12 bg-gray-100 rounded animate-pulse"
                    />
                  ))}
                </div>
              ) : (
                <SubmissionsTable
                  formId={id!}
                  submissions={submissions}
                  selectedIds={selectedIds}
                  page={page}
                  pagination={pagination}
                  onToggleSelectAll={handleToggleSelectAll}
                  onToggleSelect={handleToggleSelect}
                  onQuickUpdate={handleQuickUpdate}
                  onDeleteOne={handleDeleteOne}
                  onNavigateDetail={navigate}
                  onPageChange={setPage}
                />
              )}
            </div>
          </TabsContent>

          <TabsContent value="analytics" className="mt-4">
            <SubmissionsAnalyticsTab analytics={analytics} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
