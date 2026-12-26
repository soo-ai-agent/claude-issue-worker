import type { JSX } from "react";

import { REPOSITORY } from "@/config/dashboard";
import { getGithubTokenUrl } from "@/features/token/utils/key-links";
import styles from "@/components/ui/form.module.css";

export function TokenSteps(): JSX.Element {
  return (
    <ol className={styles.steps}>
      <li>
        <span className={styles.stepText}>
          필요한 권한이 미리 채워진 GitHub 화면을 열어요.
        </span>
        <a className="button" href={getGithubTokenUrl()} target="_blank" rel="noreferrer">
          GitHub 에서 토큰 만들기<span className="sr-only"> (새 탭)</span>
        </a>
      </li>
      <li>
        <span className={styles.stepText}>
          <strong>Repository access</strong> 에서 <strong>Only select repositories</strong> 를 고르고{" "}
          <code className="data">{REPOSITORY}</code> 를 넣어요. 공유 스킬 저장소를 쓰면 그것도 함께 넣어요.
        </span>
      </li>
      <li>
        <span className={styles.stepText}>
          <strong>Generate token</strong> 을 누르고, 복사한 토큰을 아래 칸에 붙여 넣으면 바로 저장해요.
        </span>
      </li>
    </ol>
  );
}
