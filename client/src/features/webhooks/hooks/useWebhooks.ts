import { useQuery } from "@tanstack/react-query";
import { webhooksService } from "../api/webhooks.service";

export const webhookKeys = {
  list: (formId?: string) => ["webhooks", formId] as const,
  logs: (formId?: string) => ["webhook-logs", formId] as const,
};

export function useWebhooks(formId?: string) {
  const webhooks = useQuery({
    queryKey: webhookKeys.list(formId),
    queryFn: () => webhooksService.getAll(formId!),
    enabled: !!formId,
  });
  const logs = useQuery({
    queryKey: webhookKeys.logs(formId),
    queryFn: () => webhooksService.getLogs(formId!),
    enabled: !!formId,
  });
  return { webhooks, logs };
}
