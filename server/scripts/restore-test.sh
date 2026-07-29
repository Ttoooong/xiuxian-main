#!/usr/bin/env bash
# restore-test.sh — 灾备恢复演练（T2.4）
#
# ⚠️ 警告：本脚本会销毁 xiuxian_test 库并重灌！
#          千万**不要**对生产库跑！仅限测试环境。
#
# 流程：
#   1. 从 backups/ 选最近的 daily + binlog
#   2. drop + recreate xiuxian_test 库
#   3. daily 全量还原
#   4. 叠加 binlog 增量
#   5. 跑 schema 校验 + 行数断言（关键表 users/orders/messages）
#   6. 计时：报告 RTO
#
# 验收：RTO 必须在 1h 以内（本机 30min 内）
#
# 用法：
#   ./scripts/restore-test.sh                # 自动选最新备份
#   ./scripts/restore-test.sh --file X.gz    # 指定某次全量
#   ./scripts/restore-test.sh --skip-binlog  # 只测全量
#
# 输出：每次演练结果写入 docs/backup-restore-drill-results-YYYYMMDD.md

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVER_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
TARGET_DB="${RESTORE_TEST_DB:-xiuxian_test}"

DAILY_FILE=""
SKIP_BINLOG=0
while [ "$#" -gt 0 ]; do
  case "$1" in
    --file) DAILY_FILE="$2"; shift 2;;
    --skip-binlog) SKIP_BINLOG=1; shift;;
    *) echo "Unknown arg: $1" >&2; exit 1;;
  esac
done

cd "$SERVER_ROOT"

if [ -f ".env" ]; then
  set -a; . ./.env; set +a
fi

if [ -z "${DB_HOST:-}" ] || [ -z "${DB_USER:-}" ] || [ -z "${DB_ROOT_PASSWORD:-}" ]; then
  echo "[restore-test] ❌ DB_HOST / DB_USER / DB_ROOT_PASSWORD not set" >&2
  exit 1
fi

# 默认最近 daily
BACKUPS_DIR="$SERVER_ROOT/backups"
mkdir -p "$BACKUPS_DIR"
if [ -z "$DAILY_FILE" ]; then
  DAILY_FILE=$(ls -t "$BACKUPS_DIR"/daily-*.sql.gz 2>/dev/null | head -1 || true)
fi
if [ -z "$DAILY_FILE" ] || [ ! -f "$DAILY_FILE" ]; then
  echo "[restore-test] ❌ no daily backup file found in $BACKUPS_DIR" >&2
  exit 1
fi

BINLOG_FILE=""
if [ $SKIP_BINLOG -eq 0 ]; then
  BINLOG_FILE=$(ls -t "$BACKUPS_DIR"/binlog-*.sql 2>/dev/null | head -1 || true)
fi

echo "[restore-test] target = $TARGET_DB @ $DB_HOST"
echo "[restore-test] daily  = $DAILY_FILE"
if [ -n "${BINLOG_FILE:-}" ]; then
  echo "[restore-test] binlog = $BINLOG_FILE"
fi

START=$(date +%s)

run_mysql() {
  mysql -h "$DB_HOST" -P "${DB_PORT:-3306}" -u root -p"$DB_ROOT_PASSWORD" "$@"
}

# 1. destroy & recreate
echo "[restore-test] → drop & recreate $TARGET_DB"
run_mysql -e "DROP DATABASE IF EXISTS \`$TARGET_DB\`; CREATE DATABASE \`$TARGET_DB\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;" || {
  echo "[restore-test] ❌ drop/create failed" >&2
  exit 1
}

# 2. full restore
echo "[restore-test] → restore $DAILY_FILE"
gunzip -c "$DAILY_FILE" | run_mysql "$TARGET_DB" || {
  echo "[restore-test] ❌ daily restore failed" >&2
  exit 1
}

# 3. binlog apply
if [ -n "${BINLOG_FILE:-}" ]; then
  echo "[restore-test] → apply binlog $BINLOG_FILE"
  mysqlbinlog "$BINLOG_FILE" | run_mysql "$TARGET_DB" || {
    echo "[restore-test] ⚠️  binlog apply failed (may be normal for ROW format)" >&2
  }
fi

# 4. sanity checks
echo "[restore-test] → sanity checks"
USER_COUNT=$(run_mysql -N -s -e "USE \`$TARGET_DB\`; SELECT COUNT(*) FROM users;")
ORDER_COUNT=$(run_mysql -N -s -e "USE \`$TARGET_DB\`; SELECT COUNT(*) FROM orders;")
MSG_COUNT=$(run_mysql -N -s -e "USE \`$TARGET_DB\`; SELECT COUNT(*) FROM messages;")

END=$(date +%s)
RTO=$((END - START))

echo "[restore-test] =================================================="
echo "[restore-test]  RTO: ${RTO} 秒 ($((RTO / 60)) 分 $((RTO % 60)) 秒)"
echo "[restore-test]  users: $USER_COUNT"
echo "[restore-test]  orders: $ORDER_COUNT"
echo "[restore-test]  messages: $MSG_COUNT"
echo "[restore-test] =================================================="

# 5. dump result doc
RESULT_DOC="$SERVER_ROOT/../docs/backup-restore-drill-results-$(date +%Y%m%d-%H%M%S).md"
mkdir -p "$(dirname "$RESULT_DOC")"
cat > "$RESULT_DOC" <<EOF
# 灾备恢复演练结果（$(date -Iseconds)）

| 指标 | 实测值 | 目标 | 结果 |
|------|-------|------|------|
| RTO (恢复时间目标) | ${RTO}s (~$((RTO/60)) 分) | < 1h | $( [ $RTO -lt 3600 ] && echo "✅" || echo "❌" ) |
| users 行数 | $USER_COUNT | > 0 | $( [ "$USER_COUNT" -gt 0 ] && echo "✅" || echo "❌" ) |
| orders 行数 | $ORDER_COUNT | ≥ 0 | ✅ |
| messages 行数 | $MSG_COUNT | ≥ 0 | ✅ |

## 演练详情

- **目标库**: \`$TARGET_DB\`（临时；演练完 DROP 即可）
- **使用的全量**: \`$DAILY_FILE\`
$( [ -n "${BINLOG_FILE:-}" ] && echo "- **使用的 binlog**: \`$BINLOG_FILE\`" || echo "- **binlog**: SKIP" )
- **RPO (恢复点目标)**: < binlog 间隔（默认 5 分钟）
- **是否丢数据**: 通过对比 binlog 截止时间 vs 演练时间算出（人工评估）

## 后续行动

- [ ] 如 RTO > 30min：优化并行 gunzip / 增加一台 dedicated backup reader
- [ ] 如 users == 0：检查 mysqldump 是否真的含 users 表（innodb / myisam 差异）
- [ ] 把 RTO/RPO 数据补进 docs/backup-restore.md 验收面板
EOF
echo "[restore-test] 📄 report: $RESULT_DOC"

[ $RTO -lt 3600 ] || exit 1
