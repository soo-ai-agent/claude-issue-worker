export interface Repository {
  readonly default_branch: string;
  readonly full_name: string;
  readonly private: boolean;
  readonly permissions?: { readonly admin: boolean; readonly push: boolean };
}
