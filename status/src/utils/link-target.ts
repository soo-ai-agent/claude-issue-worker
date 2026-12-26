import { REPOSITORY } from "@/config/dashboard";

function readUrl(href: string, base: string): URL | null {
  try {
    return new URL(href, base);
  } catch {
    return null;
  }
}

export function findLinkUrl(href: string): string | null {
  if (href.startsWith("#")) {
    return null;
  }
  const url: URL | null = readUrl(href, `https://github.com/${REPOSITORY}/blob/HEAD/`);
  if (url === null) {
    return null;
  }
  const isWebPage: boolean = url.protocol === "https:" || url.protocol === "http:";
  return isWebPage ? url.href : null;
}

// 남이 쓴 글의 그림을 아무 서버에서나 받으면 보는 사람의 IP 가 새므로 GitHub 그림만 받는다
export function findImageUrl(src: string): string | null {
  const url: URL | null = readUrl(src, `https://github.com/${REPOSITORY}/raw/HEAD/`);
  if (url === null || url.protocol !== "https:") {
    return null;
  }
  const isGitHub: boolean = url.hostname === "github.com" || url.hostname.endsWith(".githubusercontent.com");
  return isGitHub ? url.href : null;
}
