import type { JSX } from "react";

import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { getIssuePath } from "@/config/paths";
import styles from "@/features/dashboard/components/issue/issue-frame.module.css";

interface IssueTab {
  readonly name: string;
  readonly label: string;
}

interface TabGroup {
  readonly label: string;
  readonly tabs: readonly IssueTab[];
}

const TAB_GROUPS: readonly TabGroup[] = [
  { label: "개요", tabs: [{ name: "overview", label: "개요" }] },
  {
    label: "내용",
    tabs: [
      { name: "body", label: "본문" },
      { name: "edit", label: "고치기" },
      { name: "plan", label: "계획" },
      { name: "prompt", label: "지시문" },
    ],
  },
  {
    label: "작업",
    tabs: [
      { name: "relay", label: "역할별" },
      { name: "work", label: "작업" },
      { name: "commits", label: "커밋" },
      { name: "code", label: "코드" },
      { name: "activity", label: "활동" },
    ],
  },
  {
    label: "검증",
    tabs: [
      { name: "test", label: "테스트" },
      { name: "review", label: "리뷰" },
      { name: "pr", label: "PR" },
    ],
  },
  { label: "타임라인", tabs: [{ name: "timeline", label: "타임라인" }] },
];

function findTabGroup(tabName: string | undefined): TabGroup | null {
  return TAB_GROUPS.find((group: TabGroup): boolean => group.tabs.some((tab: IssueTab): boolean => tab.name === tabName)) ?? null;
}

export function IssueTabs({ issueNumber, tab }: { readonly issueNumber: number; readonly tab: string | undefined }): JSX.Element {
  const activeGroup: TabGroup | null = findTabGroup(tab);
  const groupItems: SubMenuItem[] = TAB_GROUPS.map((group: TabGroup): SubMenuItem => ({
    to: getIssuePath(issueNumber, group.tabs[0].name),
    label: group.label,
    isActive: (): boolean => group === activeGroup,
  }));
  const tabItems: SubMenuItem[] = (activeGroup?.tabs ?? []).map((item: IssueTab): SubMenuItem => ({
    to: getIssuePath(issueNumber, item.name),
    label: item.label,
    isActive: (): boolean => item.name === tab,
  }));
  return (
    <div className={styles.tabs}>
      <SubMenu items={groupItems} label="이슈 메뉴" />
      {tabItems.length > 1 ? <SubMenu items={tabItems} label={`${activeGroup?.label} 하위 탭`} level={2} /> : null}
    </div>
  );
}
