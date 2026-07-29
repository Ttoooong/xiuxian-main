import 'dart:convert';

import 'package:get_it/get_it.dart';

import '../../../../core/network/api_client.dart';

class GdprService {
  final ApiClient _apiClient;

  GdprService(this._apiClient);

  /// Returns the user's full data export as a pretty-printed JSON string.
  /// The caller is responsible for persisting or sharing it (e.g. via
  /// Clipboard, share_plus, file_picker, or native download).
  Future<String> fetchExportJson() async {
    final response = await _apiClient.get('/user/export');
    final data = response.data['data'];
    return const JsonEncoder.withIndent('  ').convert(data);
  }

  /// Permanently deletes the user account and all related data.
  /// Caller must obtain explicit user confirmation before invoking this.
  Future<void> gdprDelete() async {
    await _apiClient.post('/user/gdpr-delete', data: {
      'confirmation': 'DELETE_MY_ACCOUNT_PERMANENTLY',
    });
  }
}

// Helper to register the service if not already done elsewhere.
void registerGdprService() {
  if (!GetIt.instance.isRegistered<GdprService>()) {
    GetIt.instance.registerSingleton<GdprService>(
      GdprService(GetIt.I<ApiClient>()),
    );
  }
}