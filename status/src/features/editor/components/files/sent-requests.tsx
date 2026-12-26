import type { JSX } from "react";
import { Link } from "react-router-dom";

import type { SentRequest } from "@/features/editor/types/sent-request";
import { codePath } from "@/features/editor/utils/code-path";
import { rangeLabel } from "@/utils/line-range";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "./files.module.css";

/** 이 이슈에 남긴 코드 수정 요청입니다. 코멘트에서 읽은 글이라 글로만 그려요. 누르면 그 파일과 줄로 가요. */
export function SentRequests({branch, requests}: { branch: string | null; requests: readonly SentRequest[] }): JSX.Element {
  if (requests.length === 0) {
    return <></>;
  }
  return (
    <section className={styles.requests} aria-labelledby="sent-requests-title">
      <h3 id="sent-requests-title">보낸 수정 요청 <span className="data">{requests.length}</span>개</h3>
      <ul>
        {requests.map((request: SentRequest): JSX.Element => (
          <li key={request.url}>
            {/* jump 는 주소가 지금과 같아도 그 줄로 화면을 옮기라는 표시다 */}
            <Link className={styles.request} to={codePath(branch, request.path, request.range)} state={{ jump: true }}>
              <span className={styles.where}>
                <code className="data">{request.path}</code> <span className="data">{rangeLabel(request.range)}</span>
              </span>
              <span className={styles.whatText}>{request.text}</span>
              <span className={styles.state} data-started={request.hasStartAfter ? "" : undefined}>
                {request.hasStartAfter ? "Claude 가 다시 시작함" : "아직 시작 전"}
              </span>
              <time className="data" dateTime={request.createdAt} title={fullTimeText(request.createdAt)}>
                {shortTimeText(request.createdAt)}
              </time>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
