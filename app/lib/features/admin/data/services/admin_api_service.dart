import '../../../../core/network/api_client.dart';
import '../models/audit_log_model.dart';

class AdminApiService {
  final ApiClient _apiClient;

  AdminApiService(this._apiClient);

  Future<AuditQueryResult> queryAuditLogs({
    String? actorId,
    String? action,
    String? targetType,
    String? targetId,
    String? from,
    String? to,
    int limit = 50,
    int offset = 0,
  }) async {
    final params = <String, dynamic>{
      'limit': limit,
      'offset': offset,
      if (actorId != null && actorId.isNotEmpty) 'actorId': actorId,
      if (action != null && action.isNotEmpty) 'action': action,
      if (targetType != null && targetType.isNotEmpty) 'targetType': targetType,
      if (targetId != null && targetId.isNotEmpty) 'targetId': targetId,
      if (from != null && from.isNotEmpty) 'from': from,
      if (to != null && to.isNotEmpty) 'to': to,
    };

    final response = await _apiClient.get('/admin/audit', queryParameters: params);
    final data = response.data['data'] as Map<String, dynamic>;
    final rows = (data['rows'] as List).map((e) => AuditLog.fromJson(e as Map<String, dynamic>)).toList();
    final total = (data['total'] as num).toInt();

    return AuditQueryResult(rows: rows, total: total);
  }
}

class AuditQueryResult {
  final List<AuditLog> rows;
  final int total;

  const AuditQueryResult({required this.rows, required this.total});
}