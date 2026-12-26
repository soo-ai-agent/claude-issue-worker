import type { JSX } from "react";
import { Link } from "react-router-dom";

export function PathItem({path, knownPaths, hrefOf}: { path: string; knownPaths: ReadonlySet<string>; hrefOf: (path: string) => string }): JSX.Element {
  return knownPaths.has(path) ? <Link to={hrefOf(path)}><code>{path}</code></Link> : <code>{path}</code>;
}
