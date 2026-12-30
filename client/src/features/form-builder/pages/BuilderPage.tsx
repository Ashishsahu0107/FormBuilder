import { useCallback, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { formsService } from "@/features/forms/api/forms.service";
import { workflowService } from "@/features/forms/api/workflow.service";
import { FormBuilder } from "@/features/form-builder/components/builder/FormBuilder";
import { FormBuilderSkeleton } from "@/features/form-builder/components/FormBuilderSkeleton";
import { ApprovalWorkflowModal } from "@/features/forms/components/ApprovalWorkflowModal";
import {
  useFormQuery,
  formQueryKey,
} from "@/features/form-builder/hooks/useFormQuery";
import { useAuth } from "@/features/auth/hooks/useAuth";
import type { Form, FormSchema } from "@/features/form-builder/types/schema";

export function BuilderPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [isWorkflowLoading, setIsWorkflowLoading] = useState(false);
  const [approvalOpen, setApprovalOpen] = useState(false);

  const { data: form, isLoading: loading, isError } = useFormQuery(id);

  const ver =
    form?.currentVersion ||
    (form && typeof form.currentVersionId === "object"
      ? (form.currentVersionId as any)
      : null);
  const schema = ver?.schema;

  const handleWorkflowAction = async (
    action: "submit" | "approve" | "publish" | "activate" | "deactivate",
  ) => {
    if (!form) return;
    setIsWorkflowLoading(true);
    try {
      if (action === "submit") await workflowService.submitForReview(form.id);
      if (action === "approve") await workflowService.approve(form.id);
      if (action === "publish") await workflowService.publish(form.id);
      if (action === "activate") await workflowService.activate(form.id);
      if (action === "deactivate") await workflowService.deactivate(form.id);

      const res = await formsService.getById(form.id);
      queryClient.setQueryData<Form>(formQueryKey(form.id), res.data.data);
      queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-recent-forms"] });
      toast.success(`Form status updated to ${res.data.data.status}`);
    } catch (err: any) {
      toast.error(
        err.response?.data?.message || "Failed to update form status",
      );
    } finally {
      setIsWorkflowLoading(false);
    }
  };

  const handleSave = useCallback(
    async (newSchema: FormSchema) => {
      const latestForm =
        queryClient.getQueryData<Form>(formQueryKey(id)) || form;
      if (!latestForm) return;

      const versionId =
        typeof latestForm.currentVersionId === "object"
          ? (latestForm.currentVersionId as any).id
          : latestForm.currentVersionId || latestForm.currentVersion?.id;
      if (!versionId) return;

      try {
        const saveRes = await formsService.saveSchema(
          latestForm.id,
          versionId,
          newSchema,
        );
        const savedVersion = saveRes.data?.data;

        queryClient.setQueryData<Form | undefined>(
          formQueryKey(latestForm.id),
          (prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              title: newSchema.title || prev.title,
              currentVersionId: savedVersion?.id || prev.currentVersionId,
              currentVersion: savedVersion || prev.currentVersion,
            };
          },
        );

        if (newSchema.title && newSchema.title !== latestForm.title) {
          await formsService.update(latestForm.id, { title: newSchema.title });
          queryClient.invalidateQueries({
            queryKey: ["dashboard-recent-forms"],
          });
        }
      } catch (err: any) {
        console.error(err);
        toast.error(err.response?.data?.message || "Failed to save form");
        throw err;
      }
    },
    [form, id, queryClient],
  );

  if (loading) {
    return <FormBuilderSkeleton />;
  }

  if (isError) {
    return (
      <div className="flex h-screen items-center justify-center text-sm text-red-500">
        Failed to load form
      </div>
    );
  }

  if (!form || !schema) {
    return (
      <div className="flex h-screen items-center justify-center text-sm text-gray-500">
        Form not found or no active version
      </div>
    );
  }

  return (
    <>
      <FormBuilder
        formId={form.id}
        formTitle={form.title}
        formStatus={form.status}
        initialSchema={schema}
        formRecord={form}
        userRole={user?.role}
        isWorkflowLoading={isWorkflowLoading}
        onSave={handleSave}
        onBack={() => navigate("/forms")}
        onPreview={() => navigate(`/forms/${form.id}/preview`)}
        onDesign={() => navigate(`/forms/${form.id}/design`)}
        onOpenApproval={() => setApprovalOpen(true)}
        onWorkflowAction={handleWorkflowAction}
      />
      <ApprovalWorkflowModal
        open={approvalOpen}
        onOpenChange={setApprovalOpen}
        formId={form.id}
        formTitle={form.title}
        status={form.status}
        onStatusChanged={async () => {
          const res = await formsService.getById(form.id);
          queryClient.setQueryData<Form>(formQueryKey(form.id), res.data.data);
        }}
      />
    </>
  );
}
