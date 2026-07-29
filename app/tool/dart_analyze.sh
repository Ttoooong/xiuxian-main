#!/usr/bin/env bash
#
# Static analysis entry — 修真养生录
#
# Usage（在 app/ 目录下执行）：
#   bash tool/dart_analyze.sh
#
# 与 CI 等价：flutter analyze + dart format --set-exit-if-changed + i18n 审计

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCRIPT_DIR}/.."

echo "==> flutter pub get"
flutter pub get

echo ""
echo "==> dart format check"
dart format --set-exit-if-changed lib test integration_test tool

echo ""
echo "==> flutter analyze"
flutter analyze

echo ""
echo "==> i18n anti-pattern audit"
if [ -f tool/audit_i18n.dart ]; then
  dart run tool/audit_i18n.dart
fi

echo ""
echo "All checks passed."
