import { type ChangeEvent, type JSX, type RefObject, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Section } from "@/components/ui/section";
import { type BundleCardView, useBundleCard } from "@/features/settings/hooks/use-bundle-card";
import type { Bundle } from "@/lib/github/setup";
import styles from "./settings.module.css";

/** 내려받는 동안만 있는 파일입니다. */
interface DownloadFile {
  readonly url: string;
  readonly name: string;
}

/** 설정과 MCP 서버 목록을 파일로 내려받고, 다른 저장소에서 내려받은 파일을 가져옵니다. */
export function BundleCard(): JSX.Element {
  const card: BundleCardView = useBundleCard();
  const [file, setFile] = useState<DownloadFile | null>(null);
  const linkRef: RefObject<HTMLAnchorElement | null> = useRef<HTMLAnchorElement>(null);

  function download(bundle: Bundle): void {
    const url: string = URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" }));
    // 브라우저는 download 속성이 있는 링크를 눌러야 파일로 받는다(React 밖의 것과 맞추기).
    // 링크는 React 가 그리고, 그려진 뒤에 눌러야 해서 flushSync 로 바로 그린 다음 ref 로 누른다
    flushSync((): void => setFile({ url: url, name: `claude-config-${bundle.repository.replace("/", "-")}.json` }));
    linkRef.current?.click();
    // 바로 풀면 일부 브라우저가 받기를 취소한다
    setTimeout((): void => {
      URL.revokeObjectURL(url);
      setFile(null);
    }, 0);
  }

  function pickFile(event: ChangeEvent<HTMLInputElement>): void {
    const picked: File | null = event.target.files?.[0] ?? null;
    // 같은 파일을 다시 골라도 change 이벤트가 나게 비운다. 파일 칸은 React 가 값을 갖지 못해 이벤트의 칸을 바로 비운다
    event.target.value = "";
    if (picked !== null) {
      void card.readFile(picked);
    }
  }

  return (
    <Section
      title="설정 옮기기"
      description="설정과 MCP 서버 목록을 파일로 내려받아 다른 저장소에서 가져올 수 있어요."
    >
      <div className={styles.row}>
        <Button disabled={card.isExporting} onClick={(): void => card.exportSettings(download)}>설정 내려받기</Button>
        <label className="button">
          파일에서 가져오기
          <input className="sr-only" type="file" accept="application/json" onChange={pickFile} />
        </label>
        <span role="status" className={styles.done}>{card.importedText}</span>
      </div>
      {file === null ? null : <a ref={linkRef} href={file.url} download={file.name} hidden />}
      {card.readProblem === null ? null : <p className={styles.problem} role="alert">{card.readProblem}</p>}
      {card.exportError === null ? null : <QueryErrorNotice error={card.exportError} />}
      {card.importError === null ? null : <QueryErrorNotice error={card.importError} />}
      {card.pendingBundle === null
        ? null
        : (
          <ConfirmDialog
            title="이 설정을 가져올까요?"
            confirmLabel="가져오기"
            isPending={card.isImporting}
            onConfirm={card.confirmImport}
            onClose={card.cancelImport}
          >
            <p><span className="data">{card.pendingBundle.repository}</span> 에서 내려받은 설정이에요. 가져오면 지금 저장소의 설정 파일과 MCP 서버 목록을 덮어써요.</p>
          </ConfirmDialog>
        )}
    </Section>
  );
}
