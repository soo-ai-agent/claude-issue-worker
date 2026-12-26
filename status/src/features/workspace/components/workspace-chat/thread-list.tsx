import type { JSX } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { lastTimeOf } from "@/features/workspace/utils/threads";
import type { Thread } from "@/types/thread";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "./workspace-chat.module.css";

interface ThreadListProps {
  readonly threads: readonly Thread[];
  // 지금 보는 대화
  readonly threadId: string;
  readonly onSelect: (threadId: string) => void;
  readonly onStart: () => void;
}

/** 지난 대화를 고르거나 새 대화를 시작하는 옆 칸입니다. */
export function ThreadList({threads, threadId, onSelect, onStart}: ThreadListProps): JSX.Element {
  return (
    <aside className={styles.threads}>
      <Button onClick={onStart}>새 대화 시작</Button>
      <h3 className={styles.threadsTitle}>지난 대화 <span className={styles.threadCount}>{threads.length}개</span></h3>
      {threads.length === 0
        ? <EmptyState compact title="아직 나눈 대화가 없어요." />
        : <></>}
      <ul className={styles.threadList}>
        {threads.map((thread: Thread): JSX.Element => (
          <li key={thread.id}>
            <Button className={styles.threadButton} aria-current={thread.id === threadId ? "true" : undefined} onClick={(): void => onSelect(thread.id)}>
              <span className={styles.threadTitle} title={thread.title}>{thread.title}</span>
              {lastTimeOf(thread) === ""
                ? <></>
                : <time className={styles.threadTime} dateTime={lastTimeOf(thread)} title={fullTimeText(lastTimeOf(thread))}>{shortTimeText(lastTimeOf(thread))}</time>}
            </Button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
