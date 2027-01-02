import sys

import yaml


def main() -> None:
    for path in sys.argv[1:]:
        settings = read_file(path)
        variables = settings.get("variables") or settings
        for name, value in variables.items():
            # 셸은 「이름」 같은 한글 변수 이름을 읽지 못한다
            if name.isascii() and name.isidentifier() and isinstance(value, str):
                print_export(name, value)


# safe_load 는 on 을 True 로 바꿔 "on" 비교가 어긋난다
def read_file(path: str) -> dict:
    try:
        with open(path) as file:
            return yaml.load(file, Loader=yaml.BaseLoader) or {}
    except OSError:
        print(f"설정 파일 없음({path}) — 엔진 기본값으로 돌아요", file=sys.stderr)
        return {}


def print_export(name: str, value: str) -> None:
    # 셸의 작은따옴표 글 안에서는 ' 를 '\'' 로 적는다
    safe_value = value.replace("'", "'\\''")
    print(f'if [ -z "${name}" ]; then')
    print(f"  export {name}='{safe_value}'")
    print("fi")


main()
