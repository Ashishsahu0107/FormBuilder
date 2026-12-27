export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
  status?: string;
  isActive?: boolean;
  joinedAt?: string;
  createdAt?: string;
}

export interface TeamOverview {
  workspaceName?: string;
  members: TeamMember[];
}
