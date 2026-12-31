import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import type { TargetHref } from "@/features/logs/utils/log-target";
import { expect, test } from "vitest";

import { parseRunTarget, parseTargetKey, getTargetHref, getTargetKey, getTargetLabel } from "./log-target";

test("실행 이름에서 대상을 읽는다", (): void => {
  expect(parseRunTarget("claude-work code issue #9")).toEqual({ kind: "issue", number: 9 });
  expect(parseRunTarget("claude-test PR #10")).toEqual({ kind: "pr", number: 10 });
  expect(parseRunTarget("claude-workspace demo/mxx23uho")).toEqual({
    kind: "workspace",
    name: "demo",
    thread: "mxx23uho",
  });
  expect(parseRunTarget("claude-workspace demo")).toEqual({
    kind: "workspace",
    name: "demo",
    thread: null,
  });
  expect(parseRunTarget("claude-dispatch")).toBeNull();
});

test("대상 키를 만들고 다시 읽는다", (): void => {
  expect(getTargetKey({ kind: "issue", number: 9 })).toBe("issue#9");
  expect(getTargetKey({ kind: "workspace", name: "demo", thread: "t" })).toBe("workspace:demo");
  expect(parseTargetKey("pr#10")).toEqual({ kind: "pr", number: 10 });
  expect(parseTargetKey("workspace:demo")).toEqual({
    kind: "workspace",
    name: "demo",
    thread: null,
  });
  expect(parseTargetKey("nope")).toBeNull();
  expect(parseTargetKey(null)).toBeNull();
  expect(getTargetLabel({ kind: "issue", number: 9 })).toBe("이슈 #9");
  expect(getTargetLabel({ kind: "pr", number: 10 })).toBe("PR #10");
});

test("새 이슈 대화는 그 대화 화면으로, 예전 대화로 작업은 GitHub 의 기록으로 보낸다", (): void => {
  const draft: LogRowTarget | null = parseRunTarget("claude-workspace _issue-draft/mxx23uho");
  expect(draft === null ? null : getTargetHref(draft)).toEqual({
    isInApp: true,
    to: "/issues/new?thread=mxx23uho",
  });
  const old: TargetHref = getTargetHref({ kind: "workspace", name: "demo", thread: "mxx23uho" });
  expect(old.isInApp).toBe(false);
  expect(old.to).toMatch(/\/tree\/claude-workspace\/threads\/demo$/);
});
