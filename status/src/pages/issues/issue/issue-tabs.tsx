// 이슈 화면의 탭. 위에는 탭 묶음을, 아래에는 고른 묶음에 든 탭을 그린다
import { SubMenu } from "@/components/layouts/sub-menu";
import { getIssuePath } from "@/config/paths";
import styles from "@/features/dashboard/components/issue/issue-frame.module.css";

// name 은 주소에 쓰는 이름이다. 예: /issues/31/overview
const TAB_GROUPS = [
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
      { name: "work", label: "진행" },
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

export function IssueTabs({ issueNumber, tab }: { issueNumber: number; tab: string | undefined }) {
  const openGroup = TAB_GROUPS.find((group) => group.tabs.some((item) => item.name === tab));
  const groupItems = TAB_GROUPS.map((group) => ({
    // 묶음을 누르면 그 묶음의 첫 탭이 열린다
    to: getIssuePath(issueNumber, group.tabs[0].name),
    label: group.label,
    isActive: () => group === openGroup,
  }));
  const tabItems = (openGroup?.tabs ?? []).map((item) => ({
    to: getIssuePath(issueNumber, item.name),
    label: item.label,
    isActive: () => item.name === tab,
  }));
  return (
    <div className={styles.tabs}>
      <SubMenu items={groupItems} label="이슈 메뉴" />
      {openGroup !== undefined && tabItems.length > 1 && (
        <SubMenu items={tabItems} label={`${openGroup.label} 하위 탭`} level={2} />
      )}
    </div>
  );
}
