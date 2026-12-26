import type { CatalogFile } from "@/features/tests/utils/test-catalog";

/** 테스트 목록에서 한 제목 아래에 묶어 보이는 파일들입니다. */
export interface CatalogGroup {
  // 묶음을 가르는 이름. 목록의 key 로 쓴다
  readonly title: string;
  // 화면에 보일 제목. 종류로 갈랐으면 테스트 수가 붙는다
  readonly heading: string;
  readonly hint: string | null;
  readonly hasCaptureLink: boolean;
  readonly files: readonly CatalogFile[];
}
