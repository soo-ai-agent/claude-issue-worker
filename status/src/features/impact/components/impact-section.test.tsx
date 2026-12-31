import type { Impact } from "@/features/impact/types/impact";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { testQueryKeys } from "@/lib/github/tests";
import { ImpactSection } from "@/features/impact/components/impact-section";
import { parseImpact } from "@/features/impact/utils/impact";

const HEAD: string = "a".repeat(40);

const readImpact = (value: unknown): Impact | null => parseImpact(JSON.stringify(value));

function json(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    version: 1,
    sha: HEAD,
    changed: 4,
    tracked: 2,
    total: 2,
    tests: 1,
    hops: [{ hop: 1, files: 2, tests: 1, total: 2 }],
    files: [
      { path: "src/a.ts", hop: 1, test: false },
      { path: "src/a.test.ts", hop: 1, test: true },
    ],
    coverage: "complete",
    reasons: [],
    unresolved: [],
    unresolvedCount: 0,
    ...over,
  };
}

function renderText(value: Record<string, unknown> | null, isOpen: boolean = true): string {
  const client: QueryClient = new QueryClient();
  client.setQueryData(testQueryKeys.impact(6), value === null ? null : readImpact(value));
  const html: string = renderToString(
    <QueryClientProvider client={client}>
      <ImpactSection pr={6} headSha={HEAD} isOpen={isOpen} />
    </QueryClientProvider>,
  );
  return html
    .replace(/<!--.*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");
}

describe("ImpactSection", (): void => {
  it("이전 커밋 기준이면 알리고, 닫힌 PR 에서는 테스터가 다시 돈다고 말하지 않는다", (): void => {
    const old: Record<string, unknown> = json({ sha: "b".repeat(40) });
    expect(renderText(json())).not.toContain("이전 커밋");
    expect(renderText(old)).toContain("이전 커밋 bbbbbbb 기준이에요. 테스터가 다시 돌면 새로 계산돼요.");
    expect(renderText(old, false)).toContain("이전 커밋 bbbbbbb 기준이에요.");
    expect(renderText(old, false)).not.toContain("다시 돌면");
    expect(renderText(null)).toContain("테스터가 아직 돌지 않았어요.");
    expect(renderText(null, false)).toContain("테스터가 돌지 않았어요.");
  });

  it("풀지 못한 import 의 건수를 두 번 말하지 않는다", (): void => {
    const text: string = renderText(
      json({
        coverage: "partial",
        reasons: ["풀지 못한 import 2건"],
        unresolved: [{ from: "src/b.ts", spec: "@x/y" }],
        unresolvedCount: 2,
      }),
    );
    expect(text.split("풀지 못한 import").length - 1).toBe(1);
    expect(text).toContain("어떤 import 인지 보기");
    expect(text).toContain("나머지 1 건은 싣지 않았어요.");
  });

  it("영향이 0개면 단계 수를 적지 않는다", (): void => {
    const text: string = renderText(json({ total: 0, tests: 0, hops: [], files: [] }));
    expect(text).toContain("고친 파일을 가져다 쓰는 파일이 없어요.");
    expect(text).not.toContain("단계");
  });

  it("1단계만 펼치고, 1단계도 파일이 30개를 넘으면 접는다", (): void => {
    const files = (count: number): Record<string, unknown>[] =>
      Array.from({ length: count }, (_: unknown, index: number) => ({
        path: `src/${index}.ts`,
        hop: 1,
        test: false,
      }));
    const html = (count: number): string => {
      const client: QueryClient = new QueryClient();
      client.setQueryData(
        testQueryKeys.impact(6),
        readImpact(
          json({
            total: count,
            hops: [{ hop: 1, files: count, tests: 0, total: count }],
            files: files(count),
          }),
        ),
      );
      return renderToString(
        <QueryClientProvider client={client}>
          <ImpactSection pr={6} headSha={HEAD} isOpen />
        </QueryClientProvider>,
      );
    };
    expect(html(30)).toMatch(/<details[^>]* open=""/);
    expect(html(31)).not.toMatch(/<details[^>]* open=""/);
  });
});
