import type { JSX } from "react";
import { Link } from "react-router-dom";

/** 파일 경로 하나입니다. 이 커밋의 파일 목록에 있을 때만 링크로 그려요. */
export function PathItem({path, knownPaths, hrefOf}: { path: string; knownPaths: ReadonlySet<string>; hrefOf: (path: string) => string }): JSX.Element {
  return knownPaths.has(path) ? <Link to={hrefOf(path)}><code>{path}</code></Link> : <code>{path}</code>;
}
