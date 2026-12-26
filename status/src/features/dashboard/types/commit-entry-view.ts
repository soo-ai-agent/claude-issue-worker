import type { Commit } from "@/types/github/commit";

/** 커밋 목록의 한 줄이 그릴 값입니다. */
export interface CommitEntryView {
  readonly commit: Commit;
  // 이슈에서 몇 번째 커밋인지(1부터)
  readonly order: number;
  readonly subject: string;
  // 커밋 메시지에 적힌 할 일 번호. 없으면 null
  readonly task: string | null;
  // 이미 읽은 파일로 본 「변경이 큰 커밋」 여부. 아직 읽지 않은 커밋은 false
  readonly isBig: boolean;
}
