// 이 파일이 하는 일: 찾은 영향 범위를 사람과 Claude 가 읽을 글로, 대시보드가 읽을 JSON 으로 바꾼다
const { isUnsafeText } = require("./files");

const COVERAGE_LABEL = {
  complete: "빠진 것 없음",
  truncated: "목록 잘림",
  partial: "빠졌을 수 있음",
};

function makeSummaryLine(result) {
  const changed = `바뀐 파일 ${result.changed}개 중 추적한 것 ${result.tracked}개`;
  const affected = `영향 ${result.total}개 (테스트 ${result.tests}개)`;
  const label = COVERAGE_LABEL[result.coverage];
  return `${changed} → ${affected} · ${result.hops.length}단계 · ${label}`;
}

function makePageLine(result) {
  const shownCount = result.files.filter((file) => !file.test).length;
  const first = result.offset + 1;
  const last = result.offset + shownCount;
  const next = result.cursor === null ? "마지막 묶음이다" : `다음 묶음: --cursor ${result.cursor}`;
  return `테스트가 아닌 파일 ${result.others}개 중 ${first}~${last}번째만 실었다(테스트는 따로 싣는다). ${next}`;
}

function makeHopTable(hops) {
  return [
    "| 홉 | 파일 | 테스트 | 누적 |",
    "| --- | --- | --- | --- |",
    ...hops.map((row) => `| ${row.hop} | ${row.files} | ${row.tests} | ${row.total} |`),
  ];
}

function makeFileLine(file) {
  const mark = file.test ? " (테스트)" : "";
  return `- ${file.hop}홉 ${file.path}${mark}`;
}

function makeUnresolvedLine(item) {
  const from = isUnsafeText(item.from) ? "(이름을 싣지 않은 파일)" : item.from;
  const spec = isUnsafeText(item.spec) ? "(싣지 않은 문자열)" : JSON.stringify(item.spec);
  return `- ${from} → ${spec}`;
}

// 첫 줄은 shared/lib.sh 가, 둘째 줄(상태)은 일꾼 Claude 가 읽고 할 일을 정하므로 자리와 글자를 바꾸지 않는다
function formatImpact(result) {
  const lines = [makeSummaryLine(result), `상태: ${result.coverage}`];
  if (result.reasons.length > 0) {
    lines.push(`빠진 파일이 있을 수 있다: ${result.reasons.join(", ")}.`);
  }
  if (result.cursor !== null || result.offset > 0) {
    lines.push(makePageLine(result));
  }
  if (result.testsShown < result.tests) {
    lines.push(
      `테스트 ${result.tests}개 중 가까운 ${result.testsShown}개만 실었다. 나머지는 싣지 않는다.`,
    );
  }

  if (result.hops.length > 0) {
    lines.push(...makeHopTable(result.hops));
    lines.push(...result.files.map(makeFileLine));
  }

  if (result.unresolvedCount > 0) {
    lines.push("못 찾은 길:");
    lines.push(...result.unresolved.map(makeUnresolvedLine));
    const cutCount = result.unresolvedCount - result.unresolved.length;
    if (cutCount > 0) {
      lines.push(`- 그 밖에 ${cutCount}건`);
    }
  }

  lines.push(
    "테스트 표시는 파일 이름으로 고른 것이다. import 로 이어지지 않는 연결(문자열 경로, 설정 파일, 다른 언어)은 이 목록에 없다.",
  );
  lines.push(
    `훑은 파일 ${result.scanned}개, 간선 ${result.edges}개, typescript ${result.tsVersion}`,
  );
  return lines.join("\n") + "\n";
}

function makeImpactJson(result) {
  const safeUnresolved = result.unresolved.filter(
    (item) => !isUnsafeText(item.from) && !isUnsafeText(item.spec),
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

module.exports = { formatImpact, makeImpactJson };
