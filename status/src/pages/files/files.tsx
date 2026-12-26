import type { JSX } from "react";

import { PageHeader } from "@/components/layouts/page-header";
import { CodeRequestForm } from "@/features/dashboard/components/code-request-form";
import { codeRequestsOf } from "@/features/dashboard/utils/code-request";
import { reviewedShaOf, unreviewedHeadOf } from "@/features/dashboard/utils/merge-block";
import { FileBrowser } from "@/features/editor/components/files/file-browser";
import type { CodeRequestSlot } from "@/features/editor/types/code-request-slot";
import type { FileTreeSlot } from "@/features/editor/types/file-tree-slot";
import type { FilesParts } from "@/features/editor/types/files-parts";
import type { ImpactSlot } from "@/features/editor/types/impact-slot";
import { BorrowedImpact } from "@/features/impact/components/borrowed-impact";
import { FileImpact } from "@/features/impact/components/file-impact";
import { EntryTree } from "@/features/workspace/components/entry-tree";
import { rangeParam } from "@/utils/line-range";

function renderTree(slot: FileTreeSlot): JSX.Element {
  return <EntryTree {...slot} />;
}

// 기본 브랜치에는 제 PR 이 없어, 테스터가 결과를 올린 PR 의 표를 빌려 본다
function renderImpact({isBorrowed, pr, ...rest}: ImpactSlot): JSX.Element {
  return isBorrowed ? <BorrowedImpact {...rest} /> : <FileImpact pr={pr} {...rest} />;
}

// 범위가 바뀌면 새 칸이다. 앞 범위로 보낸 결과 문장이 남지 않는다
function renderRequestForm(slot: CodeRequestSlot): JSX.Element {
  return <CodeRequestForm key={rangeParam(slot.range)} {...slot} />;
}

// 편집 기능이 다른 기능(이슈, 영향 범위, 작업 공간)을 import 하지 않게 화면이 이어 준다
const PARTS: FilesParts = {
  renderTree: renderTree,
  renderImpact: renderImpact,
  renderRequestForm: renderRequestForm,
  sentRequestsOf: codeRequestsOf,
  reviewedShaOf: reviewedShaOf,
  unreviewedHeadOf: unreviewedHeadOf,
};

/**
 * 「파일」 화면입니다. 저장소의 파일을 열어 보고 고쳐요. 왼쪽 파일 나무, 위의 파일 탭, 가운데 편집 칸으로 이뤄져요.
 * 파일을 열면 곧바로 편집 칸에서 고쳐 커밋으로 올리거나, 그 파일을 고치면 어디까지 번지는지(영향 범위)를 볼 수 있어요.
 * 이슈의 작업 브랜치를 볼 때는 글을 골라 Claude 에게 고쳐 달라고 요청할 수도 있어요(요청은 그 이슈의 코멘트예요).
 */
export function FilesRoute(): JSX.Element {
  // data-full-width 는 앱 셸이 본문의 폭 제한을 풀게 하는 표시다. 받아 오는 중에도 같은 폭이 되게 화면 맨 바깥에 단다
  return (
    <div data-full-width="">
      <PageHeader title="파일" description="파일을 열어 고치고 커밋으로 올려요." />
      <FileBrowser parts={PARTS} />
    </div>
  );
}
