import type { JSX } from "react";

import { Button } from "@/components/ui/button";
import type { FileAddress } from "@/features/editor/hooks/use-file-address";
import { CodeView } from "@/features/editor/types/code-view";
import type { OpenFile } from "@/features/editor/types/open-file";
import styles from "./files.module.css";

const VIEW_LABEL: Record<CodeView, string> = {
  [CodeView.CODE]: "코드",
  [CodeView.DIFF]: "바뀐 곳",
  [CodeView.IMPACT]: "영향 범위",
};

interface ViewSwitchProps {
  readonly file: Extract<OpenFile, { readonly kind: "file" }>;
  readonly address: FileAddress;
}

/** 고른 파일을 보는 방식(코드, 바뀐 곳, 영향 범위)을 고릅니다. */
export function ViewSwitch({file, address}: ViewSwitchProps): JSX.Element {
  return (
    <div className={styles.views} role="group" aria-label="보는 방식">
      {Object.values(CodeView).map((option: CodeView): JSX.Element => (
        <Button
          key={option}
          aria-pressed={file.view === option}
          disabled={!file.canUse[option]}
          onClick={(): void => address.open(file.entry.path, option, option === CodeView.IMPACT && address.isAll)}
        >
          {VIEW_LABEL[option]}
        </Button>
      ))}
    </div>
  );
}
