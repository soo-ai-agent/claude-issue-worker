import type { UseMutationResult } from "@tanstack/react-query";
import { type Dispatch, type FormEvent, type JSX, type SetStateAction, useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { ApiError } from "@/api/common/api-error";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { BranchRefusedError } from "@/api/commit";
import { NEW_ISSUE_PATH } from "@/config/dashboard";
import { COMMIT_TYPES, EngineLabel } from "@/config/engine";
import { RunChecks } from "@/features/editor/components/run-checks";
import { type CommitRequest, useCommitFiles } from "@/features/editor/hooks/use-commit-files";
import type { CommitBlock } from "@/features/editor/utils/commit-block";
import { COMMIT_TITLE_MAX, commitMessageOf, type DraftSet, rebased, withoutDrafts, withoutUploaded } from "@/features/editor/utils/drafts";
import type { TreeEntry } from "@/features/workspace/types/workspace";
import { isRateLimit } from "@/lib/error";
import type { IssueDetail } from "@/types/dashboard";
import type { Label } from "@/types/github";
import styles from "@styles/features/editor/components/commit-panel.module.css";

interface CommitPanelProps {
  // 올릴 브랜치. 화면이 보여 주는 브랜치다
  readonly branch: string;
  // 그 브랜치가 이슈의 작업 브랜치면 이슈 번호. 기본 브랜치면 null
  readonly issueNumber: number | null;
  // 화면이 보여 주는 커밋. 내 수정의 기준이다
  readonly codeRef: string;
  readonly entries: readonly TreeEntry[];
  readonly drafts: DraftSet;
  readonly setDrafts: Dispatch<SetStateAction<DraftSet>>;
  // 올릴 수 없는 까닭. 올려도 되면 null
  readonly block: CommitBlock | null;
  // 고치기 시작한 뒤 다른 커밋이 고친(또는 지운) 파일
  readonly conflicts: readonly string[];
  // 파일을 여는 주소. diff 가 true 면 「바뀐 곳」으로 연다
  readonly hrefOf: (path: string, isDiff: boolean) => string;
  // 고친 파일 모두의 영향 범위를 보는 주소
  readonly impactHref: string;
  readonly onCommitted: (sha: string) => void;
}

/**
 * 내가 고친 파일을 모아 커밋 하나로 올리는 칸입니다. 고친 파일이 있을 때만 보여요.
 *
 * 올릴 곳은 화면이 보여 주는 브랜치예요: 이슈의 작업 브랜치(claude/issue-N)이거나 기본 브랜치.
 * 기본 브랜치는 테스트와 리뷰 없이 바로 반영되므로 올리기 전에 한 번 더 확인받아요. 커밋 메시지는 이 저장소의 규칙(<type>:<제목>)에 맞게 종류를 고르게 해요.
 * 그 사이 다른 커밋이 올라왔으면 덮어쓰지 않고 알려요. 내 수정은 올라갈 때까지 브라우저에 남아요.
 */
export function CommitPanel(props: CommitPanelProps): JSX.Element {
  const { branch, issueNumber, codeRef, entries, drafts, setDrafts, block, conflicts, hrefOf, impactHref, onCommitted } = props;
  const commit: UseMutationResult<string, Error, CommitRequest> = useCommitFiles(branch, issueNumber);
  // 기본 브랜치에 올리기 전 확인 창이 열려 있는지
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  const [type, setType] = useState<string>("fix");
  const [title, setTitle] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [revertPath, setRevertPath] = useState<string | null>(null);
  const formId: string = useId();
  const paths: string[] = Object.keys(drafts.files).sort();
  const isBaseMoved: boolean = drafts.base !== codeRef;
  const reason: string | null = block?.reason ?? (conflicts.length > 0 ? "위의 「그 사이 바뀐 파일」을 먼저 정해 주세요." : null);
  const panelRef = useRef<HTMLElement>(null);
  const shownCount = useRef<number>(paths.length);
  // 파일 하나를 되돌리면 누른 버튼이 사라져 키보드 포커스가 문서 맨 위로 떨어진다. 이 칸으로 데려온다
  useEffect(() => {
    if (paths.length < shownCount.current && document.activeElement === document.body) {
      panelRef.current?.focus();
    }
    shownCount.current = paths.length;
  }, [paths.length]);
  const needsWrite: boolean = commit.error instanceof ApiError && [403, 404].includes(commit.error.status) && !isRateLimit(commit.error);

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (reason !== null || commit.isPending || title.trim() === "") {
      return;
    }
    // 기본 브랜치는 테스트와 리뷰 없이 바로 반영된다. 한 번 더 묻는다
    if (issueNumber === null) {
      setIsConfirming(true);
      return;
    }
    upload();
  }

  function upload(): void {
    // 확인 창이 열려 있는 사이에 막는 까닭이 생겼을 수 있다(다른 커밋이 같은 파일을 고침). 창의 버튼으로도 올리지 않는다
    if (reason !== null || commit.isPending) {
      return;
    }
    const files = drafts.files;
    commit.mutate({ base: codeRef, message: commitMessageOf(type, title, description), drafts: files, entries: entries }, {
      onSuccess: (sha: string): void => {
        // 올린 글과 같은 수정만 비운다. 올리는 동안 편집 칸은 잠기지만, 다른 탭에서 더 고친 글이 있으면 남긴다
        setDrafts((set: DraftSet): DraftSet => ({ ...withoutUploaded(set, files), committed: sha }));
        setTitle("");
        setDescription("");
        onCommitted(sha);
      },
    });
  }

  return (
    <section ref={panelRef} className={styles.panel} tabIndex={-1} aria-labelledby={`${formId}-title`}>
      <h3 id={`${formId}-title`}>
        <span>내가 고친 파일 <span className="data">{paths.length}</span>개</span>
        <span className={styles.unsaved}>아직 올리지 않음</span>
      </h3>
      <ul className={styles.files}>
        {paths.map((path: string) => (
          <li key={path}>
            <Link className={styles.file} to={hrefOf(path, false)}><code>{path}</code></Link>
            {conflicts.includes(path) ? <span className={styles.conflict}>그 사이 바뀜</span> : null}
            <Link className={styles.action} to={hrefOf(path, true)}>바뀐 곳 보기</Link>
            <button type="button" className={styles.action} onClick={(): void => setRevertPath(path)}>
              되돌리기<span className="sr-only"> — {path}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className={styles.note}>
        <Link to={impactHref}>고친 파일{paths.length > 1 ? " 모두의 " : "의 "}영향 범위 보기</Link>
        {" · "}고친 내용은 올릴 때까지 이 브라우저에 남아요. 새로 고쳐도 사라지지 않아요.
      </p>
      {conflicts.length > 0
        ? (
          <div className={styles.warning} role="status">
            <p>
              <strong>그 사이 바뀐 파일이 있어요.</strong> 내가 고치기 시작한 뒤에 다른 커밋이 이 파일을 고쳤거나 지웠어요.
              이대로 올리면 그 커밋이 바꾼 내용이 내 것으로 덮여요. 「바뀐 곳 보기」에서 지워질 줄(−)을 확인해 주세요.
            </p>
            <ul>{conflicts.map((path: string) => <li key={path}><code className="data">{path}</code></li>)}</ul>
            <button type="button" onClick={(): void => setDrafts((set: DraftSet) => rebased(set, entries, codeRef))}>
              확인했어요, 내 수정으로 올릴게요
            </button>
          </div>
        )
        : isBaseMoved
          ? (
            <div className={styles.info} role="status">
              <p>
                고치기 시작한 뒤에 새 커밋이 올라왔어요(<code className="data">{drafts.base.slice(0, 7)}</code> → <code className="data">{codeRef.slice(0, 7)}</code>).
                내가 고친 파일은 그 커밋이 건드리지 않아서 그대로 올릴 수 있어요.
              </p>
              <button type="button" onClick={(): void => setDrafts((set: DraftSet) => rebased(set, entries, codeRef))}>알겠어요</button>
            </div>
          )
          : null}
      <form className={styles.form} onSubmit={submit}>
        <div className={styles.row}>
          <div className={styles.field}>
            <label htmlFor={`${formId}-type`}>무엇을 한 커밋인가요?</label>
            <select id={`${formId}-type`} value={type} onChange={(event): void => setType(event.target.value)}>
              {COMMIT_TYPES.map(([name, label]: readonly [string, string]) => <option key={name} value={name}>{label} ({name})</option>)}
            </select>
          </div>
          <div className={`${styles.field} ${styles.grow}`}>
            <label htmlFor={`${formId}-subject`}>제목 (한 줄)</label>
            <input
              id={`${formId}-subject`}
              type="text"
              required
              maxLength={COMMIT_TITLE_MAX}
              value={title}
              placeholder="예: 빈 장바구니 안내 문구 고침"
              aria-describedby={`${formId}-preview`}
              onChange={(event): void => setTitle(event.target.value)}
            />
          </div>
        </div>
        <div className={styles.field}>
          <label htmlFor={`${formId}-body`}>설명 (선택)</label>
          <textarea
            id={`${formId}-body`}
            rows={2}
            value={description}
            placeholder="왜 고쳤는지 적어 두면 나중에 읽는 사람이 알기 쉬워요"
            onChange={(event): void => setDescription(event.target.value)}
          />
        </div>
        <p id={`${formId}-preview`} className={styles.note}>
          커밋 제목은 <code className={styles.preview}>{commitMessageOf(type, title === "" ? "제목" : title, "")}</code> 로 남아요.
          {issueNumber === null
            ? <>올릴 곳은 기본 코드(<code className="data">{branch}</code>)이고, 커밋한 사람은 토큰의 주인이에요.</>
            : <>올릴 곳은 이 이슈의 작업 브랜치 <code className="data">{branch}</code> 이고, 커밋한 사람은 토큰의 주인이에요.</>}
        </p>
        {issueNumber === null
          ? (
            <p className={styles.blocked}>
              <strong>테스트와 리뷰 없이 바로 반영돼요.</strong> Claude 의 테스터와 리뷰어는 기본 코드에 바로 올린 커밋을 검사하지 않아요.
              검사를 거치고 싶으면 <Link to={NEW_ISSUE_PATH}>이슈를 만들어</Link> Claude 에게 맡겨 주세요.
            </p>
          )
          : null}
        {reason === null ? null : <p className={styles.blocked} role="status">{reason}</p>}
        <div className={styles.submit}>
          {/* 올리는 동안 disabled 로 바꾸면 키보드 포커스가 버튼에서 떨어져 문서 맨 위로 간다. aria-disabled 로만 알리고, 거듭 누른 것은 submit 이 버린다 */}
          <button type="submit" data-variant="primary" disabled={reason !== null || title.trim() === ""} aria-disabled={commit.isPending}>
            {commit.isPending ? "올리는 중…" : `커밋 올리기 (파일 ${paths.length}개)`}
          </button>
        </div>
        {commit.isError ? <QueryErrorNotice error={commit.error} /> : null}
        {commit.error instanceof BranchRefusedError
          ? (
            <p className={styles.blocked} role="status">
              이 코드에 바로 올리지 못하게 막아 둔 규칙(브랜치 보호)이 있을 수 있어요. 자동화 파일(.github/workflows)을 고쳤다면 토큰에 그 권한이 없어서일 수도 있어요.
              {commit.error.reason === "" ? null : <> GitHub 이 알려 준 이유: <span className="data">{commit.error.reason}</span></>}
              {" "}{issueNumber === null
                ? <>이럴 때는 <Link to={NEW_ISSUE_PATH}>이슈를 만들어</Link> Claude 에게 맡기면, 검사를 거친 뒤 반영할 수 있어요.</>
                : "GitHub 의 저장소 설정에서 이 브랜치의 규칙을 확인해 주세요."}
            </p>
          )
          : null}
        {needsWrite
          ? <p className={styles.blocked} role="status">커밋을 올리려면 토큰에 이 저장소의 코드를 쓸 권한(Contents: Read and write)이 있어야 해요. 토큰을 바꾼 뒤 다시 올려 주세요. 내 수정은 그대로 남아 있어요.</p>
          : null}
      </form>
      {isConfirming
        ? (
          <ConfirmDialog
            title="기본 코드에 바로 올릴까요?"
            confirmLabel="바로 올리기"
            isPending={false}
            onClose={(): void => setIsConfirming(false)}
            onConfirm={(): void => {
              setIsConfirming(false);
              upload();
            }}
          >
            <p>
              고친 파일 <span className="data">{paths.length}</span>개를 기본 코드(<code className="data">{branch}</code>)에 올려요.
              테스트와 리뷰 없이 바로 반영되고, 올린 뒤에는 여기서 되돌릴 수 없어요.
            </p>
          </ConfirmDialog>
        )
        : null}
      {revertPath === null
        ? null
        : (
          <ConfirmDialog
            title="이 파일에서 고친 내용을 버릴까요?"
            confirmLabel="버리기"
            isPending={false}
            onClose={(): void => setRevertPath(null)}
            onConfirm={(): void => {
              setDrafts((set: DraftSet) => withoutDrafts(set, [revertPath]));
              setRevertPath(null);
            }}
          >
            <p><code className="data">{revertPath}</code> 를 올라가 있는 코드로 되돌려요. 버린 내용은 되살릴 수 없어요.</p>
          </ConfirmDialog>
        )}
    </section>
  );
}

const hasLabel = (labels: readonly Label[], ...names: readonly string[]): boolean =>
  labels.some((label: Label) => names.includes(label.name));

interface UncheckedNoticeProps {
  readonly detail: IssueDetail;
  // 테스트와 리뷰를 거치지 않은 맨 앞 커밋
  readonly sha: string;
  // 이 브라우저에서 방금 올린 커밋이면 true. 아니면 리뷰 표식으로 알아낸 것이다(누가 올렸는지 모른다)
  readonly isMine: boolean;
  // 뜰 때 키보드 포커스를 데려올지. 커밋을 올린 바로 뒤에만 켠다(커밋 칸이 사라져 포커스가 갈 곳을 잃는다)
  readonly focusOnShow?: boolean;
  // 안내를 닫는 길. 내가 올린 커밋의 안내에만 있다
  readonly onDismiss?: () => void;
}

/**
 * 맨 앞 커밋이 아직 테스트와 리뷰를 거치지 않았다고 알립니다. 「파일」 화면(이슈의 작업 브랜치를 볼 때)과 이슈의 「PR」 탭이 함께 써요.
 *
 * 엔진은 사람이 작업 브랜치에 직접 올린 커밋에 테스터와 리뷰어를 다시 돌리지 않아요(템플릿 워크플로에 pull_request 트리거가 없어요).
 * PR 의 통과 라벨도 그대로 남으므로, 여기서 그 사실과 다시 돌리는 길을 알려요.
 */
export function UncheckedNotice({ detail, sha, isMine, focusOnShow = false, onDismiss }: UncheckedNoticeProps): JSX.Element {
  const pullRequest = detail.pullRequest;
  const sectionRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (focusOnShow) {
      sectionRef.current?.focus();
    }
    // 뜰 때 한 번만 옮긴다
  }, []);
  return (
    <section ref={sectionRef} className={styles.unchecked} tabIndex={-1} aria-label="검사를 거치지 않은 커밋 안내">
      <p role="status">
        {isMine
          ? (
            <>
              <strong>커밋 <code className="data">{sha.slice(0, 7)}</code> 를 작업 브랜치에 올렸어요.</strong>{" "}
              이 커밋은 아직 테스트와 리뷰를 거치지 않았어요. 사람이 직접 올린 커밋에는 테스터와 리뷰어가 자동으로 다시 돌지 않아요.
              {pullRequest !== null && hasLabel(pullRequest.labels, EngineLabel.PASSED, EngineLabel.CI)
                ? " PR 에 남아 있는 「통과」 표시는 이 커밋을 올리기 전의 결과예요."
                : null}
            </>
          )
          : (
            <>
              <strong>리뷰 뒤에 올라온 커밋이 있어요.</strong>{" "}
              마지막 커밋 <code className="data">{sha.slice(0, 7)}</code> 는 테스트와 리뷰를 거치지 않았어요.
              「통과」 표시는 그 커밋이 올라오기 전의 결과예요. 병합하기 전에 테스트와 리뷰를 다시 돌려 주세요.
            </>
          )}
      </p>
      {pullRequest === null
        ? <p>아직 PR 이 없어요. Claude 가 이 이슈를 다시 시작해 PR 을 열면, 그때 테스트와 리뷰가 내 커밋까지 함께 봐요.</p>
        : <RunChecks pr={pullRequest.number} label="테스트와 리뷰 다시 돌리기" />}
      {onDismiss === undefined ? null : <button type="button" className={styles.dismiss} onClick={onDismiss}>이 안내 닫기</button>}
    </section>
  );
}
