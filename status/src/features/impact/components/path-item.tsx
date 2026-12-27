import { Link } from "react-router-dom";

export function PathItem({
  path,
  knownPaths,
  getHref,
}: {
  path: string;
  knownPaths: Set<string>;
  getHref: (path: string) => string;
}) {
  return knownPaths.has(path) ? (
    <Link to={getHref(path)}>
      <code>{path}</code>
    </Link>
  ) : (
    <code>{path}</code>
  );
}
