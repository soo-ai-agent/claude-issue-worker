import type { JSX } from "react";

import { RelayCardItem } from "@/features/dashboard/components/issue/relay-card-item";
import type { RelayCardView } from "@/features/dashboard/types/relay-card-view";
import type { RelayRoundView } from "@/features/dashboard/types/relay-round-view";
import styles from "@/features/dashboard/components/issue/issue-relay.module.css";

/** 한 회차의 역할 카드를 순서대로 그립니다. */
export function RelayRound({ round }: { readonly round: RelayRoundView }): JSX.Element {
  return (
    <div className={styles.round}>
      <h4>{round.round}회차</h4>
      <ol className={styles.relay}>
        {round.cards.map((item: RelayCardView): JSX.Element => <RelayCardItem key={item.card.role} item={item} round={round.round} />)}
      </ol>
    </div>
  );
}
