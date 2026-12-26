import type { CatalogGroup } from "@/features/tests/types/catalog-group";
import type { UnmatchedStep } from "@/features/tests/types/unmatched-step";
import { type CatalogFile, type CatalogTest, type ReportStep, TestKind, stepsOf } from "@/features/tests/utils/test-catalog";

const KIND_TITLE: Record<TestKind, string> = {
  [TestKind.SCREEN]: "화면 테스트",
  [TestKind.BASIC]: "기본 테스트",
};

const KIND_HINT: Record<TestKind, string> = {
  [TestKind.SCREEN]: "실제 브라우저로 화면을 눌러 보며 확인해요.",
  [TestKind.BASIC]: "화면 없이 계산과 규칙이 맞는지 확인해요.",
};

/** 파일들에 든 테스트를 모두 폅니다. */
export function testsOfFiles(files: readonly CatalogFile[]): CatalogTest[] {
  return files.flatMap((file: CatalogFile): readonly CatalogTest[] => file.tests);
}

function kindGroupOf(kind: TestKind, files: readonly CatalogFile[]): CatalogGroup {
  const list: CatalogFile[] = files.filter((file: CatalogFile): boolean => file.kind === kind);
  return {
    title: KIND_TITLE[kind],
    heading: `${KIND_TITLE[kind]} ${testsOfFiles(list).length}개`,
    hint: KIND_HINT[kind],
    hasCaptureLink: kind === TestKind.SCREEN,
    files: list,
  };
}

/** 테스트 파일을 종류로 묶습니다. 화면 테스트가 하나도 없으면 종류를 가르지 않고 파일로만 묶어요. 빈 묶음은 뺍니다. */
export function catalogGroupsOf(files: readonly CatalogFile[]): CatalogGroup[] {
  const hasScreen: boolean = files.some((file: CatalogFile): boolean => file.kind === TestKind.SCREEN);
  const groups: CatalogGroup[] = hasScreen
    ? [kindGroupOf(TestKind.SCREEN, files), kindGroupOf(TestKind.BASIC, files)]
    : [{ title: "테스트 파일", heading: "테스트 파일", hint: null, hasCaptureLink: false, files: files }];
  return groups.filter((group: CatalogGroup): boolean => group.files.length > 0);
}

/** 「하는 일」이 적힌 테스트 수입니다. */
export function describedCountOf(tests: readonly CatalogTest[]): number {
  return tests.filter((test: CatalogTest): boolean => test.steps.length > 0).length;
}

/** 이름이 맞지 않은 보고 줄의 「하는 일」을 단계로 나눕니다. */
export function unmatchedStepsOf(rows: readonly ReportStep[]): UnmatchedStep[] {
  return rows.map((row: ReportStep): UnmatchedStep => ({ name: row.name, pr: row.pr, steps: stepsOf(row) }));
}
