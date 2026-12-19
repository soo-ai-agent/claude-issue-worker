#!/bin/bash
# SessionStart(compact): /compact 로 대화가 요약된 뒤 꼭 다시 알아야 할 맥락을 넣어요.
# 이 훅이 stdout 에 쓴 글은 압축 뒤 대화 맨 앞에 붙어요.

cd "${CLAUDE_PROJECT_DIR:-$(pwd)}" 2>/dev/null || exit 0

echo "## 압축 뒤 다시 읽을 맥락"
echo
echo "- 프로젝트 규칙과 명령은 CLAUDE.md 에 있어요. 다음 작업 전에 다시 읽어 주세요."
if [ -f brain/Main.md ]; then
  echo "- 설계 결정과 작업 내역은 brain/Main.md 에서 시작해요. 아래는 그 앞부분이에요."
  echo
  head -n 40 brain/Main.md
fi
exit 0
