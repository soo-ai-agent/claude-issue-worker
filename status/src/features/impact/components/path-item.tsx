import { Link } from "react-router-dom";

interface PathItemProps {
  path: string;
  knownPaths: Set<string>;
  getHref: (path: string) => string;
}

// 파일의 경로. 지금 코드에 있는 파일이면 누를 수 있다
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
