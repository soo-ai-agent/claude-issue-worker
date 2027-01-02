# 중간본 만들기와 올리기

이 문서는 작업 트리에 없는 중간본을 만들고, 그것을 인덱스에 올려 커밋을 쌓는 기본 방법을 정리합니다.
이름 바꾸기와 수십 개 파일에 걸친 변경은 [이름 바꾸기와 큰 리팩터링 쪼개기](renames-and-large-refactors.md)가 맡습니다.

- [시작 전 준비](#시작-전-준비)
- [파일 단위로 떨어질 때](#파일-단위로-떨어질-때)
- [한 파일 안에서 갈릴 때](#한-파일-안에서-갈릴-때)
- [중간본을 거꾸로 만들기](#중간본을-거꾸로-만들기)
- [임시 인덱스와 commit-tree](#임시-인덱스와-commit-tree)
- [worktree 에서 쌓아 옮겨 오기](#worktree-에서-쌓아-옮겨-오기)
- [남의 변경이 섞인 파일 올리기](#남의-변경이-섞인-파일-올리기)
- [git 명령의 함정](#git-명령의-함정)

## 시작 전 준비

- **최종본을 받아 둡니다.** 끝난 뒤 이 사본과 비교해 동일성을 증명합니다.

  ```bash
  git diff --name-only | tar cf <scratch>/final.tar -T -
  ```

- **되살릴 때는 저장소 루트에 한 번에 풉니다.** `tar xf <scratch>/final.tar -C <저장소 루트>` 를 씁니다.
  tar 안의 경로가 이미 저장소 기준이라, 하위 폴더를 따로 복사하면 루트에 남는 폴더가 생깁니다.
  되살린 직후 `git status --short | grep '^??'` 를 시작 때 목록과 비교합니다.
- **scratch 폴더는 작업마다 새 이름으로 만듭니다.** 앞 세션이 남긴 같은 이름의 스크립트가 대신 돌 수 있습니다.
- **스크립트에 `--dry` 모드를 둡니다.** 커밋 대신 `git reset -q` 를 하게 해, 모든 단언이 통과하는지와 그룹 목록을 먼저 봅니다.
- **옛 HEAD 와 커밋 해시 목록을 파일로 남깁니다.** 도중에 대화가 압축돼도 `old-head.txt` 와 `hashes.txt` 만 읽고 이어 갈 수 있습니다.
- **스크립트는 저장소 루트에서 돌립니다.** `git show HEAD:<경로>` 는 현재 폴더 기준이라 scratch 에서 부르면 실패합니다.

## 파일 단위로 떨어질 때

작업 트리를 건드리지 않고 인덱스만 씁니다.

```bash
git reset -q
git update-index --add --cacheinfo 100644,$(git hash-object -w <path>),<path>
git commit -F <메시지 파일>
```

- 그룹마다 올리고 커밋하기를 반복합니다.
  삭제는 `git update-index --force-remove <path>` 로 올립니다.
- 한 파일의 중간 상태가 과거 커밋과 같으면 `git rev-parse <커밋>:<path>` 의 blob 을 같은 방식으로 올립니다.
- 처음에 파일별 `git hash-object` 값을 적어 두고 끝에 `HEAD:<path>` 와 비교하면 동일성 검증까지 한 스크립트로 끝납니다.

## 한 파일 안에서 갈릴 때

`git add -p` 를 대화형으로 돌리지 않고 스크립트로 합니다.
작업 트리는 되돌리지 않고 인덱스만으로 쌓는 쪽이 안전합니다.

### 치환 사슬

1. `s0 = git show HEAD:<path>` 에서 출발합니다.
2. 커밋마다 `s1 = sub(s0, old, new)`, `s2 = sub(s1, ...)` 처럼 치환을 누적합니다.
3. 마지막에 `assert s_last == 최종본` 을 겁니다.
4. 단계마다 `git hash-object -w --stdin` 으로 blob 을 만들어 `update-index --add --cacheinfo` 로 올리고 커밋합니다.

- 치환은 반드시 `assert s.count(old) == 1` 로 유일성을 확인합니다.
  같은 문장이 여러 번 나오면 엉뚱한 곳이 바뀝니다.
- 사슬의 합이 최종본과 다르면 커밋 전에 멈추므로 일부만 적용되는 일이 없습니다.
- hunk 에서 `old` 와 `new` 를 만들 때는 접두사가 공백이나 `-` 인 줄이 `old`, 공백이나 `+` 인 줄이 `new` 입니다.
- 한 hunk 안에 주제가 섞였으면 hunk 전체가 아니라 그 안의 문단이나 표 한 줄만 골라 치환합니다.

커밋 스크립트에서 쓰는 작은 헬퍼입니다.

```bash
put() { h=$(git hash-object -w "$2"); git update-index --add --cacheinfo 100644,"$h","$1"; }
```

### hunk 를 골라 올리기

앞쪽 hunk 몇 개만 올릴 때 가장 짧은 방법입니다.
K 는 올릴 hunk 수에 1을 더한 값입니다.

```bash
git diff -- <f> | awk '/^@@/{n++} n<K' > <scratch>/part.patch
cat <scratch>/part.patch
git apply --cached <scratch>/part.patch
```

- 패치는 파일로 만들어 눈으로 본 뒤 넘깁니다.
  셸 따옴표 안에서 잘라 만들면 빈 패치가 넘어가 `git apply` 가 멈춥니다.

여러 커밋에 걸쳐 hunk 를 고를 때는 기준을 시작 커밋 하나에 고정합니다.

1. `git diff -U0 <시작커밋> -- <f>` 로 hunk 목록을 한 번만 뽑습니다.
2. 커밋마다 `git show <시작커밋>:<f>` 에 누적 선택 집합을 적용해 중간본을 만듭니다.
   예: `{2}`, `{2,3}`, `{2,3,4,5}`
3. 아래쪽 hunk 부터 적용합니다.

- `git diff` 나 `HEAD` 를 기준으로 쓰면 커밋할 때마다 기준이 움직여 hunk 번호가 밀리고, 다른 주제의 hunk 가 조용히 실립니다.
- 시작 전에 "모든 hunk 선택 == 최종본"을 단언합니다.
- 커밋마다 `git show --stat HEAD` 의 줄 수가 예상과 맞는지 봅니다.
  어긋나면 `git reset --soft HEAD~1` 후 다시 쌓습니다.

### 모양으로 가를 수 있는 변경

빈 줄 제거나 간격 추가처럼 모양으로 판정되는 변경이 의미 변경과 한 파일에 섞였을 때는 문자열 치환 대신 조건으로 가릅니다.

- HEAD 본과 최종본을 `difflib.SequenceMatcher(autojunk=False)` 로 대조해, 조건에 맞는 변경 묶음만 적용한 blob 을 올립니다.
- 여러 파일의 문서 정리는 바뀐 조각을 종류로 나눠 누적합니다.

| 종류     | 뜻                      |
|----------|-------------------------|
| `layout` | 공백과 줄바꿈만 바뀜    |
| `space`  | 줄바꿈 없이 공백만 바뀜 |
| `word`   | 글자가 바뀜             |
| `fix`    | 뜻이 바뀌는 한두 곳     |

- 커밋마다 `{layout}`, `{layout, space}`, 거기에 `word`, 거기에 `fix` 를 적용한 내용을 올립니다.
- 뜻이 바뀐 줄은 `style` 에 묻지 않고 `fix` 로 따로 뺍니다.

### 줄 범위로 지우기

한 파일을 역할별로 지워 나갈 때 씁니다.

1. 원본 커밋의 파일을 `cat -n` 으로 읽고 역할별 줄 범위 집합(`set(range(a, b+1))`)을 정합니다.
2. 범위는 원본 커밋 하나에 고정합니다.
   단계 N 은 1부터 N 까지 집합의 합을 원본에서 뺍니다.
3. 집합끼리 겹치지 않는지, 마지막 단계의 합이 지울 전체 범위와 같은지 단언합니다.

- 앞 커밋 결과를 기준으로 줄 번호를 다시 세면 번호가 밀립니다.
- 다른 파일의 import 와 호출은 `assert s.count(old) == 1` 치환으로 지웁니다.

## 중간본을 거꾸로 만들기

최종본에서 뒤 커밋의 몫을 빼는 쪽이 짧을 때가 있습니다.

| 상황                                      | 만드는 법                                                  |
|-------------------------------------------|------------------------------------------------------------|
| 뒤 커밋이 절을 새로 더한다                | 최종본을 절 경계 표식 앞에서 자른다                        |
| 뒤 커밋이 간격만 더한다                   | `final.replace(<표식>, "")` 로 뺀다                        |
| 여러 커밋이 한 파일을 나눠 가진다         | 최종본에서 블록을 하나씩 지운다                            |
| 공용 타입 파일이 커밋마다 하나씩 늘어난다 | 최종본을 다음 커밋이 더한 `export type` 앞에서 자른다      |
| 뒤 커밋이 지운 줄이 앞 커밋에는 남아 있다 | 최종본에 지운 줄을 되붙이는 치환 짝을 단계마다 덜 적용한다 |

- 자르는 표식이 한 번만 나오는지 단언합니다.
- 뺄 표식이 HEAD 에 원래 없었는지 단언합니다.
- 블록을 지울 때는 단계마다 `{` 와 `}` 개수가 같은지 확인합니다.
- 절을 옮기는 커밋은 문서를 나누는 커밋 뒤에 둡니다.
  옮겨 갈 파일이 먼저 있어야 합니다.

### 미리 사본을 남깁니다

- 커밋하지 않은 변경이 있는 파일을 다음 요청으로 또 고치게 되면, 고치기 전에 그 파일을 scratch 에 복사해 둡니다.
  예: `<이름>.<앞단계>.ts`
- 사본이 곧 앞 커밋의 중간본이라 나중에 거꾸로 만들 필요가 없습니다.
- 세션 중 변환을 스크립트로 했다면 그 스크립트를 HEAD 본에 다시 돌려 중간본을 만듭니다.
- 변환 스크립트를 여러 번 돌리는 큰 작업은 돌리기 직전마다 스냅샷을 뜹니다.

  ```bash
  git ls-files -co --exclude-standard src | tar cf <scratch>/before-<단계>.tar -T -
  ```

## 임시 인덱스와 commit-tree

가장 안전한 방법입니다.
본 인덱스, 작업 트리, 브랜치를 건드리지 않고 사슬을 다 만든 뒤 브랜치를 마지막에 옮깁니다.
사용자의 stage 상태가 그대로 남고, 중간에 멈춰도 되돌릴 것이 없습니다.

1. `GIT_INDEX_FILE=<scratch>/index` 를 쓰는 git 호출만 따로 두고 `git read-tree HEAD` 로 채웁니다.
2. 그룹마다 blob 을 올리고 `write-tree`, `commit-tree <tree> -p <parent>` 순으로 커밋을 만듭니다.
   메시지는 stdin 이나 `-F` 로 넘기고, 커밋 해시는 파일에 적습니다.
3. 마지막 커밋과 작업 트리를 `git diff --stat <마지막> -- <경로>` 로 대조해 비어 있는지 봅니다.
4. 커밋마다 worktree 에서 검사합니다.
   방법은 [검증](verification.md)에 있습니다.
5. 모두 통과한 뒤에만 브랜치를 옮깁니다.

   ```bash
   git update-ref refs/heads/<branch> <마지막> <옛HEAD>
   git reset -q
   ```

### 사슬을 만들기 전에

"커밋별 변경의 합 == 작업 트리"를 경로 단위로 단언합니다.
커밋마다 `{경로: 내용 또는 None}` 사전을 만들고 두 목록이 모두 비어야 넘어갑니다.

- `missing`: `git status --porcelain -uall` 의 경로 가운데 어느 커밋 사전에도 없는 것
- `bad`: 사전의 마지막 값이 작업 트리와 다르거나, 삭제(`None`)인데 파일이 남아 있는 것

파일 목록(`git diff --name-only HEAD`)은 임시 인덱스 환경변수 없이 뽑습니다.
비어 있는 임시 인덱스를 기준으로 비교하면 저장소 전체가 목록에 들어옵니다.

### 브랜치를 옮길 때

- **`update-ref` 의 셋째 인자(옛 HEAD)를 꼭 줍니다.** 사슬을 만드는 사이에 누가 같은 브랜치에 커밋했으면 git 이 거부해,
  남의 커밋을 조용히 덮지 않습니다.
- **거부되면 멈추고 보고합니다.** `git log --oneline <옛HEAD>..HEAD` 로 그쪽 커밋을 보이고, 내 사슬과 다른 점을 짚은 뒤 교체할지 묻습니다.
- **교체를 승인받았고 push 전이면** `git update-ref refs/heads/<branch> <내 마지막> <그쪽 tip>` 을 합니다.
  내 사슬의 부모가 그쪽 커밋들의 부모와 같은지 `git merge-base` 로 먼저 확인합니다.
- **커밋 요청 직후 HEAD 가 움직였으면** 사슬을 만들기 전에 `git log` 와 `git status` 로 남은 변경을 다시 뽑습니다.
  이미 커밋된 변경으로 사슬을 만들면 같은 변경이 두 번 들어갑니다.
- **옮긴 뒤 `git status --short` 에 남는 파일이 있으면** 사슬 쪽과 작업 트리 쪽 중 어느 것이 맞는지 봅니다.
  작업 트리 쪽이 틀렸으면 `git checkout -- <f>` 로 맞추고 보고합니다.

### 사용자가 stage 해 둔 파일이 있으면

`git reset -q` 는 stage 를 풀어 버립니다.
대신 이렇게 합니다.

```bash
git ls-files -s $(git diff --cached --name-only) > <scratch>/staged-index.txt
git update-ref refs/heads/<branch> <마지막> <옛HEAD>
git read-tree <마지막>
git update-index --index-info < <scratch>/staged-index.txt
git diff --cached --name-status
```

마지막 명령의 출력이 원래 목록과 같은지 봅니다.

### 임시 인덱스로 `git commit` 을 썼다면

HEAD 는 움직이지만 본 인덱스는 옛 HEAD 그대로라, `git status` 에 방금 커밋한 변경이 거꾸로 보입니다.

1. `git diff --name-only <옛HEAD> HEAD` 로 커밋한 경로를 뽑아 `git reset -q -- <경로들>` 을 합니다.
2. 그래도 `A` 로 남는 경로는 `git rm -q --cached` 를 합니다.
3. `git diff --cached --name-status` 가 사용자가 원래 stage 해 둔 목록과 같은지 확인합니다.

## worktree 에서 쌓아 옮겨 오기

중간 상태를 진짜 커밋으로 만들어 검사한 뒤 본 트리로 옮기는 방법입니다.

1. `git worktree add --detach <wt> HEAD` 로 만들고 `node_modules` 를 심볼릭 링크로 겁니다.
2. 단계마다 중간본을 쓰고 검사한 뒤 `git commit -qm "stage N"` 을 합니다.
   커밋 해시는 만든 직후 파일에 적습니다.
3. 본 트리로 옮깁니다.

| 상황                                      | 옮기는 법                                                                   |
|-------------------------------------------|-----------------------------------------------------------------------------|
| 사슬의 마지막 tree 가 본 작업 트리와 같다 | `git reset -q --soft <마지막>` 뒤 `git reset -q`                            |
| 메시지를 새로 붙여야 한다                 | 커밋마다 `commit-tree` 로 같은 tree 에 메시지를 붙이고 `update-ref` 로 옮김 |
| 단계마다 경로를 골라 옮긴다               | `git restore --source=<stage 해시> --staged --worktree -- <경로들>` 뒤 커밋 |

- 옮기기 전에 세 가지를 확인합니다.
  HEAD 가 옛 HEAD 그대로인지, stage 된 것이 없는지, 옛 HEAD 가 사슬의 조상인지입니다.

  ```bash
  [ "$(git rev-parse HEAD)" = "$(cat old-head.txt)" ] && [ -z "$(git diff --cached --name-only)" ] && \
    git merge-base --is-ancestor HEAD <마지막> && git reset -q <마지막>
  ```

- 같은 tree 에 메시지를 붙이는 방법입니다.

  ```bash
  P=<옛HEAD>
  for c in $(cat hashes.txt); do
    P=$(git commit-tree $(git rev-parse $c^{tree}) -p $P -F msg-$i.txt)
  done
  git update-ref refs/heads/<branch> $P <옛HEAD> && git reset -q
  ```

- stage 커밋은 적어 둔 해시로만 가리킵니다.
  worktree 에서 다른 커밋을 checkout 하면 `HEAD~N` 이 다른 커밋을 가리킵니다.
  놓쳤으면 `git -C <wt> reflog` 에서 되찾습니다.
- 끝나면 `git worktree remove --force <wt>` 로 지웁니다.
  임시 브랜치를 만들었으면 `git branch -D` 로 지웁니다.

## 남의 변경이 섞인 파일 올리기

- **내 변경이 한두 줄이면** HEAD 본에서 그 줄만 바꾼 blob 을 올립니다.

  ```bash
  sha=$(git show HEAD:<f> | grep -v '<지운 줄>' | git hash-object -w --stdin)
  git update-index --cacheinfo 100644,$sha,<f>
  ```

- **내 변경이 여러 파일에 걸치고 남의 줄이 몇 개뿐이면** `git diff > all.patch` 뒤 패치에서 남의 줄만 손봅니다.
  - 남이 더한 줄(`+` 줄)은 지웁니다.
  - `-옛줄` 과 `+새줄` 짝은 옛줄 앞에 공백을 붙인 문맥 한 줄로 바꿉니다.
  - `git apply --cached --recount` 로 올린 뒤 `git diff` 에 남의 줄만 남았는지 봅니다.
- **사용자의 미커밋 수정이 있는 파일을 옮기거나 쪼갤 때는** 처음부터 변환을 "문자열을 받아 문자열을 돌려주는 함수"로 짭니다.
  커밋할 때 `git show HEAD:<옛경로>` 에 같은 함수를 돌려 새 경로에 올리면 리팩터링만 커밋되고, 사용자 수정은 새 경로에 unstaged 로 남습니다.

## git 명령의 함정

| 상황                                                | 지킬 것                                                                  |
|-----------------------------------------------------|--------------------------------------------------------------------------|
| `git mv` 로 이름을 바꾼 뒤 `git add`                | 새 경로만 넘긴다. 옛 경로를 섞으면 `git add` 전체가 멈춘다               |
| `git mv A B` 를 하려는데 `B` 가 빈 폴더로 남아 있다 | `rmdir B` 후 옮긴다. 그대로 옮기면 `B/A` 로 중첩된다                     |
| 없는 폴더로 `git mv`                                | 먼저 폴더를 만든다                                                       |
| `git rm` 으로 삭제를 stage 한 뒤 `git add -A`       | 지운 경로를 넘기지 않는다. 경로 오류로 전체가 멈춘다                     |
| 테스트 파일을 지운다                                | `git rm --cached` 를 쓰지 않고 `rm` 으로 지운 뒤 커밋 때 인덱스에 올린다 |
| untracked 파일을 비교에 넣고 싶다                   | `git add -N` 을 쓰지 않는다. 사용자의 stage 상태가 바뀐다                |

- `git add ... && git commit` 처럼 `&&` 로 잇습니다.
  `git add` 가 멈췄는데 커밋만 되면 내용 수정이 빠진 커밋이 생깁니다.
- 커밋 뒤 `git show --stat HEAD` 의 줄 수가 0 이 아닌지 봅니다.
- 옮긴 뒤 `find B -maxdepth 2` 로 폴더 깊이를 확인합니다.

### 남의 변경이 있는 폴더 옮기기

`git mv` 는 작업 트리에서 지워진 추적 파일에서 멈추고, `git add -A` 는 남의 변경까지 올립니다.
인덱스 항목을 같은 blob 으로 옮깁니다.

1. `git update-index --index-info` 에 옛 경로를 지우는 줄과 새 경로를 더하는 줄을 넘깁니다.
2. 작업 트리의 폴더는 파일 시스템에서 이름을 바꿉니다.
3. 이동에 따른 링크 수정은 인덱스 내용(`git show :<path>`)과 작업 트리 내용에 같은 치환을 각각 적용하고, 인덱스 쪽만 커밋합니다.

- 남의 변경은 새 경로에서 unstaged 로 그대로 남습니다.
- 보고에 "열린 편집기 탭은 새 경로로 다시 열 것"을 적습니다.
  옛 경로로 저장하면 옛 폴더가 되살아납니다.
