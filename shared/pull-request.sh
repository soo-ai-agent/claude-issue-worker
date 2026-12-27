# PR 을 읽어 테스터와 리뷰어의 Claude 에게 줄 자료를 만든다. PR 의 요청, 바뀐 부분(diff), 영향 범위

# TARGET_BRANCH, SOURCE_BRANCH 와 /tmp/request.md(PR 의 제목과 본문)를 채운다
read_pr() {
  local skipped_work="$1" head_repository
  if ! github_api GET "pulls/${PR_NUMBER}" > /tmp/pr.json; then
    cat /tmp/pr.json >&2
    stop_with_message "PR #${PR_NUMBER} 을 읽지 못했어요"
  fi
  head_repository=$(pr_field head_repository)
  if [ "$head_repository" != "$GITHUB_REPOSITORY" ]; then
    if [ -z "$head_repository" ]; then
      head_repository="지워진 저장소"
    fi
    echo "포크에서 온 PR 이에요 (${head_repository}) — ${skipped_work}하지 않아요"
    exit 0
  fi
  TARGET_BRANCH=$(pr_field target_branch)
  SOURCE_BRANCH=$(pr_field source_branch)
  pr_field title_and_body > /tmp/request.md
}

pr_field() {
  local field_name="$1"
  node "$SHARED_DIR/read-pull-request.js" "$field_name"
}

save_diff() {
  local target_branch="$1"
  if ! git fetch origin "$target_branch"; then
    tell_pr_and_stop "바뀐 내용을 비교하지 못해 멈췄어요." "대상 브랜치(${target_branch})를 받지 못했어요." \
      "대시보드의 이 이슈 화면에서 「테스트와 리뷰 다시 돌리기」를 눌러 주세요."
  fi
  if ! git diff -W "origin/${target_branch}...HEAD" > /tmp/diff.full; then
    tell_pr_and_stop "바뀐 내용을 비교하지 못해 멈췄어요." "대상 브랜치(${target_branch})와 견주지 못했어요." \
      "대시보드의 이 이슈 화면에서 「테스트와 리뷰 다시 돌리기」를 눌러 주세요."
  fi
  head -c "$DIFF_MAX_BYTES" /tmp/diff.full > /tmp/diff.patch
}

# 영향 범위의 JSON. 테스터가 대시보드에 올린다. /tmp/impact.md 가 없으면 빈 값이다
IMPACT_JSON=""

# 바뀐 파일을 import 하는 파일을 /tmp/impact.md 와 IMPACT_JSON 에 담는다.
# 계산하지 못해도 작업은 막지 않는다: 둘 다 비우고 이유 한 줄만 남긴다
save_impact() {
  local target_branch="$1" json_file exit_codes
  rm -f /tmp/impact.md
  : > /tmp/impact.err
  # 실행마다 새로 만든 임시 파일로 받아 곧바로 변수로 옮긴다: 이전 실행이 남긴 파일이나 Claude 가 고친 파일을 읽을 일이 없다
  json_file=$(mktemp) || json_file=/dev/null
  # 지워진 파일도 넘긴다: 계산기가 「지워졌거나 목록에 없음」으로 세어 partial 로 답한다
  git diff --name-only -z "origin/${target_branch}...HEAD" 2>> /tmp/impact.err \
    | without_secrets env "IMPACT_JSON_FILE=$json_file" timeout 60 node "$SHARED_DIR/impact.js" --stdin0 \
      > /tmp/impact.md 2>> /tmp/impact.err
  exit_codes="${PIPESTATUS[*]}"
  IMPACT_JSON=$(cat "$json_file")
  if [ "$json_file" != /dev/null ]; then
    rm -f "$json_file"
  fi

  if [ "$exit_codes" != "0 0" ]; then
    echo "영향 범위는 계산하지 않았어요 — $(why_no_impact "$exit_codes") — 작업은 계속"
    forget_impact
  elif impact_is_empty; then
    echo "영향 범위: 바뀐 파일 중 import 를 추적할 파일이 없어요 — 싣지 않음"
    forget_impact
  else
    echo "영향 범위: $(head -n 1 /tmp/impact.md)"
  fi
  return 0
}

forget_impact() {
  rm -f /tmp/impact.md
  IMPACT_JSON=""
}

# exit_codes 는 git diff 와 계산기의 종료 코드다. 계산기는 돌 수 없는 저장소면 2 로 끝나고, timeout 은 시간이 다 되면 124 를 낸다
why_no_impact() {
  local exit_codes="$1"
  case "$exit_codes" in
    "0 2")   echo "JS/TS 저장소가 아니거나 typescript 가 없어요" ;;
    "0 124") echo "60초 안에 끝나지 않았어요" ;;
    *)       echo "실패(종료 코드 ${exit_codes}): $(grep -m 1 . /tmp/impact.err | cut -c 1-300)" ;;
  esac
}

# 문서만 바꾼 PR 처럼 추적할 것이 없으면 「빠졌을 수 있음」 잡음만 되니 싣지 않는다.
# 지워진 파일이 있으면 그 파일을 쓰던 곳이 깨질 수 있어 그대로 싣는다
impact_is_empty() {
  head -n 1 /tmp/impact.md | grep -q "추적한 것 0개 → 영향 0개" \
    && ! grep -q "지워졌거나 목록에 없음 [1-9]" /tmp/impact.md
}

print_diff_and_request() {
  echo "## DIFF"
  cat /tmp/diff.patch
  echo
  echo "## PR 요청"
  cat /tmp/request.md
  if [ -s /tmp/impact.md ]; then
    echo
    echo "## 영향 범위"
    cat /tmp/impact.md
  fi
}
