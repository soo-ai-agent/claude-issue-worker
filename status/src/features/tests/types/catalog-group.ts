import type { CatalogFile } from "@/features/tests/utils/test-catalog";

export interface CatalogGroup {
  title: string;
  heading: string;
  hint: string | null;
  hasCaptureLink: boolean;
  files: CatalogFile[];
}
