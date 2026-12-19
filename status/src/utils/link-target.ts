import { REPOSITORY } from "@/config/dashboard";

function resolve(href: string, base: string): URL | null {
  try {
    return new URL(href, base);
  } catch {
    // http://[bad 처럼 걸러 내기를 지나도 주소로 읽을 수 없는 글
    return null;
  }
}

/**
 * 링크를 열 주소입니다. 대시보드를 떠나지 않게 새 탭으로 엽니다.
 * `src/a.ts` 같은 상대 링크는 저장소 파일로 잇고, `#각주` 같은 문서 안 링크는 해시 라우터를 건드리므로 열지 않습니다.
 */
export function linkTarget(href: string): string | null {
  if (href.startsWith("#")) {
    return null;
  }
  const url: URL | null = resolve(href, `https://github.com/${REPOSITORY}/blob/HEAD/`);
  return url !== null && (url.protocol === "https:" || url.protocol === "http:") ? url.href : null;
}

/**
 * 그림을 받아도 되는 주소입니다. 남이 쓴 글의 그림이 아무 서버에서나 받히면 보는 사람의 IP 가 새므로 GitHub 에 올린 그림만 받습니다.
 * index.html 의 CSP img-src 와 같은 곳입니다.
 */
export function imageSource(src: string): string | null {
  const url: URL | null = resolve(src, `https://github.com/${REPOSITORY}/raw/HEAD/`);
  if (url === null || url.protocol !== "https:") {
    return null;
  }
  const isGitHub: boolean = url.hostname === "github.com" || url.hostname.endsWith(".githubusercontent.com");
  return isGitHub ? url.href : null;
}
