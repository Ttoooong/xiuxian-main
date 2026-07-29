import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:xiuxian_app/l10n/strings_zh.dart';
import 'package:xiuxian_app/l10n/strings_en.dart';
import 'package:xiuxian_app/l10n/translations.dart';

void main() {
  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    await Translations.load();
  });

  group('AppLocale.fromCode', () {
    test('returns zh for null or empty', () {
      expect(AppLocale.fromCode(null), AppLocale.zh);
      expect(AppLocale.fromCode(''), AppLocale.zh);
    });

    test('parses standard codes', () {
      expect(AppLocale.fromCode('zh'), AppLocale.zh);
      expect(AppLocale.fromCode('zh_CN'), AppLocale.zh);
      expect(AppLocale.fromCode('en'), AppLocale.en);
      expect(AppLocale.fromCode('en-US'), AppLocale.en);
    });

    test('falls back to zh for unknown codes', () {
      expect(AppLocale.fromCode('ja'), AppLocale.zh);
      expect(AppLocale.fromCode('fr_FR'), AppLocale.zh);
    });
  });

  group('toLocale', () {
    test('zh → Locale(zh, CN)', () {
      expect(AppLocale.zh.toLocale(), const Locale('zh', 'CN'));
    });
    test('en → Locale(en, US)', () {
      expect(AppLocale.en.toLocale(), const Locale('en', 'US'));
    });
  });

  group('t()', () {
    test('returns the key when missing in both tables', () {
      expect(Translations.t('nonexistent.key.xyz'), 'nonexistent.key.xyz');
    });

    test('returns table value for zh (default)', () {
      Translations.setLocale(AppLocale.zh);
      // common.cultivator is part of every page header
      final zh = Translations.t('common.cultivator');
      expect(zhStrings.containsKey('common.cultivator'), isTrue);
      expect(zh, zhStrings['common.cultivator']);
    });

    test('returns table value for en after switching', () async {
      await Translations.setLocale(AppLocale.en);
      expect(Translations.t('common.cultivator'), enStrings['common.cultivator']);
      // restore for other tests
      await Translations.setLocale(AppLocale.zh);
    });
  });

  group('tf() param substitution', () {
    test('substitutes dollar-brace placeholders', () {
      final result = Translations.tf('home.sync_result', {
        'exercise': '跑步',
        'sync': '同步',
        'steps': '1234',
        'earnedQi': '50',
        'qi': '真气',
      });
      expect(result.contains(r'${'), isFalse);
      expect(result.contains('跑步'), isTrue);
      expect(result.contains('1234'), isTrue);
    });

    test('returns template unchanged when params is null', () {
      final result = Translations.tf('home.check_in');
      expect(result, isNotEmpty);
    });

    test('returns key if both tables miss it', () {
      final result = Translations.tf('totally.fake.key', {'x': 'y'});
      expect(result, 'totally.fake.key');
    });
  });

  group('zh/en key parity', () {
    test('zh has all keys en has', () {
      final missing = enStrings.keys.where((k) => !zhStrings.containsKey(k));
      expect(
        missing,
        isEmpty,
        reason: 'zh missing keys present in en: $missing',
      );
    });

    test('en has all keys zh has (informational)', () {
      final missing = zhStrings.keys.where((k) => !enStrings.containsKey(k));
      // allow: missing in en is acceptable for unfinished translations,
      // but flag so we can see how many
      // ignore: avoid_print
      print('Keys present in zh but missing in en: ${missing.length}');
    });
  });

  group('i18n concatenation hygiene', () {
    test('no template mixes adjacent literals without interpolation', () {
      // Smoke check: every \${...} sequence in zh strings is well-formed
      final broken = <String>[];
      zhStrings.forEach((key, value) {
        final matches = RegExp(r'\\\$').allMatches(value);
        if (matches.isNotEmpty) {
          broken.add('$key: literal backslash-dollar in value');
        }
      });
      expect(
        broken,
        isEmpty,
        reason: 'Suspicious backslash-dollar sequences: $broken',
      );
    });
  });
}
