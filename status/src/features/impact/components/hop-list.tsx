import type { JSX } from "react";

import { PathItem } from "@/features/impact/components/path-item";
import type { ImpactHop } from "@/features/impact/types/impact-hop";
import type { SpreadFile } from "@/features/impact/types/spread-file";
import { cutFileList } from "@/features/impact/utils/ring-view";
import sectionStyles from "./impact-section.module.css";

const OPEN_FILE_LIMIT: number = 30;

interface HopListProps {
  readonly hop: ImpactHop;
  readonly files: readonly SpreadFile[];
  readonly knownPaths: ReadonlySet<string>;
  readonly getHref: (path: string) => string;
}

export function HopList({hop, files, knownPaths, getHref}: HopListProps): JSX.Element {
  const shown: readonly SpreadFile[] = cutFileList(files);
  return (
    <details className={sectionStyles.fold} open={hop.hop === 1 && files.length <= OPEN_FILE_LIMIT}>
      <summary>
        <span className="data">{hop.hop}</span>단계 · 파일 <span className="data">{hop.files}</span>개
        {hop.tests > 0 ? <> · 그중 테스트 <span className="data">{hop.tests}</span>개</> : <></>}
      </summary>
      <ul className={sectionStyles.paths}>
        {shown.map((file: SpreadFile): JSX.Element => (
          <li key={file.path}>
            <PathItem path={file.path} knownPaths={knownPaths} getHref={getHref} />
            {file.test ? <span className={sectionStyles.test}>테스트</span> : <></>}
          </li>
        ))}
      </ul>
      {files.length > shown.length
        ? <p className={sectionStyles.rest}>파일이 많아 처음 <span className="data">{shown.length}</span>개만 실었어요. 나머지 <span className="data">{files.length - shown.length}</span>개는 싣지 않았어요.</p>
        : <></>}
    </details>
  );
}
