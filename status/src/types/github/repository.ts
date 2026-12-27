export interface Repository {
  default_branch: string;
  full_name: string;
  private: boolean;
  permissions?: { admin: boolean; push: boolean };
}
