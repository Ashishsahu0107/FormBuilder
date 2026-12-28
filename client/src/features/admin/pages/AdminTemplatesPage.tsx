import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Star, Globe } from "lucide-react";
import { AdminLayout } from "@/features/admin/components/AdminLayout";
import { AdminTableSkeleton } from "@/features/admin/components/AdminSkeleton";
import { adminService } from "@/features/admin/api/admin.service";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";

export function AdminTemplatesPage() {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-templates"],
    queryFn: () => adminService.getTemplates(),
  });

  const templates = data?.data.data || [];

  return (
    <AdminLayout title="Template Management">
      <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
        {isLoading ? (
          <div className="p-4">
            <AdminTableSkeleton columns={5} rows={6} />
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Template
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Category
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Usage
                </th>
                <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {templates.map((t: any) => (
                <tr key={t.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3.5 text-sm font-medium text-gray-900">
                    {t.title}
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge variant="outline" className="text-xs">
                      {t.category}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-gray-600">
                    {t.usageCount || 0} uses
                  </td>
                  <td className="px-5 py-3.5 text-right space-x-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={async () => {
                        await adminService.updateTemplate(t.id, {
                          isFeatured: !t.isFeatured,
                        });
                        toast.success("Updated featured status");
                        refetch();
                      }}
                      className="text-xs gap-1"
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          t.isFeatured
                            ? "fill-amber-400 text-amber-400"
                            : "text-gray-400"
                        }`}
                      />
                      Featured
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={async () => {
                        await adminService.updateTemplate(t.id, {
                          isPublic: !t.isPublic,
                        });
                        toast.success(
                          t.isPublic ? "Unpublished" : "Published publicly",
                        );
                        refetch();
                      }}
                      className="text-xs gap-1"
                    >
                      <Globe
                        className={`w-3.5 h-3.5 ${
                          t.isPublic ? "text-emerald-600" : "text-gray-400"
                        }`}
                      />
                      {t.isPublic ? "Public" : "Private"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </AdminLayout>
  );
}
