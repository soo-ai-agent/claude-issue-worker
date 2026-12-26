import type { JSX } from "react";

import { PathItem } from "@/features/impact/components/path-item";
import type { ImpactHop } from "@/features/impact/types/impact-hop";
import type { SpreadFile } from "@/features/impact/types/spread-file";
import { listedFilesOf } from "@/features/impact/utils/ring-view";
import sectionStyles from "./impact-section.module.css";

interface HopListProps {
  readonly hop: ImpactHop;
  readonly files: readonly SpreadFile[];
  readonly knownPaths: ReadonlySet<string>;
  readonly hrefOf: (path: string) => string;
}

/** 한 단계에서 영향 받는 파일의 목록입니다. 눌러서 그 파일을 열 수 있어요. */
export function HopList({hop, files, knownPaths, hrefOf}: HopListProps): JSX.Element {
  const shown: readonly SpreadFile[] = listedFilesOf(files);
  return (
    <details className={sectionStyles.fold} open={hop.hop === 1 && files.length <= 30}>
      <summary>
        <span className="data">{hop.hop}</span>단계 · 파일 <span className="data">{hop.files}</span>개
        {hop.tests > 0 ? <> · 그중 테스트 <span className="data">{hop.tests}</span>개</> : <></>}
      </summary>
      <ul className={sectionStyles.paths}>
        {shown.map((file: SpreadFile): JSX.Element => (
          <li key={file.path}>
            <PathItem path={file.path} knownPaths={knownPaths} hrefOf={hrefOf} />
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
