import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { settingsFileOptions } from "@/lib/github/settings";
import { SettingsLayout } from "@/pages/settings/settings-layout";

const FILE_LINK = 'href="/files?path=.github%2Fclaude.yml"';
const SAMPLE_LINK = "/blob/main/template/.github/claude.yml";

function renderHtml(text?: string): string {
  const client = new QueryClient();
  if (text !== undefined) {
    client.setQueryData(settingsFileOptions().queryKey, { text, values: {} });
  }
  return renderToString(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <SettingsLayout />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("SettingsLayout", () => {
  it("설정 파일이 없으면 열지 못하는 「파일」 화면 대신 본보기 파일로 잇는다", () => {
    const missing = renderHtml("");
    expect(missing).not.toContain(FILE_LINK);
    expect(missing).toContain(SAMPLE_LINK);

    const present = renderHtml('CLAUDE_MODEL: "opus"\n');
    expect(present).toContain(FILE_LINK);
    expect(present).not.toContain(SAMPLE_LINK);
    expect(renderHtml()).toContain(FILE_LINK);
  });
});
