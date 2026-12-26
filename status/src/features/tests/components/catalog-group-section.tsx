import type { JSX } from "react";
import { Link } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { TESTS_PATH } from "@/config/paths";
import { CatalogFileCard } from "@/features/tests/components/catalog-file-card";
import type { CatalogGroup } from "@/features/tests/types/catalog-group";
import type { CatalogFile } from "@/features/tests/utils/test-catalog";
import styles from "./test-catalog.module.css";

/** 한 제목 아래에 묶은 테스트 파일들입니다. 화면 테스트 묶음에는 캡처 탭으로 가는 링크가 붙어요. */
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
