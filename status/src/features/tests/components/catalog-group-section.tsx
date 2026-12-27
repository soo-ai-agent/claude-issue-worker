import { Link } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { TESTS_PATH } from "@/config/paths";
import { CatalogFileCard } from "@/features/tests/components/catalog-file-card";
import type { CatalogGroup } from "@/features/tests/types/catalog-group";
import styles from "./test-catalog.module.css";

export function CatalogGroupSection({ group }: { group: CatalogGroup }) {
  return (
    <Section
      title={group.heading}
      description={group.hint ?? undefined}
      card={false}
      actions={
        group.hasCaptureLink ? <Link to={`${TESTS_PATH}/captures`}>캡처 보기</Link> : undefined
      }
    >
      <div className={styles.files}>
        {group.files.map((file) => (
          <CatalogFileCard key={file.path} file={file} />
        ))}
      </div>
    </Section>
  );
}
