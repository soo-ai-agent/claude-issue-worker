import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getLastTurnTime } from "@/features/workspace/utils/threads";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import styles from "./workspace-chat.module.css";
import type { Thread } from "@/types/shared";

interface ThreadListProps {
  threads: Thread[];
  threadId: string;
  onSelect: (threadId: string) => void;
  onStart: () => void;
}

export function ThreadList({ threads, threadId, onSelect, onStart }: ThreadListProps) {
  return (
    <aside className={styles.threads}>
      <Button onClick={onStart}>새 대화 시작</Button>
      <h3 className={styles.threadsTitle}>
        지난 대화 <span className={styles.threadCount}>{threads.length}개</span>
      </h3>
      {threads.length === 0 && <EmptyState compact title="아직 나눈 대화가 없어요." />}
      <ul className={styles.threadList}>
        {threads.map((thread) => {
          const lastTime = getLastTurnTime(thread);
          return (
            <li key={thread.id}>
              <Button
                className={styles.threadButton}
                aria-current={thread.id === threadId ? "true" : undefined}
                onClick={() => onSelect(thread.id)}
              >
                <span className={styles.threadTitle} title={thread.title}>
                  {thread.title}
                </span>
                {lastTime === "" ? null : (
                  <time
                    className={styles.threadTime}
                    dateTime={lastTime}
                    title={getFullTimeText(lastTime)}
                  >
                    {getShortTimeText(lastTime)}
                  </time>
                )}
              </Button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
