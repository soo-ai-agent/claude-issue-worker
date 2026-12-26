import type { UseMutationResult } from "@tanstack/react-query";
import { useState } from "react";

import { useExportBundle } from "@/features/settings/hooks/use-export-bundle";
import { useImportBundle } from "@/features/settings/hooks/use-import-bundle";
import { checkBundle } from "@/features/settings/utils/bundle-check";
import type { Bundle } from "@/lib/github/setup";

export interface BundleCardView {
  readonly isExporting: boolean;
  readonly exportError: Error | null;
  readonly exportSettings: (onExported: (bundle: Bundle) => void) => void;
  readonly readFile: (file: File) => Promise<void>;
  readonly readProblem: string | null;
  readonly pendingBundle: Bundle | null;
  readonly cancelImport: () => void;
  readonly confirmImport: () => void;
  readonly isImporting: boolean;
  readonly importError: Error | null;
  readonly importedText: string | null;
}

function makeImportedText(changedPaths: readonly string[] | undefined): string | null {
  if (changedPaths === undefined) {
    return null;
  }
  return changedPaths.length > 0 ? "가져온 설정을 커밋했어요." : "지금 설정과 같아서 바꾼 것이 없어요.";
}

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
    importedText: makeImportedText(importing.data),
  };
}
