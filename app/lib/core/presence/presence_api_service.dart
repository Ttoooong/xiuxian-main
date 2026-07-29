import '../network/api_client.dart';

class PresenceInfo {
  final String userId;
  final bool online;
  final String? lastSeenAt;

  PresenceInfo({required this.userId, required this.online, this.lastSeenAt});

  factory PresenceInfo.fromJson(Map<String, dynamic> json) => PresenceInfo(
    userId: json['user_id']?.toString() ?? '',
    online: json['online'] == true,
    lastSeenAt: json['last_seen_at']?.toString(),
  );
}

class PresenceApiService {
  final ApiClient _apiClient;
  PresenceApiService(this._apiClient);

  Future<List<PresenceInfo>> getBatchPresence(List<String> userIds) async {
    if (userIds.isEmpty) return [];
    final response = await _apiClient.post('/presence/batch', data: {
      'user_ids': userIds,
    });
    final data = response.data['data'];
    if (data is! List) return [];
    return data.whereType<Map>().map((e) => PresenceInfo.fromJson(Map<String, dynamic>.from(e))).toList();
  }

  Future<PresenceInfo> getPresence(String userId) async {
    final response = await _apiClient.get('/presence/$userId');
    return PresenceInfo.fromJson(Map<String, dynamic>.from(response.data['data']));
  }
}