/**
 * 저장소 전체의 「누가 누구를 import 하나」 표입니다. 테스터가 PR 마다 기록 브랜치의 tests/pr-번호/graph.json 에 올려요
 * (엔진 shared/impact.js 의 graph). 파일은 번호로 가리켜요: importers[i] 는 files[i] 를 가져다 쓰는 파일들의 번호예요.
 */
export interface ImportGraph {
  // 이 표를 만든 때의 커밋
  readonly sha: string;
  // 저장소가 너무 커서 엔진이 표를 싣지 않았으면 true. 그때 files 는 비어 있어요
  readonly tooLarge: boolean;
  // JS/TS 파일과, JS/TS 가 아니어도 누가 import 한 파일. 여기 없는 파일은 「알 수 없음」이에요
  readonly files: readonly string[];
  readonly importers: readonly (readonly number[])[];
  readonly tests: ReadonlySet<number>;
  // import 없이도 쓰이는 전역 선언 파일
  readonly ambient: ReadonlySet<number>;
  // 파일 번호 → 그 파일에서 풀지 못한 import 수
  readonly unresolved: ReadonlyMap<number, number>;
  // 이름이 위험해 싣지 않은 파일 수
  readonly hidden: number;
  readonly brokenConfigs: number;
  // 안의 import 를 읽지 못하는 파일(.vue .svelte .astro .mdx) 수
  readonly unparsed: number;
  // 엔진이 훑은 JS/TS 파일 수
  readonly scanned: number;
}
