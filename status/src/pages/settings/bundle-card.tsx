import { useMutation, useQueryClient, type QueryClient, type UseMutationResult } from "@tanstack/react-query";
import { type ChangeEvent, useRef, useState, type JSX, type RefObject } from "react";
import { flushSync } from "react-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Section } from "@/components/ui/section";
import styles from "@/features/settings/components/settings.module.css";
import { checkBundle } from "@/features/settings/utils/bundle-check";
import { settingsFileOptions } from "@/lib/github/settings";
import { type Bundle, getBundle, saveBundle, installCheckOptions, mcpServersOptions } from "@/lib/github/setup";
import baseStyles from "@/components/ui/base.module.css";

export function BundleCard(): JSX.Element {
  const queryClient: QueryClient = useQueryClient();
  const [downloadFile, setDownloadFile] = useState<{ url: string; name: string }>();
  const downloadLinkRef: RefObject<HTMLAnchorElement | null> = useRef<HTMLAnchorElement>(null);
  const [pickedBundle, setPickedBundle] = useState<Bundle>();
  const [readProblem, setReadProblem] = useState<string | null>(null);

  const exporting: UseMutationResult<Bundle, Error, void> = useMutation({ mutationFn: getBundle });
  const importing: UseMutationResult<string[], Error, Bundle> = useMutation({ mutationFn: saveBundle, onSettled: reloadImported });

  async function reloadImported(): Promise<void> {
    await queryClient.invalidateQueries({ queryKey: settingsFileOptions().queryKey });
    await queryClient.invalidateQueries({ queryKey: mcpServersOptions().queryKey });
    await queryClient.invalidateQueries({ queryKey: installCheckOptions().queryKey });
  }

  function download(bundle: Bundle): void {
    const text: string = JSON.stringify(bundle, null, 2);
    const url: string = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const name: string = `claude-config-${bundle.repository.replace("/", "-")}.json`;
    // 링크가 화면에 그려진 뒤에 눌러야 브라우저가 파일로 받는다
    flushSync((): void => setDownloadFile({ url, name }));
    downloadLinkRef.current?.click();
    // 주소를 바로 풀면 일부 브라우저가 받기를 취소한다
    setTimeout((): void => {
      URL.revokeObjectURL(url);
      setDownloadFile(undefined);
    }, 0);
  }

  function pickFile(event: ChangeEvent<HTMLInputElement>): void {
    const file: File | undefined = event.target.files?.[0];
    // 칸을 비워야 같은 파일을 다시 골라도 change 이벤트가 난다
    event.target.value = "";
    if (file !== undefined) {
      void readFile(file);
    }
  }

  async function readFile(file: File): Promise<void> {
    try {
      const bundle: Bundle = JSON.parse(await file.text());
      const problem: string | null = checkBundle(bundle);
      setReadProblem(problem);
      setPickedBundle(problem === null ? bundle : undefined);
    } catch {
      setReadProblem("파일을 읽지 못했어요. 이 화면에서 내려받은 .json 파일인지 확인해 주세요.");
    }
  }

  function closeConfirm(): void {
    setPickedBundle(undefined);
  }

  return (
    <Section title="설정 옮기기" description="설정과 MCP 서버 목록을 파일로 내려받아 다른 저장소에서 가져올 수 있어요.">
      <div className={styles.row}>
        <Button disabled={exporting.isPending} onClick={(): void => exporting.mutate(undefined, { onSuccess: download })}>
          설정 내려받기
        </Button>
        <label className={baseStyles.button} data-button="">
          파일에서 가져오기
          <input className={baseStyles.srOnly} type="file" accept="application/json" onChange={pickFile} />
        </label>
        <span role="status" className={styles.done}>
          {importing.isSuccess && getImportedText(importing.data)}
        </span>
      </div>
      {downloadFile !== undefined ? <a ref={downloadLinkRef} href={downloadFile.url} download={downloadFile.name} hidden /> : <></>}
      {readProblem !== null ? (
        <p className={styles.problem} role="alert">
          {readProblem}
        </p>
      ) : (
        <></>
      )}
      {exporting.isError ? <QueryErrorNotice error={exporting.error} /> : <></>}
      {importing.isError ? <QueryErrorNotice error={importing.error} /> : <></>}
      {pickedBundle !== undefined ? (
        <ConfirmDialog
          title="이 설정을 가져올까요?"
          confirmLabel="가져오기"
          isPending={importing.isPending}
          onConfirm={(): void => importing.mutate(pickedBundle, { onSettled: closeConfirm })}
          onClose={closeConfirm}
        >
          <p>
            <span className={baseStyles.data}>{pickedBundle.repository}</span> 에서 내려받은 설정이에요. 가져오면 지금 저장소의 설정 파일과 MCP 서버 목록을 덮어써요.
          </p>
        </ConfirmDialog>
      ) : (
        <></>
      )}
    </Section>
  );
}

function getImportedText(changedPaths: readonly string[]): string {
  if (changedPaths.length > 0) {
    return "가져온 설정을 커밋했어요.";
  }
  return "지금 설정과 같아서 바꾼 것이 없어요.";
}
