export interface Comment {
  readonly id: number;
  readonly body: string;
  readonly created_at: string;
  // 활동 코멘트는 도는 동안 고쳐 쓰므로 만든 시각보다 늦다
  readonly updated_at: string;
  readonly html_url: string;
  readonly issue_url: string;
  // 쓴 사람과 이 저장소의 관계. OWNER, MEMBER, COLLABORATOR, CONTRIBUTOR, NONE 따위
  readonly author_association: string;
  // 쓴 계정. type 은 User, Bot 따위. 지워진 계정이면 null
  readonly user?: { readonly type: string } | null;
}
