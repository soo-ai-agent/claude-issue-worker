// 용어집과 스킬이 어긋난 곳을 찾아 문장으로 알린다. 검사 규칙은 스킬 저장소의 CI, README 「용어집」과 같아야 한다
import { groupSkills } from "@/features/skills/utils/shared-skills";
import type { SharedSkill, SkillNode, Term } from "@/features/skills/types";

// 상위 용어(is-a)가 용어집에 없거나, 위로 따라가면 제자리로 돌아오는 곳
export function findParentProblems(terms: Term[]): string[] {
  const termById = new Map(terms.map((term) => [term.id, term]));
  const problems: string[] = [];
  for (const term of terms) {
    for (const parentId of term.parentIds) {
      if (!termById.has(parentId)) {
        problems.push(`용어 ${term.id} 의 is-a 에 용어집에 없는 ${parentId} 가 있어요.`);
      }
    }
  }
  for (const cycle of findCycles(termById)) {
    problems.push(`is-a 가 돌아요: ${cycle.join(" → ")}`);
  }
  return problems;
}

// 돌고 도는 길을 모두 찾는다. 예: [a, b, a]
function findCycles(termById: Map<string, Term>): string[][] {
  const cycles: string[][] = [];
  const checkedIds = new Set<string>();

  // trail 은 여기까지 올라오며 지나온 용어들이다. 지나온 용어를 다시 만나면 도는 것이다
  function climb(id: string, trail: string[]) {
    if (trail.includes(id)) {
      const cycleStart = trail.indexOf(id);
      cycles.push([...trail.slice(cycleStart), id]);
      return;
    }
    if (checkedIds.has(id)) {
      return;
    }
    const parentIds = new Set(termById.get(id)?.parentIds);
    for (const parentId of parentIds) {
      if (termById.has(parentId)) {
        climb(parentId, [...trail, id]);
      }
    }
    checkedIds.add(id);
  }

  for (const id of termById.keys()) {
    climb(id, []);
  }
  return cycles;
}

// 다른 이름(alias)이 다른 용어의 id 나 다른 이름과 겹치는 곳. 먼저 쓴 용어를 이름의 주인으로 본다
export function findAliasProblems(terms: Term[]): string[] {
  const problems: string[] = [];
  const ownerIdByName = new Map(terms.map((term) => [term.id, term.id]));
  for (const term of terms) {
    for (const alias of term.aliases) {
      const ownerId = ownerIdByName.get(alias);
      if (ownerId === undefined) {
        ownerIdByName.set(alias, term.id);
      } else if (ownerId !== term.id) {
        problems.push(`용어 ${term.id} 의 alias ${alias} 가 용어 ${ownerId} 의 이름과 겹쳐요.`);
      }
    }
  }
  return problems;
}

export function findUnreadProblems(skills: SharedSkill[]): string[] {
  const unreadSkills = skills.filter((skill) => skill.text === "");
  if (unreadSkills.length === 0) {
    return [];
  }
  return [
    `SKILL.md 본문을 읽지 못한 스킬이 ${unreadSkills.length}개 있어요. 이 스킬들은 그룹 이름으로만 분류해서 아래 결과가 틀릴 수 있어요.`,
  ];
}

// 스킬이 적은 용어가 용어집에 없는 곳. 다른 이름을 적었으면 본 이름을 알려 준다
export function findAppliesToProblems(skills: SkillNode[], terms: Term[]): string[] {
  const problems: string[] = [];
  const termIds = terms.map((term) => term.id);
  const termIdByAlias = new Map<string, string>();
  for (const term of terms) {
    for (const alias of term.aliases) {
      termIdByAlias.set(alias, term.id);
    }
  }
  for (const skill of skills) {
    const where = `스킬 ${skill.group}/${skill.name} 의 applies-to 에`;
    for (const id of skill.appliesTo) {
      if (termIds.includes(id)) {
        continue;
      }
      const termId = termIdByAlias.get(id);
      if (termId === undefined) {
        problems.push(`${where} 용어집에 없는 ${id} 가 있어요.`);
      } else {
        problems.push(`${where} 다른 이름 ${id} 를 썼어요. 본 이름 ${termId} 를 쓰세요.`);
      }
    }
  }
  return problems;
}

// 적은 용어도 없고 그룹 이름도 용어가 아니어서 어디에도 넣지 못한 스킬
export function findGroupProblems(skills: SkillNode[]): string[] {
  const lostSkills = skills.filter((skill) => !skill.hasAppliesTo && skill.appliesTo.length === 0);
  return groupSkills(lostSkills).map((found) => {
    const names = found.skills.map((skill) => skill.name).join(", ");
    return `그룹 ${found.group} 의 스킬 ${names} 는 applies-to 가 없고 그룹 이름도 용어가 아니에요. 그룹 ${found.group} 을 용어집에 더하거나 스킬에 applies-to 를 적어 주세요.`;
  });
}
