export interface ManagedUser {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  createdAt?: string;
}

export interface UserQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  role?: string;
  status?: string;
}

export interface ManagedWorkspace {
  id: string;
  name: string;
  status: "active" | "suspended";
  ownerId?: string;
  memberCount?: number;
}
