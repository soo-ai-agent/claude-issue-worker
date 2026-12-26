export interface Repository {
  readonly default_branch: string;
  readonly full_name: string;
  readonly private: boolean;
  // 토큰으로 읽으면 그 토큰이 이 저장소에 무엇을 할 수 있는지가 함께 온다
  readonly permissions?: { readonly admin: boolean; readonly push: boolean };
}
