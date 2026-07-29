#!/bin/bash
# gen_one_entity.sh <category> <entity_id> <poll_minutes>
# - 生成 entity 的 20 张图（跳过已存在）
# - 失败自动重试（最多 3 次）
# - 反复轮询直到 20/20
set -u

CAT="$1"
ENTITY="$2"
MAX_MIN="${3:-18}"

ROOT="e:/myself/xiuxian-main"
PROMPT_DIR="$ROOT/app/assets/images/_prompts/$CAT/$ENTITY"
OUT_DIR="$ROOT/app/assets/images/$CAT/$ENTITY"

[ ! -d "$PROMPT_DIR" ] && { echo "[ERR] missing prompts: $PROMPT_DIR"; exit 2; }
mkdir -p "$OUT_DIR"

export MINIMAX_API_KEY="$ANTHROPIC_AUTH_TOKEN"

attempt=1
max_attempts=3

while [ $attempt -le $max_attempts ]; do
  echo "===== $CAT/$ENTITY attempt $attempt/$max_attempts ====="

  # 生成缺失的
  for i in $(seq -w 1 20); do
    prompt_file=$(ls "$PROMPT_DIR/${i}_"*.json 2>/dev/null | head -1)
    [ -z "$prompt_file" ] && continue
    base=$(basename "$prompt_file" .json)
    output="$OUT_DIR/${base}.jpeg"
    [ -f "$output" ] && continue
    python "$ROOT/tools/generate_one.py" "$prompt_file" "$output" 2>&1 | grep -E "^\[" | head -2
    sleep 1
  done

  # 计算 missing
  missing=()
  for prompt_file in "$PROMPT_DIR"/*.json; do
    base=$(basename "$prompt_file" .json)
    [ ! -f "$OUT_DIR/${base}.jpeg" ] && missing+=("$base")
  done

  if [ ${#missing[@]} -eq 0 ]; then
    echo "[OK] $CAT/$ENTITY 20/20 after attempt $attempt"
    exit 0
  fi

  echo "[attempt $attempt] missing ${#missing[@]}: ${missing[*]}"
  attempt=$((attempt+1))
done

echo "[FAIL] $CAT/$ENTITY still has ${#missing[@]} missing after $max_attempts attempts"
for m in "${missing[@]}"; do echo "  MISS: $m"; done
exit 1
