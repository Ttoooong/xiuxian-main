import 'package:flutter_test/flutter_test.dart';
import 'package:xiuxian_app/core/utils/validators.dart';

void main() {
  group('Validators.phone', () {
    test('returns required key for empty', () {
      final fn = Validators.phone();
      expect(fn(null), 'auth.phone_required');
      expect(fn(''), 'auth.phone_required');
      expect(fn('   '), 'auth.phone_required');
    });

    test('returns invalid key for bad format', () {
      final fn = Validators.phone();
      expect(fn('12345'), 'auth.phone_invalid');
      expect(fn('12345678901'), 'auth.phone_invalid');
      expect(fn('not-a-phone'), 'auth.phone_invalid');
    });

    test('returns null for valid Chinese mobile numbers', () {
      final fn = Validators.phone();
      expect(fn('13800138000'), isNull);
      expect(fn('19912345678'), isNull);
    });
  });

  group('Validators.password', () {
    test('returns required for empty', () {
      final fn = Validators.password();
      expect(fn(null), 'auth.password_required');
      expect(fn(''), 'auth.password_required');
    });

    test('returns too_short for under minLength', () {
      final fn = Validators.password();
      expect(fn('abc'), 'auth.password_too_short');
    });

    test('returns null for valid passwords', () {
      final fn = Validators.password();
      expect(fn('123456'), isNull);
      expect(fn('valid_long_password'), isNull);
    });

    test('strong mode rejects weak passwords', () {
      final fn = Validators.password(strong: true);
      expect(fn('abcdef'), 'auth.password_weak');
      expect(fn('12345678'), 'auth.password_weak');
    });

    test('strong mode accepts letter+digit 8-32', () {
      final fn = Validators.password(strong: true);
      expect(fn('abcd1234'), isNull);
      expect(fn('Hello123World!'), isNull);
    });
  });

  group('Validators.confirm', () {
    test('returns required for empty', () {
      final fn = Validators.confirm(other: () => 'password');
      expect(fn(null), 'auth.password_required');
    });

    test('returns mismatch when values differ', () {
      final fn = Validators.confirm(other: () => 'password123');
      expect(fn('different'), 'auth.password_not_match');
    });

    test('returns null on match', () {
      final fn = Validators.confirm(other: () => 'password123');
      expect(fn('password123'), isNull);
    });
  });

  group('Validators.smsCode', () {
    test('returns null for valid 6-digit code', () {
      final fn = Validators.smsCode();
      expect(fn('123456'), isNull);
    });

    test('returns invalid for non-digit or wrong length', () {
      final fn = Validators.smsCode();
      expect(fn('12345'), 'auth.code_invalid');
      expect(fn('1234567'), 'auth.code_invalid');
      expect(fn('abcdef'), 'auth.code_invalid');
    });
  });

  group('Validators.email', () {
    test('returns null for valid email', () {
      final fn = Validators.email();
      expect(fn('test@example.com'), isNull);
    });

    test('returns invalid for malformed email', () {
      final fn = Validators.email();
      expect(fn('not-an-email'), 'common.email_invalid');
      expect(fn('test@'), 'common.email_invalid');
    });
  });

  group('Validators.static helpers', () {
    test('isValidPhone matches Chinese mobile', () {
      expect(Validators.isValidPhone('13800138000'), isTrue);
      expect(Validators.isValidPhone('12345'), isFalse);
    });

    test('isValidEmail matches email format', () {
      expect(Validators.isValidEmail('a@b.co'), isTrue);
      expect(Validators.isValidEmail('foo'), isFalse);
    });
  });
}