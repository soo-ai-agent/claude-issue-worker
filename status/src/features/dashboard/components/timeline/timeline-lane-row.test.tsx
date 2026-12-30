import { renderToString } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { expect, test } from "vitest";

import { TimelineLaneRow } from "./timeline-lane-row";
import { Actor, Progress, Stage, type TimelineLane } from "@/features/dashboard/types";

const TIME = "2026-12-29T12:30:00Z";
const HOUR_MS = 60 * 60 * 1000;

const LANE: TimelineLane = {
  key: "#5",
  card: {
    issue: {
      number: 5,
      title: "배송비 넣기",
      state: "open",
      created_at: TIME,
      updated_at: TIME,
      html_url: "",
      body: "",
      labels: [],
    },
    pullRequest: null,
    state: { progress: Progress.WAITING, stage: Stage.QUEUE },
  },
  events: [
    {
      time: TIME,
      numberText: "#5",
      isPullRequest: false,
      actor: Actor.PERSON,
      text: "이슈를 맡김",
      url: "",
    },
  ],
};

// 주소 하나에서 이슈 #5 의 줄을 그린다
function renderLane(path: string): string {
  const start = Date.parse(TIME);
  const row = (
    <TimelineLaneRow
      lane={LANE}
      axis={{ startTime: start, unitLength: HOUR_MS, columnCount: 2 }}
      now={start}
      minMarkerGapMs={0}
    />
  );
  return renderToString(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/timeline" element={row} />
        <Route path="/issues/:issueNumber/timeline" element={row} />
      </Routes>
    </MemoryRouter>,
  );
}

test("이슈 이름은 그 이슈 화면으로 가는 링크이고, 이미 그 이슈 화면이면 글자만 그린다", () => {
  expect(renderLane("/timeline")).toContain('href="/issues/5/overview"');
  expect(renderLane("/issues/6/timeline")).toContain('href="/issues/5/overview"');

  const openIssue = renderLane("/issues/5/timeline");
  expect(openIssue).not.toContain('href="/issues/5/overview"');
  expect(openIssue).toContain("배송비 넣기");
  // 이슈 화면은 띠가 단계를 말하므로 단계 배지는 다른 화면에서만 그린다
  expect(openIssue).not.toContain("시작 전");
  expect(renderLane("/timeline")).toContain("시작 전");
});
