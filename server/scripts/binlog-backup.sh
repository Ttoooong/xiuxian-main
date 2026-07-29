#!/usr/bin/env bash
# binlog-backup.sh — binlog 增量备份（T2.2）
#
# 前提：
#   docker-compose.yml 的 myself-sql service 已加 binlog 参数：
#     command:
#       - --log-bin=mysql-bin
#       - --binlog-format=ROW
#       - --server-id=1
#       - --log-bin-expire-logs-seconds=604800   # 保留 7 天，防止本地爆
#
# 推荐：mysql container 内挂 cron sidecar / k8s CronJob
# 也可在 host 上跑（连 3306 端口读）
#
# 用法：
#   ./scripts/binlog-backup.sh             # 截取最近 5 分钟
#   ./scripts/binlog-backup.sh upload      # 顺手丢 OSS
#   SINCE_SECONDS=300 ./scripts/binlog-backup.sh   # 自定义窗口
#
# 定时：
#   */5 * * * * cd /path/to/server && ./scripts/binlog-backup.sh upload >> /var/log/binlog.log 2>&1
#
# RPO 目标：< 5 分钟

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVER_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
ACTION="${1:-backup}"
SINCE_SECONDS="${SINCE_SECONDS:-300}"

cd "$SERVER_ROOT"

if [ -f ".env" ]; then
  set -a; . ./.env; set +a
fi

if ! command -v mysqlbinlog >/dev/null 2>&1; then
  echo "[binlog-backup] ❌ mysqlbinlog not in PATH" >&2
  exit 1
fi

if [ -z "${DB_HOST:-}" ] || [ -z "${DB_USER:-}" ]; then
  echo "[binlog-backup] ❌ DB_HOST / DB_USER not set" >&2
  exit 1
fi

echo "[binlog-backup] start at $(date -Iseconds) since=${SINCE_SECONDS}s action=$ACTION"

run_node() {
  if command -v npx >/dev/null 2>&1; then
    npx ts-node "$@"
  elif [ -x "node_modules/.bin/ts-node" ]; then
    ./node_modules/.bin/ts-node "$@"
  else
    echo "[binlog-backup] ❌ ts-node not found" >&2
    exit 1
  fi
}

# 让 service 截一段
echo "[binlog-backup] → runBinlogBackup (since ${SINCE_SECONDS}s)"
BINLOG_OUTPUT=$(run_node scripts/backup.ts binlog 2>&1) || {
  echo "[binlog-backup] ❌ binlog backup failed" >&2
  echo "$BINLOG_OUTPUT" >&2
  exit 1
}
echo "$BINLOG_OUTPUT"

BINLOG_FILE=$(echo "$BINLOG_OUTPUT" | grep -oE 'Binlog backup: [^ ]+' | tail -n1 | awk '{print $3}')

if [ "$ACTION" = "upload" ] && [ -n "${BINLOG_FILE:-}" ] && [ -f "$BINLOG_FILE" ]; then
  if command -v mc >/dev/null 2>&1; then
    TARGET="xiuxian-backups/binlog/$(date +%Y%m%d)/$(basename "$BINLOG_FILE")"
    mc cp "$BINLOG_FILE" "local/$TARGET" && echo "[binlog-backup] ✅ uploaded local/$TARGET"
  else
    echo "[binlog-backup] ⚠️  mc not in PATH, skip upload" >&2
  fi
fi

echo "[binlog-backup] done at $(date -Iseconds)"
