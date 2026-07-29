#!/usr/bin/env bash
# daily-backup.sh — 每日全量备份（T2.1）
#
# 流程：
#   1. 调用 ts-node 跑 backupService.runDailyBackup()（推荐）
#   2. 失败时打印详细错误 + exit 1（让 cron / CI 能捕获）
#   3. 成功后清理 >30 天旧备份
#
# 用法：
#   ./scripts/daily-backup.sh           # 跑今日
#   ./scripts/daily-backup.sh upload    # 跑完顺手丢到 OSS（依赖 mc CLI）
#   ./scripts/daily-backup.sh encrypt   # GPG 加密（env: BACKUP_PASSPHRASE）
#
# 定时（crontab 示例）：
#   10 2 * * * cd /path/to/server && ./scripts/daily-backup.sh encrypt upload >> /var/log/backup.log 2>&1
#
# Docker 内：
#   docker exec myself-api node dist/scripts/backup.js daily
# （前提：API 容器装了 mysql-client）
#
# 依赖：
#   - Node.js 20+
#   - mysql-client（提供 mysqldump）
#   - .env 必须有 DB_HOST/DB_USER/DB_PASSWORD/DB_NAME

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVER_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
ACTION="${1:-backup}"
LOCK_FILE="/tmp/xiuxian-backup.lock"

# 防止并发跑（30 秒内不重复）
if [ -f "$LOCK_FILE" ] && [ "$(($(date +%s) - $(stat -c %Y "$LOCK_FILE" 2>/dev/null || echo 0)))" -lt 30 ]; then
  echo "[daily-backup] Another backup is in progress; skip" >&2
  exit 0
fi
touch "$LOCK_FILE"
trap "rm -f $LOCK_FILE" EXIT

cd "$SERVER_ROOT"

# 加载 .env（避免 mysql 密码写死命令行）
if [ -f ".env" ]; then
  set -a; . ./.env; set +a
fi

# 探测 mysqldump
if ! command -v mysqldump >/dev/null 2>&1; then
  echo "[daily-backup] ❌ mysqldump not in PATH" >&2
  echo "[daily-backup]  install: apt install default-mysql-client | apk add mysql-client | choco install mysql" >&2
  exit 1
fi

echo "[daily-backup] start at $(date -Iseconds) action=$ACTION"

run_node() {
  if command -v npx >/dev/null 2>&1; then
    npx ts-node "$@"
  elif [ -x "node_modules/.bin/ts-node" ]; then
    ./node_modules/.bin/ts-node "$@"
  else
    echo "[daily-backup] ❌ ts-node not found; run 'npm install'" >&2
    exit 1
  fi
}

# 1. 跑全量
echo "[daily-backup] → runDailyBackup"
BACKUP_OUTPUT=$(run_node scripts/backup.ts daily 2>&1) || {
  echo "[daily-backup] ❌ backup failed:" >&2
  echo "$BACKUP_OUTPUT" >&2
  exit 1
}
echo "$BACKUP_OUTPUT"

# 提取最新备份文件路径（脚本输出 '✅ Daily backup: /path/to/file.gz'）
BACKUP_FILE=$(echo "$BACKUP_OUTPUT" | grep -oE 'Daily backup: [^ ]+' | tail -n1 | awk '{print $3}')
if [ -z "${BACKUP_FILE:-}" ] || [ ! -f "$BACKUP_FILE" ]; then
  echo "[daily-backup] ❌ cannot locate backup file from output" >&2
  exit 1
fi

# 2. encrypt（可选）
if [ "$ACTION" = "encrypt" ] || [ "$ACTION" = "all" ] || [ "$ACTION" = "upload" ]; then
  if [ -z "${BACKUP_PASSPHRASE:-}" ]; then
    echo "[daily-backup] ⚠️  BACKUP_PASSPHRASE not set, skipping encrypt" >&2
  elif ! command -v gpg >/dev/null 2>&1; then
    echo "[daily-backup] ⚠️  gpg not in PATH, skipping encrypt" >&2
  else
    echo "[daily-backup] → encrypt $BACKUP_FILE"
    run_node scripts/backup.ts encrypt "$BACKUP_FILE" "$BACKUP_PASSPHRASE" || {
      echo "[daily-backup] ❌ encrypt failed" >&2
      exit 1
    }
  fi
fi

# 3. upload（可选）— 需要 mc (MinIO/OSS 客户端) + 已配置 alias
if [ "$ACTION" = "upload" ] || [ "$ACTION" = "all" ]; then
  if ! command -v mc >/dev/null 2>&1; then
    echo "[daily-backup] ⚠️  mc (MinIO client) not in PATH, skipping upload" >&2
  else
    TARGET="xiuxian-backups/$(date +%Y%m%d)/$(basename "$BACKUP_FILE").gpg"
    echo "[daily-backup] → mc cp $BACKUP_FILE.gpg local/$TARGET"
    mc cp "$BACKUP_FILE.gpg" "local/$TARGET" || {
      echo "[daily-backup] ❌ upload failed" >&2
      exit 1
    }
    echo "[daily-backup] ✅ uploaded to local/$TARGET"
  fi
fi

# 4. cleanup
echo "[daily-backup] → prune old (>30d)"
run_node scripts/backup.ts prune 30

echo "[daily-backup] done at $(date -Iseconds)"
