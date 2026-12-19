import { describe, expect, it } from "vitest";

import { githubTokenUrl, looksLikeAnthropicKey, looksLikeGithubToken } from "./key-links";

describe("githubTokenUrl", () => {
  it("소유자와 권한을 채운다", () => {
    const url: URL = new URL(githubTokenUrl("acme/app"));
    expect(url.pathname).toBe("/settings/personal-access-tokens/new");
    expect(url.searchParams.get("target_name")).toBe("acme");
    expect(url.searchParams.get("issues")).toBe("write");
    expect(url.searchParams.get("secrets")).toBe("read");
    expect((url.searchParams.get("name") ?? "").length).toBeLessThanOrEqual(40);
  });
});

describe("모양 확인", () => {
  it("앞뒤 공백은 봐주고 접두어를 본다", () => {
    expect(looksLikeGithubToken(" github_pat_abc\n")).toBe(true);
    expect(looksLikeGithubToken("sk-ant-abc")).toBe(false);
    expect(looksLikeAnthropicKey("sk-ant-api03-x")).toBe(true);
    expect(looksLikeAnthropicKey("ghp_x")).toBe(false);
  });
});
