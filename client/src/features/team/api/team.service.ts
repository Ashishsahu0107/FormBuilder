import api from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types/api.types";
import type { TeamMember } from "../types/team.types";

export const teamService = {
  getTeam: () => api.get<ApiResponse<TeamMember[]>>("/dashboard/team"),
};
