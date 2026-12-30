import { Link } from "react-router-dom";

interface PathItemProps {
  path: string;
  knownPaths: Set<string>;
  getHref: (path: string) => string;
}

export function PathItem({ path, knownPaths, getHref }: PathItemProps) {
  if (!knownPaths.has(path)) {
    return <code>{path}</code>;
  }
  return (
    <Link to={getHref(path)}>
      <code>{path}</code>
    </Link>
  );
}
