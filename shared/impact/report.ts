import { isUnsafeText } from "./files.ts";
import type { AffectedFile, Coverage, HopCount, Impact, UnresolvedImport } from "./types.ts";

type ImpactJson = { version: number } & Pick<
  Impact,
  | "changed"
  | "tracked"
  | "total"
  | "tests"
  | "hops"
  | "files"
  | "coverage"
  | "reasons"
  | "unresolved"
  | "unresolvedCount"
>;

const COVERAGE_LABEL: Record<Coverage, string> = {
  complete: "빠진 것 없음",
  truncated: "목록 잘림",
  partial: "빠졌을 수 있음",
};

function hasNextPage(result: Impact): boolean {
  return result.end < result.others;
}

function makeSummaryLine(result: Impact): string {
  const changed: string = `바뀐 파일 ${result.changed}개 중 추적한 것 ${result.tracked}개`;
  const affected: string = `영향 ${result.total}개 (테스트 ${result.tests}개)`;
  const label: string = COVERAGE_LABEL[result.coverage];
  return `${changed} → ${affected} · ${result.hops.length}단계 · ${label}`;
}

function makePageLine(result: Impact): string {
  const next: string = hasNextPage(result) ? `다음 묶음: --cursor ${result.end}` : "마지막 묶음이다";
  return `테스트가 아닌 파일 ${result.others}개 중 ${result.offset + 1}~${result.end}번째만 실었다(테스트는 따로 싣는다). ${next}`;
}

function makeHopTable(hops: HopCount[]): string[] {
  return [
    "| 홉 | 파일 | 테스트 | 누적 |",
    "| --- | --- | --- | --- |",
    ...hops.map((row: HopCount): string => `| ${row.hop} | ${row.files} | ${row.tests} | ${row.total} |`),
  ];
}

function makeFileLine(file: AffectedFile): string {
  const mark: string = file.test ? " (테스트)" : "";
  return `- ${file.hop}홉 ${file.path}${mark}`;
}

function makeUnresolvedLine(item: UnresolvedImport): string {
  const from: string = isUnsafeText(item.from) ? "(이름을 싣지 않은 파일)" : item.from;
  const spec: string = isUnsafeText(item.spec) ? "(싣지 않은 문자열)" : JSON.stringify(item.spec);
  return `- ${from} → ${spec}`;
}

// 첫 줄은 shared/pull-request.sh 가, 둘째 줄은 일꾼 Claude 가 읽으므로 자리와 글자를 바꾸지 않는다
export function formatImpact(result: Impact): string {
  const lines: string[] = [makeSummaryLine(result), `상태: ${result.coverage}`];
  if (result.reasons.length > 0) {
    lines.push(`빠진 파일이 있을 수 있다: ${result.reasons.join(", ")}.`);
  }
  if (hasNextPage(result) || result.offset > 0) {
    lines.push(makePageLine(result));
  }
  if (result.testsShown < result.tests) {
    lines.push(`테스트 ${result.tests}개 중 가까운 ${result.testsShown}개만 실었다. 나머지는 싣지 않는다.`);
  }

  if (result.hops.length > 0) {
    lines.push(...makeHopTable(result.hops));
    lines.push(...result.files.map(makeFileLine));
  }

  if (result.unresolvedCount > 0) {
    lines.push("못 찾은 길:");
    lines.push(...result.unresolved.map(makeUnresolvedLine));
    const cutCount: number = result.unresolvedCount - result.unresolved.length;
    if (cutCount > 0) {
      lines.push(`- 그 밖에 ${cutCount}건`);
    }
  }

  lines.push(
    "테스트 표시는 파일 이름으로 고른 것이다. import 로 이어지지 않는 연결(문자열 경로, 설정 파일, 다른 언어)은 이 목록에 없다.",
  );
  lines.push(`훑은 파일 ${result.scanned}개, 간선 ${result.edges}개, typescript ${result.tsVersion}`);
  return lines.join("\n") + "\n";
}

export function makeImpactJson(result: Impact): ImpactJson {
  const safeUnresolved: UnresolvedImport[] = result.unresolved.filter(
    (item: UnresolvedImport): boolean => !isUnsafeText(item.from) && !isUnsafeText(item.spec),
  );
  return {
    version: 1,
    changed: result.changed,
    tracked: result.tracked,
    total: result.total,
    tests: result.tests,
    hops: result.hops,
    files: result.files,
    coverage: result.coverage,
    reasons: result.reasons,
    unresolved: safeUnresolved,
    unresolvedCount: result.unresolvedCount,
  };
}
