import type { JSX } from "react";
import { Link } from "react-router-dom";

import { SKILLS_PATH } from "@/config/dashboard";

/** 주소의 그룹이나 이름이 틀렸거나, 읽는 버전에 그 스킬이 없을 때 보여 줍니다. */
export function SkillNotFound(): JSX.Element {
  return <p>이 버전에 없는 스킬이에요. <Link to={`${SKILLS_PATH}/list`}>스킬 목록</Link>에서 다시 골라 주세요.</p>;
}
