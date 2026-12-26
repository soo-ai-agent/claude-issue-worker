import type { CatalogGroup } from "@/features/tests/types/catalog-group";
import type { UnmatchedStep } from "@/features/tests/types/unmatched-step";
import { type CatalogFile, type CatalogTest, type ReportStep, TestKind, splitSteps } from "@/features/tests/utils/test-catalog";

const KIND_TITLE: Record<TestKind, string> = {
  [TestKind.SCREEN]: "화면 테스트",
  [TestKind.BASIC]: "기본 테스트",
};

const KIND_HINT: Record<TestKind, string> = {
  [TestKind.SCREEN]: "실제 브라우저로 화면을 눌러 보며 확인해요.",
  [TestKind.BASIC]: "화면 없이 계산과 규칙이 맞는지 확인해요.",
};

export function getAllTests(files: readonly CatalogFile[]): CatalogTest[] {
  return files.flatMap((file: CatalogFile): readonly CatalogTest[] => file.tests);
}

function makeKindGroup(kind: TestKind, files: readonly CatalogFile[]): CatalogGroup {
  const list: CatalogFile[] = files.filter((file: CatalogFile): boolean => file.kind === kind);
  return {
    title: KIND_TITLE[kind],
    heading: `${KIND_TITLE[kind]} ${getAllTests(list).length}개`,
    hint: KIND_HINT[kind],
    hasCaptureLink: kind === TestKind.SCREEN,
    files: list,
  };
}

export function groupCatalogFiles(files: readonly CatalogFile[]): CatalogGroup[] {
  const hasScreen: boolean = files.some((file: CatalogFile): boolean => file.kind === TestKind.SCREEN);
  const groups: CatalogGroup[] = hasScreen
    ? [makeKindGroup(TestKind.SCREEN, files), makeKindGroup(TestKind.BASIC, files)]
    : [{ title: "테스트 파일", heading: "테스트 파일", hint: null, hasCaptureLink: false, files: files }];
  return groups.filter((group: CatalogGroup): boolean => group.files.length > 0);
}

export function countDescribedTests(tests: readonly CatalogTest[]): number {
  return tests.filter((test: CatalogTest): boolean => test.steps.length > 0).length;
}

export function makeUnmatchedSteps(rows: readonly ReportStep[]): UnmatchedStep[] {
  return rows.map((row: ReportStep): UnmatchedStep => ({ name: row.name, pr: row.pr, steps: splitSteps(row) }));
}
