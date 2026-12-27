import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { TOKEN_PATH } from "@/config/paths";
import {
  type ConnectionCardView,
  useConnectionCard,
} from "@/features/settings/hooks/use-connection-card";
import { StatusTone } from "@/types/status-tone";
import styles from "./settings.module.css";

function getConnectionBadge(view: ConnectionCardView) {
  switch (view.status) {
    case "checking":
      return <StatusBadge tone={StatusTone.WAITING} label="확인 중" />;
    case "error":
      return <StatusBadge tone={StatusTone.FAILED} label="연결 안 됨" />;
    case "success":
      return (
        <StatusBadge
          tone={StatusTone.OK}
          label={view.test.repository.permissions?.push ? "연결됨 · 쓰기 가능" : "연결됨 · 읽기만"}
        />
      );
  }
}

export function ConnectionCard() {
  const view = useConnectionCard();
  return (
    <Section title="연결 확인">
      <ul className={styles.checks}>
        <li>
          <span className={styles.checkName}>
            <strong>GitHub</strong>
          </span>
          {getConnectionBadge(view)}
        </li>
      </ul>
      <div className={styles.row}>
        <Button
          disabled={view.status === "checking"}
          onClick={view.status === "checking" ? undefined : view.recheck}
        >
          다시 확인
        </Button>
        <span role="status" className={styles.done}>
          {view.status === "success" ? (
            <>
              <span className="data">{view.test.repository.full_name}</span> 에 닿았어요. 이번
              시간에 남은 요청{" "}
              <span className="data">
                {view.test.remaining.toLocaleString()}/{view.test.limit.toLocaleString()}
              </span>
              회
            </>
          ) : null}
        </span>
      </div>
      <p className={styles.description}>
        「쓰기 가능」은 계정의 권한이에요. 토큰에 준 권한은 <Link to={TOKEN_PATH}>토큰 화면</Link>
        에서 확인해 주세요.
      </p>
      {view.status === "error" ? <QueryErrorNotice error={view.error} /> : null}
    </Section>
  );
}
