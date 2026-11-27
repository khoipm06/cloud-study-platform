#!/usr/bin/env bash
set -euo pipefail
umask 077

install_dir=/opt/cloud-study-judge0
release=v1.13.1

compose() {
  docker compose --project-directory "$install_dir" -f "$install_dir/docker-compose.yml" "$@"
}

check_runner() {
  python3 - "$install_dir/judge0.conf" <<'PY'
import json
import re
import sys
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, build_opener, ProxyHandler

match = re.search(r'^AUTHN_TOKEN=([a-f0-9]{64})$', Path(sys.argv[1]).read_text(), re.M)
if not match:
    sys.exit("Chạy setup để tạo token Judge0.")
token = match.group(1)
opener = build_opener(ProxyHandler({}))

def request(path, payload=None, authorized=True):
    headers = {"Content-Type": "application/json"}
    if authorized:
        headers["X-Auth-Token"] = token
    data = json.dumps(payload).encode() if payload is not None else None
    with opener.open(Request("http://127.0.0.1:2358" + path, data=data, headers=headers), timeout=5) as response:
        return json.load(response)

for attempt in range(30):
    try:
        config = request("/config_info")
        break
    except (URLError, TimeoutError):
        if attempt == 29:
            sys.exit("Judge0 chưa sẵn sàng. Kiểm tra docker compose ps trên máy EC2.")
        time.sleep(2)

if config.get("enable_network") is not False or config.get("allow_enable_network") is not False:
    sys.exit("Judge0 chưa tắt quyền dùng mạng của bài nộp.")
for path, payload in (("/authenticate", {}), ("/submissions/batch", {"submissions": []})):
    try:
        request(path, payload, authorized=False)
        sys.exit("Judge0 chưa yêu cầu token tại " + path)
    except HTTPError as error:
        if error.code not in (401, 403):
            raise

languages = request("/languages")
if not any(item["id"] == 71 and item["name"].startswith("Python") for item in languages):
    sys.exit("Judge0 thiếu runtime Python tương thích.")

submission = {
    "language_id": 71,
    "source_code": "a, b = map(int, input().split())\nprint(a + b)",
    "stdin": "2 3\n",
    "enable_network": False,
    "cpu_time_limit": 2,
    "wall_time_limit": 5,
    "memory_limit": 65536,
    "stack_limit": 32768,
    "max_file_size": 512,
    "max_processes_and_or_threads": 1,
    "number_of_runs": 1,
}
accepted, wrong = request("/submissions/batch?base64_encoded=false", {
    "submissions": [{**submission, "expected_output": "5\n"}, {**submission, "expected_output": "6\n"}]
})
tokens = [accepted["token"], wrong["token"]]
for attempt in range(25):
    results = request("/submissions/batch?tokens=" + ",".join(tokens) + "&fields=token,status")["submissions"]
    statuses = {item["token"]: item["status"]["id"] for item in results}
    if all(statuses.get(token, 0) > 2 for token in tokens):
        if [statuses[token] for token in tokens] != [3, 4]:
            sys.exit("Phép thử chấm bài chưa đạt. Mã trạng thái " + str([statuses[token] for token in tokens]))
        print("Judge0 đã chấm đúng 2 trường hợp Python và yêu cầu token.")
        break
    time.sleep(2)
else:
    sys.exit("Judge0 chưa trả kết quả trong thời gian kiểm tra.")
PY
}

if [[ "${1:-}" == tunnel ]]; then
  command -v cloudflared >/dev/null || { echo 'Cài cloudflared theo hướng dẫn trước khi mở tunnel.' >&2; exit 1; }
  exec cloudflared tunnel --url http://127.0.0.1:2358
fi

if (( EUID != 0 )); then
  echo 'Chạy setup hoặc check bằng sudo trên máy EC2 dành riêng cho Judge0.' >&2
  exit 1
fi
case "${1:-}" in
  check) check_runner; exit ;;
  setup) ;;
  *) echo "Cách dùng $0 setup | check | tunnel" >&2; exit 2 ;;
esac

for program in docker curl unzip python3; do
  command -v "$program" >/dev/null || { echo "Cần cài $program." >&2; exit 1; }
done
docker compose version >/dev/null
if [[ "$(uname -m)" != x86_64 || "$(docker info --format '{{.CgroupVersion}}')" != 1 ]]; then
  echo 'Dùng Ubuntu 22.04 x86_64 và cgroup v1 theo yêu cầu của Judge0 CE.' >&2
  exit 1
fi

if [[ ! -e "$install_dir" ]]; then
  staging="$(mktemp -d)"
  trap 'rm -rf -- "$staging"' EXIT
  curl --fail --silent --show-error --location --max-time 120 \
    "https://github.com/judge0/judge0/releases/download/$release/judge0-$release.zip" \
    --output "$staging/release.zip"
  unzip -q "$staging/release.zip" -d "$staging"
  python3 - "$staging/judge0-$release" <<'PY'
from pathlib import Path
import re
import secrets
import sys

root = Path(sys.argv[1])
compose = root / "docker-compose.yml"
contents = compose.read_text()
contents, changed = re.subn(r"(?m)^([ \t]*-[ \t]*)['\"]?2358:2358['\"]?[ \t]*$", r'\1"127.0.0.1:2358:2358"', contents)
if changed != 1:
    sys.exit("Không nhận diện được cổng trong bản phát hành Judge0.")
compose.write_text(contents)

file = root / "judge0.conf"
values = {
    "REDIS_PASSWORD": secrets.token_hex(32),
    "POSTGRES_PASSWORD": secrets.token_hex(32),
    "AUTHN_HEADER": "X-Auth-Token",
    "AUTHN_TOKEN": secrets.token_hex(32),
    "AUTHZ_TOKEN": secrets.token_hex(32),
    "ALLOW_ENABLE_NETWORK": "false",
    "ENABLE_NETWORK": "false",
}
contents = file.read_text()
for name, value in values.items():
    contents, changed = re.subn(rf"(?m)^{name}=.*$", f"{name}={value}", contents)
    if not changed:
        sys.exit(f"Bản phát hành thiếu cấu hình {name}.")
file.write_text(contents)
PY
  install -d -m 700 "$install_dir"
  install -m 600 "$staging/judge0-$release/docker-compose.yml" "$staging/judge0-$release/judge0.conf" "$install_dir/"
fi

# Block startup if a previously edited Compose file publishes the API publicly.
if ! compose config --format json | python3 -c '
import json, sys
services=json.load(sys.stdin)["services"]
ports=[port for service in services.values() for port in service.get("ports", [])]
api=[port for port in ports if int(port["target"]) == 2358]
sys.exit(0 if len(api) == 1 and all(port.get("host_ip") == "127.0.0.1" for port in ports) else 1)
'; then
  echo 'Các cổng của Judge0 cần được liên kết với localhost.' >&2
  exit 1
fi
compose up -d db redis
sleep 10
compose up -d
check_runner
echo 'Cấu hình Judge0 ở /opt/cloud-study-judge0/judge0.conf.'
echo 'Sau khi xác nhận được phép chạy demo, dùng lệnh tunnel trong phiên riêng.'
