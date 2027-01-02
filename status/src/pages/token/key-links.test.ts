import { describe, expect, it } from "vitest";

import { getGithubTokenUrl, hasGithubTokenShape } from "./key-links";

describe("getGithubTokenUrl", (): void => {
  it("소유자와 권한을 채운다", (): void => {
    const url: URL = new URL(getGithubTokenUrl("acme/app"));
    expect(url.pathname).toBe("/settings/personal-access-tokens/new");
    expect(url.searchParams.get("target_name")).toBe("acme");
    expect(url.searchParams.get("issues")).toBe("write");
    expect(url.searchParams.get("secrets")).toBe("read");
    expect((url.searchParams.get("name") ?? "").length).toBeLessThanOrEqual(40);
  });
});

describe("모양 확인", (): void => {
  it("앞뒤 공백은 봐주고 접두어를 본다", (): void => {
    expect(hasGithubTokenShape(" github_pat_abc\n")).toBe(true);
    expect(hasGithubTokenShape("sk-ant-abc")).toBe(false);
  });
});
