import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { settingsFileOptions } from "@/lib/github/settings";
import { SecretState, type InstallCheck, installCheckOptions } from "@/lib/github/setup";
import { InstallCard } from "@/pages/settings/install-card";
import type { Workflow } from "@/types/github";

function makeWorkflow(file: string, state: string): Workflow {
  return { id: 1, name: file, path: `.github/workflows/${file}`, state } as Workflow;
}

const REQUIRED_WORKFLOWS: Workflow[] = [makeWorkflow("claude-dispatch.yml", "active"), makeWorkflow("claude-work.yml", "active"), makeWorkflow("claude-review.yml", "active")];

const TESTER_ON: Workflow = makeWorkflow("claude-test.yml", "active");

function renderHtml(install: Partial<InstallCheck>, values?: Record<string, string>): string {
  const client: QueryClient = new QueryClient();
  client.setQueryData(installCheckOptions().queryKey, {
    workflows: REQUIRED_WORKFLOWS,
    hasSettings: true,
    hasLabel: true,
    secret: SecretState.FOUND,
    ...install,
  });
  if (values !== undefined) {
    client.setQueryData(settingsFileOptions().queryKey, { text: "", values });
  }
  return renderToString(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <InstallCard />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("InstallCard", (): void => {
  it("테스터가 켜져 있는데 설정이 비어 있으면 준비됐다고 하지 않고 채우는 길을 보여 준다", (): void => {
    const workflows: Workflow[] = [...REQUIRED_WORKFLOWS, TESTER_ON];
    const empty: string = renderHtml({ workflows }, { CLAUDE_TEST_COMMAND: "npm test" });
    expect(empty).toContain("테스트 경로 비어 있음");
    expect(empty).toContain("테스터 설정을 채워 주세요");
    expect(empty).toContain('href="/tests/settings"');
    expect(empty).not.toContain("엔진이 돌 준비가 됐어요");

    const filled = { CLAUDE_TEST_COMMAND: "npm test", CLAUDE_TEST_PATHS: "*.test.ts" };
    expect(renderHtml({ workflows }, filled)).toContain("엔진이 돌 준비가 됐어요");
    expect(renderHtml({ workflows })).toContain("엔진이 돌 준비가 됐어요");
    expect(renderHtml({}, {})).toContain("엔진이 돌 준비가 됐어요");
    expect(renderHtml({ workflows, secret: SecretState.MISSING }, {})).toContain("로그인 키를 확인해 주세요");
    expect(renderHtml({ workflows, secret: SecretState.UNREADABLE }, {})).toContain("테스터 설정을 채워 주세요");
  });

  it("자동화를 돌리는 파일의 상태에 따라 버튼을 바꾸고, 없는 파일은 넣을 파일로 잇는다", (): void => {
    expect(renderHtml({})).toContain(">지금 한 번 돌리기</button>");
    expect(renderHtml({})).not.toContain("workflows/claude-dispatch.yml");

    const off: Workflow[] = [makeWorkflow("claude-dispatch.yml", "disabled_manually")];
    expect(renderHtml({ workflows: off })).toContain('data-variant="primary">자동화 켜기</button>');

    const missing: string = renderHtml({
      workflows: [makeWorkflow("claude-work.yml", "disabled_manually")],
    });
    expect(missing).toContain('disabled="">지금 한 번 돌리기</button>');
    expect(missing).toContain("자동화를 돌리는 파일(claude-dispatch.yml)이 아직 없어요.");
    expect(missing).toContain("/blob/main/dispatch/template/.github/workflows/claude-dispatch.yml");
    expect(missing).toContain("/blob/main/workspace/template/.github/workflows/claude-workspace.yml");
    expect(missing).toContain("/actions/workflows/claude-work.yml");
  });
});
