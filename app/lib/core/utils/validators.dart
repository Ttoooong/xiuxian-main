/// Centralized form validators used across auth and settings screens.
///
/// All error messages are returned as translation keys (or already-translated
/// strings) so callers can localize via the existing `t(key)` system.
class Validators {
  Validators._();

  // China mobile phone pattern (11 digits starting with 1[3-9]).
  static final RegExp _phoneRegex = RegExp(r'^1[3-9]\d{9}$');

  // At least one letter and one digit, 8-32 chars. Used as a sensible default
  // when the project requires stronger passwords than the legacy 6-char rule.
  static final RegExp _strongPasswordRegex =
      RegExp(r'^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d!@#\$%\^&\*\(\)_\+\-=]{8,32}$');

  static final RegExp _emailRegex = RegExp(
    r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$',
  );

  // --- Composite validators ---------------------------------------------------

  /// Validates a Chinese mobile phone number.
  /// - [requiredMessage] error key when the field is empty.
  /// - [invalidMessage] error key when the format is wrong.
  static String? Function(String?) phone({
    String requiredMessage = 'auth.phone_required',
    String invalidMessage = 'auth.phone_invalid',
  }) {
    return (value) {
      if (value == null || value.trim().isEmpty) return requiredMessage;
      if (!_phoneRegex.hasMatch(value.trim())) return invalidMessage;
      return null;
    };
  }

  /// Validates a password.
  /// - [minLength] minimum length (default 6 to match legacy behavior).
  /// - [strong] when true, requires letter+digit and 8-32 chars.
  static String? Function(String?) password({
    int minLength = 6,
    bool strong = false,
    String requiredMessage = 'auth.password_required',
    String tooShortMessage = 'auth.password_too_short',
    String weakMessage = 'auth.password_weak',
  }) {
    return (value) {
      if (value == null || value.isEmpty) return requiredMessage;
      if (strong) {
        if (!_strongPasswordRegex.hasMatch(value)) return weakMessage;
      } else if (value.length < minLength) {
        return tooShortMessage;
      }
      return null;
    };
  }

  /// Validates that a field matches another (e.g. confirm password).
  static String? Function(String?) confirm({
    required String? Function() other,
    String mismatchMessage = 'auth.password_not_match',
    String requiredMessage = 'auth.password_required',
  }) {
    return (value) {
      if (value == null || value.isEmpty) return requiredMessage;
      if (value != other()) return mismatchMessage;
      return null;
    };
  }

  /// Validates an SMS verification code (6 digits).
  static String? Function(String?) smsCode({
    int length = 6,
    String requiredMessage = 'auth.code_required',
    String invalidMessage = 'auth.code_invalid',
  }) {
    return (value) {
      if (value == null || value.trim().isEmpty) return requiredMessage;
      if (value.trim().length != length ||
          !RegExp(r'^\d+$').hasMatch(value.trim())) {
        return invalidMessage;
      }
      return null;
    };
  }

  /// Validates a nickname: non-empty, length 1-20.
  static String? Function(String?) nickname({
    String requiredMessage = 'auth.nickname_required',
    String tooLongMessage = 'auth.nickname_too_long',
    int maxLength = 20,
  }) {
    return (value) {
      final trimmed = value?.trim() ?? '';
      if (trimmed.isEmpty) return requiredMessage;
      if (trimmed.length > maxLength) return tooLongMessage;
      return null;
    };
  }

  /// Validates an email address.
  static String? Function(String?) email({
    String requiredMessage = 'common.email_required',
    String invalidMessage = 'common.email_invalid',
  }) {
    return (value) {
      if (value == null || value.trim().isEmpty) return requiredMessage;
      if (!_emailRegex.hasMatch(value.trim())) return invalidMessage;
      return null;
    };
  }

  /// Generic non-empty check.
  static String? Function(String?) required({
    String requiredMessage = 'common.field_required',
  }) {
    return (value) {
      if (value == null || value.trim().isEmpty) return requiredMessage;
      return null;
    };
  }

  /// Static helpers (non-callback form) for one-off validation.
  static bool isValidPhone(String? value) =>
      value != null && _phoneRegex.hasMatch(value);
  static bool isValidEmail(String? value) =>
      value != null && _emailRegex.hasMatch(value);
}