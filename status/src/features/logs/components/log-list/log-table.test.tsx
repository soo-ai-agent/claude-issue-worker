import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, test } from "vitest";

import { LogTable } from "./log-table";
import { RoleKey } from "@/config/engine";
import type { LogRow } from "@/features/logs/types";

const ROW: LogRow = {
  key: "work/7-1",
  runId: 7,
  role: RoleKey.WORK,
  files: [{ role: RoleKey.WORK, runId: 7, attempt: 1, hasJsonl: false, logBytes: 10 }],
  run: null,
  isLatestAttempt: true,
  isPeriodic: false,
  started: "2026-01-01T00:00:00Z",
  state: { status: "completed", conclusion: "success" },
  target: null,
  issue: null,
};

test("로그 링크는 지금 거른 조건을 주소의 back 에 싣는다", (): void => {
  const item = { row: ROW, issueTitle: "", periodicIssues: [], results: [] };
  const html: string = renderToString(
    <MemoryRouter initialEntries={["/logs?target=issue%2317"]}>
      <LogTable days={[{ label: "오늘", items: [item] }]} isCut={false} unreadCount={0} emptyText="" isChanging={false} onChangeRun={(): void => {}} onReadMore={(): void => {}} />
    </MemoryRouter>,
  );
  // pages/logs/viewer.test.tsx 가 같은 주소를 읽는다
  expect(html).toContain('href="/logs/work/7-1?back=%3Ftarget%3Dissue%252317"');
});
