import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { type InstallCheck, installCheckOptions } from "@/lib/github/setup";
import { InstallCard } from "@/pages/settings/install-card";
import type { Workflow } from "@/types/github";

function makeWorkflow(file: string, state: string): Workflow {
  return { id: 1, name: file, path: `.github/workflows/${file}`, state } as Workflow;
}

const REQUIRED_WORKFLOWS = [
  makeWorkflow("claude-dispatch.yml", "active"),
  makeWorkflow("claude-work.yml", "active"),
  makeWorkflow("claude-review.yml", "active"),
];

function renderHtml(install: Partial<InstallCheck>): string {
  const client = new QueryClient();
  client.setQueryData(installCheckOptions().queryKey, {
    workflows: REQUIRED_WORKFLOWS,
    hasSettings: true,
    hasLabel: true,
    hasSecret: true,
    ...install,
  });
  const html = renderToString(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <InstallCard />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return html.replace(/<!--.*?-->/g, "");
}

describe("InstallCard", () => {
  it("자동화를 돌리는 파일의 상태에 따라 버튼을 바꾸고, 없는 파일은 넣을 파일로 잇는다", () => {
    expect(renderHtml({})).toContain(">지금 한 번 돌리기</button>");
    expect(renderHtml({})).not.toContain("workflows/claude-dispatch.yml");

    const off = [makeWorkflow("claude-dispatch.yml", "disabled_manually")];
    expect(renderHtml({ workflows: off })).toContain('data-variant="primary">자동화 켜기</button>');

    const missing = renderHtml({
      workflows: [makeWorkflow("claude-work.yml", "disabled_manually")],
    });
    expect(missing).toContain('disabled="">지금 한 번 돌리기</button>');
    expect(missing).toContain("자동화를 돌리는 파일이 아직 없어요.");
    expect(missing).toContain("/blob/main/template/.github/workflows/claude-dispatch.yml");
    expect(missing).toContain("/actions/workflows/claude-work.yml");
  });
});
