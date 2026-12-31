import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";

import { RunBadge } from "./run-badge";

test("정상으로 끝난 실행은 「성공」이 아니라 「끝남」으로 적는다", (): void => {
  const finished: string = renderToString(<RunBadge run={{ status: "completed", conclusion: "success" }} />);
  expect(finished).toContain("끝남");
  expect(finished).not.toContain("성공");

  const failed: string = renderToString(<RunBadge run={{ status: "completed", conclusion: "failure" }} />);
  expect(failed).toContain("실패");

  const running: string = renderToString(<RunBadge run={{ status: "in_progress", conclusion: null }} />);
  expect(running).toContain("도는 중");
});
