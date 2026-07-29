#!/usr/bin/env bash
# upload-to-oss.sh — 把备份丢到 MinIO/OSS（T2.3，Tiny）
#
# 用法：
#   ./scripts/upload-to-oss.sh file1 file2 ...
#   ./scripts/upload-to-oss.sh  # 默认上传 backups/*.gz.gpg
#
# mc alias：
#   本地 sandbox：mc alias set local http://minio:9000 access_key secret_key
#   生产 aliyun： mc alias set oss https://oss-cn-hangzhou.aliyuncs.com access_key secret_key
#   然后配置 MC_HOST_local / MC_HOST_oss 通过 CI secret 注入
#
# 目标 bucket：xiuxian-backups
# 路径： daily/YYYYMMDD/daily-...sql.gz.gpg、binlog/YYYYMMDD-HHMMSS/...sql

set -euo pipefail

ALIAS="${MC_ALIAS:-local}"
BUCKET="${BACKUP_BUCKET:-xiuxian-backups}"

if [ "$#" -eq 0 ]; then
  # 默认：上传所有未上传的 *.gpg 文件
  set -- server/backups/*.gpg
fi

if ! command -v mc >/dev/null 2>&1; then
  echo "[upload] ❌ mc (MinIO client) not in PATH" >&2
  echo "[upload]    install: https://min.io/download" >&2
  exit 1
fi

# 校验 alias 存在
if ! mc alias list 2>/dev/null | grep -q "^${ALIAS} "; then
  echo "[upload] ❌ mc alias '$ALIAS' not configured" >&2
  echo "[upload]    run: mc alias set ${ALIAS} <endpoint> <accesskey> <secretkey>" >&2
  exit 1
fi

# 校验 bucket 存在；不存在则尝试创建（启用 versioning + lifecycle）
if ! mc ls "${ALIAS}/${BUCKET}" >/dev/null 2>&1; then
  echo "[upload] creating bucket ${ALIAS}/${BUCKET}"
  mc mb "${ALIAS}/${BUCKET}"
  # 启用 versioning 防误删
  mc version enable "${ALIAS}/${BUCKET}" || true
  # lifecycle: 30 天后转 IA；365 天后 purge
  cat <<EOF | mc ilm import "${ALIAS}/${BUCKET}" || true
{
  "Rules": [
    {
      "ID": "xiuxian-backup-lifecycle",
      "Status": "Enabled",
      "Filter": { "Prefix": "" },
      "Transitions": [
        { "Days": 30, "StorageClass": "STANDARD_IA" }
      ],
      "Expiration": { "Days": 365 }
    }
  ]
}
EOF
fi

ok=0
fail=0
for file in "$@"; do
  if [ ! -f "$file" ]; then
    echo "[upload] ⚠️  skip non-file: $file" >&2
    continue
  fi

  BASENAME=$(basename "$file")
  if [[ "$BASENAME" == daily-* ]]; then
    DATE=$(echo "$BASENAME" | sed -E 's/^daily-([0-9]{8})-.*/\1/')
    TARGET="${ALIAS}/${BUCKET}/daily/${DATE}/${BASENAME}"
  elif [[ "$BASENAME" == binlog-* ]]; then
    TARGET="${ALIAS}/${BUCKET}/binlog/${BASENAME%.sql}.sql"
  else
    TARGET="${ALIAS}/${BUCKET}/misc/${BASENAME}"
  fi

  echo "[upload] → $TARGET"
  if mc cp "$file" "$TARGET"; then
    ok=$((ok+1))
    # 标记文件为已上传（防止下次重复）
    touch "${file}.uploaded"
  else
    fail=$((fail+1))
    echo "[upload] ❌ failed: $file" >&2
  fi
done

echo "[upload] done — ok=$ok fail=$fail"
exit $fail
