import type { JSX } from "react";
import { Link } from "react-router";

import { getSentCodeRequests, type SentCodeRequest } from "@/features/dashboard/utils/code-request";
import { useFileAddress } from "@/features/editor/hooks/use-file-address";
import { getCodePath } from "@/features/editor/utils/code-path";
import type { Comment } from "@/types/github/comment";
import { getRangeLabel } from "@/utils/line-range";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import styles from "./files.module.css";
import baseStyles from "@/components/ui/base.module.css";

export function SentRequests({ comments }: { comments: Comment[] }): JSX.Element {
  const address = useFileAddress();
  const requests: SentCodeRequest[] = getSentCodeRequests(comments);
  if (requests.length === 0) {
    return <></>;
  }
  return (
    <section className={styles.requests} aria-labelledby="sent-requests-title">
      <h3 id="sent-requests-title">
        보낸 수정 요청 <span className={baseStyles.data}>{requests.length}</span>개
      </h3>
      <ul>
        {requests.map(
          (request: SentCodeRequest): JSX.Element => (
            <li key={request.url}>
              <Link className={styles.request} to={getCodePath(address.branch, request.path, request.range)} state={{ jump: true }}>
                <span className={styles.where}>
                  <code className={baseStyles.data}>{request.path}</code> <span className={baseStyles.data}>{getRangeLabel(request.range)}</span>
                </span>
                <span className={styles.whatText}>{request.text}</span>
                <span className={styles.state} data-started={request.hasStartAfter ? "" : undefined}>
                  {request.hasStartAfter ? "Claude 가 다시 시작함" : "아직 시작 전"}
                </span>
                <time className={baseStyles.data} dateTime={request.createdAt} title={getFullTimeText(request.createdAt)}>
                  {getShortTimeText(request.createdAt)}
                </time>
              </Link>
            </li>
          ),
        )}
      </ul>
    </section>
  );
}
