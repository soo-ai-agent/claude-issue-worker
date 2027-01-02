# 종류의 이름이 shared/issue-kinds.txt 와 같아야 한다
TEST_KIND="테스트 추가"

# 일꾼이 PR 본문에 이슈 글을 그대로 실으므로 이슈 글과 PR 본문 어느 쪽에서도 읽는다
read_issue_choices() {
  local text="$1"
  ISSUE_KIND=$(print_issue_choice kind "$text")
  ISSUE_KIND_RULE=$(print_issue_choice kind-rule "$text")
  AREA_SKILLS=$(print_issue_choice area-skills "$text")
  echo "이슈의 종류: ${ISSUE_KIND:-없음}, 분야의 스킬: ${AREA_SKILLS:-없음}"
}

print_issue_choice() {
  local question="$1" text="$2"
  printf '%s' "$text" | node "$SHARED_DIR/issue-choices.ts" "$question"
}

is_test_issue() {
  [ "$ISSUE_KIND" = "$TEST_KIND" ]
}
