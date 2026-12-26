import type { JSX } from "react";
import { Link } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { TESTS_PATH } from "@/config/paths";
import { CatalogFileCard } from "@/features/tests/components/catalog-file-card";
import type { CatalogGroup } from "@/features/tests/types/catalog-group";
import type { CatalogFile } from "@/features/tests/utils/test-catalog";
import styles from "./test-catalog.module.css";

export function CatalogGroupSection({ group }: { readonly group: CatalogGroup }): JSX.Element {
  return (
    <Section
      title={group.heading}
      description={group.hint ?? undefined}
      card={false}
      actions={group.hasCaptureLink ? <Link to={`${TESTS_PATH}/captures`}>캡처 보기</Link> : undefined}
    >
      <div className={styles.files}>{group.files.map((file: CatalogFile): JSX.Element => <CatalogFileCard key={file.path} file={file} />)}</div>
    </Section>
  );
}
