import type { JSX } from "react";
import { Link } from "react-router-dom";

import type { PersonLink } from "@/features/dashboard/types/person-link";
import styles from "@/features/dashboard/components/person-todo.module.css";

/** 고를 수 있는 답 하나입니다. 버튼에 누르면 하는 일을, 그 아래에 누르면 어디로 가는지를 적어요. 언제 고르나는 PersonTodo 가 버튼 위에 적어요. 추천하는 답만 강조해요. */
export function PersonAnswerItem({ link, isRecommended }: { readonly link: PersonLink; readonly isRecommended: boolean }): JSX.Element {
  return (
    <>
      <Link className="button" data-variant={isRecommended ? "primary" : undefined} to={link.path} state={link.state ?? undefined}>{link.label}</Link>
      <p className={styles.hint}>{link.note}</p>
    </>
  );
}
