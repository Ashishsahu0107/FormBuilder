import { useQuery } from "@tanstack/react-query";
import { teamService } from "../api/team.service";

export const teamQueryKeys = {
  all: ["team"] as const,
};

export function useTeam() {
  return useQuery({
    queryKey: teamQueryKeys.all,
    queryFn: () => teamService.getTeam(),
  });
}
