import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";

import { LogTable } from "./log-table";
import { RoleKey } from "@/config/engine";
import type { LogRow } from "@/features/logs/types";

// 시각, 상태, 대상을 모르는 줄. 로그 링크만 그려진다
const ROW: LogRow = {
  key: "work/7-1",
  runId: 7,
  role: RoleKey.WORK,
  files: [{ role: RoleKey.WORK, runId: 7, attempt: 1, hasJsonl: false, logBytes: 10 }],
  run: null,
  isLatestAttempt: true,
  isPeriodic: false,
  started: null,
  state: null,
  target: null,
  issue: null,
};

test("로그 링크는 지금 거른 조건을 주소의 back 에 싣는다", () => {
  const item = { row: ROW, issueTitle: undefined, periodicIssues: [], results: [] };
  const html = renderToString(
    <MemoryRouter initialEntries={["/logs?target=issue%2317"]}>
      <LogTable
        days={[{ label: "오늘", items: [item] }]}
        isCut={false}
        unreadCount={0}
        emptyText=""
        isChanging={false}
        onChangeRun={() => {}}
        onReadMore={() => {}}
      />
    </MemoryRouter>,
  );
  // 로그 화면(pages/logs/viewer.test.tsx)이 이 주소를 읽어 /logs?target=issue%2317 로 돌아간다
  expect(html).toContain('href="/logs/work/7-1?back=%3Ftarget%3Dissue%252317"');
});
