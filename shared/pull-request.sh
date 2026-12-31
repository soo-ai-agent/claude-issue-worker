read_pr() {
  local skipped_work="$1" head_repository
  if ! call_github_api GET "pulls/${PR_NUMBER}" > /tmp/pr.json; then
    cat /tmp/pr.json >&2
    stop_with_message "PR #${PR_NUMBER} 을 읽지 못했어요"
  fi
  head_repository=$(read_pr_field head_repository)
  if [ "$head_repository" != "$GITHUB_REPOSITORY" ]; then
    if [ -z "$head_repository" ]; then
      head_repository="지워진 저장소"
    fi
    echo "포크에서 온 PR 이에요 (${head_repository}) — ${skipped_work}하지 않아요"
    exit 0
  fi
  TARGET_BRANCH=$(read_pr_field target_branch)
  SOURCE_BRANCH=$(read_pr_field source_branch)
  read_pr_field title_and_body > /tmp/request.md
}

read_pr_field() {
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

IMPACT_JSON=""

save_impact() {
  local target_branch="$1" json_file exit_codes
  rm -f /tmp/impact.md
  : > /tmp/impact.err
  # 이전 실행이 남긴 파일이나 Claude 가 고친 파일을 읽지 않게 새 임시 파일로 받아 곧바로 변수로 옮긴다
  json_file=$(mktemp) || json_file=/dev/null
  # 지워진 파일도 넘겨야 impact.js 가 partial 로 답한다
  git diff --name-only -z "origin/${target_branch}...HEAD" 2>> /tmp/impact.err \
    | run_without_secrets env "IMPACT_JSON_FILE=$json_file" timeout 60 node "$SHARED_DIR/impact.js" --stdin0 \
      > /tmp/impact.md 2>> /tmp/impact.err
  exit_codes="${PIPESTATUS[*]}"
  IMPACT_JSON=$(cat "$json_file")
  if [ "$json_file" != /dev/null ]; then
    rm -f "$json_file"
  fi

  if [ "$exit_codes" != "0 0" ]; then
    echo "영향 범위는 계산하지 않았어요 — $(get_no_impact_reason "$exit_codes") — 작업은 계속"
    clear_impact
  elif is_impact_empty; then
    echo "영향 범위: 바뀐 파일 중 import 를 추적할 파일이 없어요 — 싣지 않음"
    clear_impact
  else
    echo "영향 범위: $(head -n 1 /tmp/impact.md)"
  fi
  return 0
}

clear_impact() {
  rm -f /tmp/impact.md
  IMPACT_JSON=""
}

get_no_impact_reason() {
  local exit_codes="$1"
  case "$exit_codes" in
    "0 2")   echo "JS/TS 저장소가 아니거나 typescript 가 없어요" ;;
    "0 124") echo "60초 안에 끝나지 않았어요" ;;
    *)       echo "실패(종료 코드 ${exit_codes}): $(grep -m 1 . /tmp/impact.err | cut -c 1-300)" ;;
  esac
}

# 지워진 파일이 있으면 그 파일을 쓰던 곳이 깨질 수 있어 빈 것으로 보지 않는다
is_impact_empty() {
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
