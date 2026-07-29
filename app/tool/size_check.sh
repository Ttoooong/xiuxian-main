#!/usr/bin/env bash
#
# T2.4 build size baseline — 修真养生录
#
# Usage（在 app/ 目录下执行）：
#   bash tool/size_check.sh
#
# 输出会写入 docs/build-size.md，记录 APK / IPA 体积，作为后续 release 的参照基线。
# 计划目标是 release APK ≤ 30MB。
#
# 依赖：
#   - Flutter SDK on PATH (or FVM / asdf managed)
#   - Android SDK + NDK (for APK)
#   - Xcode + CocoaPods (for IPA)
#
# CI 集成：可在 .github/workflows/flutter_ci.yml 加 nightly job 运行本脚本

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
OUT_FILE="${APP_DIR}/../docs/build-size.md"
TIMESTAMP=$(date +%Y-%m-%d-%H%M)
COMMIT=$(git -C "${APP_DIR}/.." rev-parse --short HEAD 2>/dev/null || echo "unknown")

cd "${APP_DIR}"

echo "==> Flutter doctor"
flutter doctor -v 2>&1 | head -50 || true

mkdir -p "$(dirname "${OUT_FILE}")"

{
  echo "# 📦 修真养生录 Build Size Report"
  echo ""
  echo "**生成时间**: ${TIMESTAMP}"
  echo "**Commit**: \`${COMMIT}\`"
  echo ""
  echo "---"
  echo ""
} > "${OUT_FILE}"

if command -v flutter >/dev/null 2>&1; then
  echo "==> Building APK with size analysis"
  flutter build apk --release --analyze-size --target-platform=android-arm64 \
    2>&1 | tee -a "${OUT_FILE}" || true
else
  echo "WARN: flutter not on PATH; skipping apk size analysis" | tee -a "${OUT_FILE}"
fi

echo ""
echo "==> Building AAB"
if command -v flutter >/dev/null 2>&1; then
  flutter build appbundle --release \
    2>&1 | tee -a "${OUT_FILE}" || true
fi

echo ""
echo "==> Done. Report at: ${OUT_FILE}"

# Baseline target: ≤30MB
if grep -q "Total APK size" "${OUT_FILE}"; then
  echo ""
  echo "==> Baseline check (≤30MB target):"
  grep "Total APK size" "${OUT_FILE}" || true
fi
