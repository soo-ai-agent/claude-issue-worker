// 이슈 댓글로 Claude 에게 보낸 코드 수정 요청의 목록. 누르면 그 줄로 간다
import { Link } from "react-router-dom";

import { getSentCodeRequests } from "@/features/dashboard/utils/code-request";
import { useFileAddress } from "@/features/editor/hooks/use-file-address";
import { getCodePath } from "@/features/editor/utils/code-path";
import type { Comment } from "@/types/github";
import { getRangeLabel } from "@/utils/line-range";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import styles from "./files.module.css";

export function SentRequests({ comments }: { comments: Comment[] }) {
  const address = useFileAddress();
  const requests = getSentCodeRequests(comments);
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
              to={getCodePath(address.branch, request.path, request.range)}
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
