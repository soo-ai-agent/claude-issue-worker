import { RelayCardItem } from "@/features/dashboard/components/issue/relay-card-item";
import type { RelayRoundView } from "@/features/dashboard/types/relay-round-view";
import styles from "@/features/dashboard/components/issue/issue-relay.module.css";

export function RelayRound({ round }: { round: RelayRoundView }) {
  return (
    <div className={styles.round}>
      <h4>{round.round}회차</h4>
      <ol className={styles.relay}>
        {round.cards.map((item) => (
          <RelayCardItem key={item.card.role} item={item} round={round.round} />
        ))}
      </ol>
    </div>
  );
}
