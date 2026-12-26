import type { CatalogFile } from "@/features/tests/utils/test-catalog";

export interface CatalogGroup {
  readonly title: string;
  readonly heading: string;
  readonly hint: string | null;
  readonly hasCaptureLink: boolean;
  readonly files: readonly CatalogFile[];
}
