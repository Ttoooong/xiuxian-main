// ignore_for_file: avoid_print
//
// i18n 反模式审计工具 — Dart 版
//
// 用法（在 app/ 目录下执行）：
//   dart run tool/audit_i18n.dart
//
// 检查 app/lib/ 下是否残留历史 i18n 拼接 bug，对应
// [app/analysis_options.yaml] 中注释的 4 类反模式。CI 中可以串接 flutter analyze，
// 单独运行本工具用于快速 review。
//

import 'dart:io';

final _skipDirs = <String>{
  'i18n_cleanup_scripts_2026_07',
  'i18n_audit_scripts_2026_07_archive',
  '__pycache__',
};

final Map<String, RegExp> _checks = <String, RegExp>{
  // Dart 单引号字符串里 \$ 不被识别为插值：'${t('x')}' 里的 \$ 会原样输出
  'single_quoted_interpolation': RegExp(r"'[^']*\\\$\{t\('"),
  // 字符串字面量内嵌 t()：("+"foo ${t('x')} bar+")
  'literal_t_inside_string': RegExp(
      r"""(['"])((?:(?!\1).)*)t\(['"][a-z][a-z0-9_.]+['"]\)((?:(?!\1).)*)\1"""),
  // + t('x') 拼接：Text(t('foo') + 'suffix')
  'botched_concat': RegExp(r"""\+\s*t\(['"][a-z][a-z0-9_.]+['"]\)"""),
  // ${${t( 重复包装
  'double_wrapped': RegExp(r'\$\{\$\{t\('),
};

Future<int> main() async {
  final libDir = Directory('lib');
  if (!libDir.existsSync()) {
    stderr.writeln('lib/ not found. Run from app/ directory.');
    return 2;
  }

  var totalFiles = 0;
  var totalHits = 0;
  final perPattern = <String, int>{for (final k in _checks.keys) k: 0};

  await for (final entity in libDir.list(recursive: true)) {
    if (entity is! File) continue;
    final path = entity.path;
    if (!path.endsWith('.dart')) continue;
    if (_skipDirs.any(path.contains)) continue;

    totalFiles++;
    final lines = await entity.readAsLines();

    for (final entry in _checks.entries) {
      for (var i = 0; i < lines.length; i++) {
        if (entry.value.hasMatch(lines[i])) {
          totalHits++;
          perPattern[entry.key] = (perPattern[entry.key] ?? 0) + 1;
          stdout.writeln('${entry.key}\t$path:${i + 1}\t${_truncate(lines[i])}');
          break; // 每个文件每个模式只报一次
        }
      }
    }
  }

  stdout.writeln('');
  stdout.writeln('Scanned $totalFiles files');
  for (final entry in perPattern.entries) {
    stdout.writeln('  ${entry.key}: ${entry.value}');
  }
  stdout.writeln('Total hits: $totalHits');

  // 历史修复目标：0 命中即通过
  return totalHits == 0 ? 0 : 1;
}

String _truncate(String line) {
  const maxLen = 180;
  return line.length <= maxLen ? line.trim() : '${line.trim().substring(0, maxLen)}…';
}
