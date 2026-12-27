import { Link } from "react-router-dom";

import type { SentRequest } from "@/features/editor/types/sent-request";
import { getCodePath } from "@/features/editor/utils/code-path";
import { getRangeLabel } from "@/utils/line-range";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import styles from "./files.module.css";

export function SentRequests({
  branch,
  requests,
}: {
  branch: string | null;
  requests: SentRequest[];
}) {
  if (requests.length === 0) {
    return null;
  }
  return (
    <section className={styles.requests} aria-labelledby="sent-requests-title">
      <h3 id="sent-requests-title">
        보낸 수정 요청 <span className="data">{requests.length}</span>개
      </h3>
      <ul>
        {requests.map((request) => (
          <li key={request.url}>
            <Link
              className={styles.request}
              to={getCodePath(branch, request.path, request.range)}
              state={{ jump: true }}
            >
              <span className={styles.where}>
                <code className="data">{request.path}</code>{" "}
                <span className="data">{getRangeLabel(request.range)}</span>
              </span>
              <span className={styles.whatText}>{request.text}</span>
              <span className={styles.state} data-started={request.hasStartAfter ? "" : undefined}>
                {request.hasStartAfter ? "Claude 가 다시 시작함" : "아직 시작 전"}
              </span>
              <time
                className="data"
                dateTime={request.createdAt}
                title={getFullTimeText(request.createdAt)}
              >
                {getShortTimeText(request.createdAt)}
              </time>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
