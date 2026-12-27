// 마크다운에 적힌 링크와 그림의 주소를 GitHub 주소로 바꾸고, 열면 안 되는 주소는 null 로 거른다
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
  const url = readUrl(href, `https://github.com/${REPOSITORY}/blob/HEAD/`);
  if (url === null) {
    return null;
  }
  const isWebPage = url.protocol === "https:" || url.protocol === "http:";
  return isWebPage ? url.href : null;
}

// 남이 쓴 글의 그림을 아무 서버에서나 받으면 보는 사람의 IP 가 새므로 GitHub 그림만 받는다
export function findImageUrl(src: string): string | null {
  const url = readUrl(src, `https://github.com/${REPOSITORY}/raw/HEAD/`);
  if (url === null || url.protocol !== "https:") {
    return null;
  }
  const isGitHub = url.hostname === "github.com" || url.hostname.endsWith(".githubusercontent.com");
  return isGitHub ? url.href : null;
}
