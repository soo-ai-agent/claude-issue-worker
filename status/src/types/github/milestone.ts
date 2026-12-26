export interface Milestone {
  readonly title: string;
  readonly html_url: string;
  // 마감일을 정하지 않은 마일스톤은 null
  readonly due_on: string | null;
}
