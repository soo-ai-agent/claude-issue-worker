import type { UseMutationResult } from "@tanstack/react-query";
import { useState } from "react";

import { useExportBundle } from "@/features/settings/hooks/use-export-bundle";
import { useImportBundle } from "@/features/settings/hooks/use-import-bundle";
import { checkBundle } from "@/features/settings/utils/bundle-check";
import type { Bundle } from "@/lib/github/setup";

export interface BundleCardView {
  readonly isExporting: boolean;
  readonly exportError: Error | null;
  // 설정을 읽어 묶는다. onExported 는 다 읽은 묶음을 받는다
  readonly exportSettings: (onExported: (bundle: Bundle) => void) => void;
  readonly readFile: (file: File) => Promise<void>;
  // 고른 파일을 가져올 수 없는 까닭
  readonly readProblem: string | null;
  // 가져올지 묻고 있는 묶음
  readonly pendingBundle: Bundle | null;
  readonly cancelImport: () => void;
  readonly confirmImport: () => void;
  readonly isImporting: boolean;
  readonly importError: Error | null;
  // 가져온 뒤 알릴 글. 가져온 적이 없으면 null
  readonly importedText: string | null;
}

/** 설정과 MCP 서버 목록을 파일로 내보내고, 고른 파일을 검사해 가져옵니다. */
export function useBundleCard(): BundleCardView {
  const [pendingBundle, setPendingBundle] = useState<Bundle | null>(null);
  const [readProblem, setReadProblem] = useState<string | null>(null);
  const importing: UseMutationResult<readonly string[], Error, Bundle> = useImportBundle();
  const exporting: UseMutationResult<Bundle, Error, void> = useExportBundle();

  function exportSettings(onExported: (bundle: Bundle) => void): void {
    exporting.mutate(undefined, { onSuccess: onExported });
  }

  async function readFile(file: File): Promise<void> {
    try {
      const bundle: Bundle = JSON.parse(await file.text());
      const problem: string | null = checkBundle(bundle);
      setReadProblem(problem);
      setPendingBundle(problem === null ? bundle : null);
    } catch {
      setReadProblem("파일을 읽지 못했어요. 이 화면에서 내려받은 .json 파일인지 확인해 주세요.");
    }
  }

  function cancelImport(): void {
    setPendingBundle(null);
  }

  function confirmImport(): void {
    if (pendingBundle !== null) {
      importing.mutate(pendingBundle, { onSettled: cancelImport });
    }
  }

  let importedText: string | null = null;
  if (importing.isSuccess) {
    importedText = importing.data.length > 0 ? "가져온 설정을 커밋했어요." : "지금 설정과 같아서 바꾼 것이 없어요.";
  }

  return {
    isExporting: exporting.isPending,
    exportError: exporting.error,
    exportSettings: exportSettings,
    readFile: readFile,
    readProblem: readProblem,
    pendingBundle: pendingBundle,
    cancelImport: cancelImport,
    confirmImport: confirmImport,
    isImporting: importing.isPending,
    importError: importing.error,
    importedText: importedText,
  };
}
