import type { JSX } from "react";
import { Link } from "react-router-dom";

export function PathItem({path, knownPaths, getHref}: { path: string; knownPaths: ReadonlySet<string>; getHref: (path: string) => string }): JSX.Element {
  return knownPaths.has(path) ? <Link to={getHref(path)}><code>{path}</code></Link> : <code>{path}</code>;
}
