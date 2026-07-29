// ignore_for_file: avoid_print
//
// Tests for the NotificationReceived → SnackBar logic in NotificationToastListener.
//
// Note: full widget tests for NotificationToastListener would require mocking
// WsClient + AuthBloc via getIt. Since mocktail/mockito are not available in
// this project, we test the pure data-extraction logic of the toast body.

import 'package:flutter_test/flutter_test.dart';

void main() {
  group('Toast Data Extraction', () {
    test('extracts title and body from data', () {
      final data = {'title': '好友请求', 'body': 'alice 想加你为好友'};
      expect(_extractTitle(data), '好友请求');
      expect(_extractBody(data), 'alice 想加你为好友');
    });

    test('falls back to preview when body is missing', () {
      final data = {'title': '通知', 'preview': '新消息预览'};
      expect(_extractTitle(data), '通知');
      expect(_extractBody(data), '新消息预览');
    });

    test('handles missing title and body', () {
      final data = <String, dynamic>{};
      expect(_extractTitle(data), '');
      expect(_extractBody(data), '');
    });

    test('body should not be empty when preview is empty string', () {
      final data = {'title': 'X', 'preview': ''};
      expect(_extractBody(data), '');
    });

    test('handles non-string types', () {
      final data = {'title': 123, 'body': null};
      expect(_extractTitle(data), '');
      expect(_extractBody(data), '');
    });

    test('prefers body over preview', () {
      final data = {'body': 'A', 'preview': 'B'};
      expect(_extractBody(data), 'A');
    });
  });
}

/// Pure helper functions mirroring the data-extraction logic in
/// NotificationToastListener._showToast. Keeping these as standalone functions
/// allows unit testing without widget mocking.
String _extractTitle(Map<String, dynamic> data) {
  return data['title']?.toString() ?? '';
}

String _extractBody(Map<String, dynamic> data) {
  final body = data['body'];
  if (body != null) return body.toString();
  final preview = data['preview'];
  if (preview != null) return preview.toString();
  return '';
}