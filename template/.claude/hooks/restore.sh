#!/bin/bash
# guard-edit.sh 가 남긴 체크포인트를 보고 되돌려요.
#   bash .claude/hooks/restore.sh              체크포인트 목록 (최근 것부터)
#   bash .claude/hooks/restore.sh restore <ref> 그 시점의 변경을 지금 작업 트리에 다시 얹기

checkpoint_ref() {
  case "$1" in
    refs/claude/checkpoints/*) printf '%s' "$1" ;;
    refs/claude/checkpoints/*) printf '%s' "$1" ;;
    # guard-edit.sh 는 번호를 세 자리로 채워요(001). 1766100000-1 처럼 적어도 찾아요
    *-[0-9] | *-[0-9][0-9]) printf 'refs/claude/checkpoints/%s-%03d' "${1%-*}" "$((10#${1##*-}))" ;;
    *) printf 'refs/claude/checkpoints/%s' "$1" ;;
  esac
}

is_stash_commit() {
  [ "$(git rev-list --parents -n 1 "$1" | wc -w)" -ge 3 ]
}

list_checkpoints() {
  local ref name epoch files
  git for-each-ref --sort=-refname --format='%(refname)' refs/claude/checkpoints | while IFS= read -r ref; do
    name=${ref#refs/claude/checkpoints/}
    epoch=${name%%-*}
    files=0
    if is_stash_commit "$ref"; then
      files=$(git diff --name-only "${ref}^1" "$ref" | wc -l | tr -d ' ')
    fi
    printf '%s  %s  바뀐 파일 %s개\n' "$name" "$(date -d "@$epoch" '+%Y-%m-%d %H:%M:%S' 2>/dev/null || date -r "$epoch" '+%Y-%m-%d %H:%M:%S')" "$files"
  done
}

restore_checkpoint() {
  local ref
  ref=$(checkpoint_ref "$1")
  if ! git rev-parse -q --verify "$ref" >/dev/null; then
    echo "체크포인트가 없어요: $1" >&2
    return 1
  fi
  if ! is_stash_commit "$ref"; then
    echo "이 체크포인트는 커밋하지 않은 변경이 없던 때예요(커밋 $(git rev-parse --short "$ref")). 되돌릴 변경이 없어요." >&2
    return 1
  fi
  git stash apply "$(git rev-parse "$ref")"
}

case "$1" in
  "" | list) list_checkpoints ;;
  restore)
    if [ -z "$2" ]; then
      echo "되돌릴 체크포인트를 적어 주세요: restore.sh restore <ref>" >&2
      exit 1
    fi
    restore_checkpoint "$2"
    ;;
  *)
    echo "쓰는 법: restore.sh [list | restore <ref>]" >&2
    exit 1
    ;;
esac
