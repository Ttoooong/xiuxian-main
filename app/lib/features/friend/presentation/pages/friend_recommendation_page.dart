import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/api_client.dart';
import '../../../../core/di/injection.dart';
import '../../../../core/presence/presence_api_service.dart';

class FriendRecommendation {
  final String userId;
  final String nickname;
  final String? username;
  final String? avatar;
  final int? realmLevel;
  final String? realmName;
  final int? totalQi;
  final String? sectId;
  final String? sectName;
  final int score;
  final String reason;

  FriendRecommendation({
    required this.userId,
    required this.nickname,
    this.username,
    this.avatar,
    this.realmLevel,
    this.realmName,
    this.totalQi,
    this.sectId,
    this.sectName,
    required this.score,
    required this.reason,
  });

  factory FriendRecommendation.fromJson(Map<String, dynamic> json) => FriendRecommendation(
    userId: json['user_id']?.toString() ?? '',
    nickname: json['nickname']?.toString() ?? '道友',
    username: json['username']?.toString(),
    avatar: json['avatar']?.toString(),
    realmLevel: (json['realm_level'] as num?)?.toInt(),
    realmName: json['realm_name']?.toString(),
    totalQi: (json['total_qi'] as num?)?.toInt(),
    sectId: json['sect_id']?.toString(),
    sectName: json['sect_name']?.toString(),
    score: (json['score'] as num?)?.toInt() ?? 0,
    reason: json['reason']?.toString() ?? '',
  );
}

class FriendRecommendationPage extends StatefulWidget {
  const FriendRecommendationPage({super.key});

  @override
  State<FriendRecommendationPage> createState() => _FriendRecommendationPageState();
}

class _FriendRecommendationPageState extends State<FriendRecommendationPage> {
  final ApiClient _apiClient = getIt<ApiClient>();
  final PresenceApiService _presence = getIt<PresenceApiService>();

  List<FriendRecommendation> _items = [];
  bool _loading = true;
  String? _error;
  Set<String> _onlineUserIds = {};
  DateTime? _lastRefreshedAt;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final response = await _apiClient.get('/friend/recommendations');
      final data = response.data['data'];
      if (data is List) {
        _items = data.whereType<Map>().map((e) => FriendRecommendation.fromJson(Map<String, dynamic>.from(e))).toList();
        // 拉取在线状态
        final ids = _items.map((r) => r.userId).toList();
        if (ids.isNotEmpty) {
          final presenceList = await _presence.getBatchPresence(ids);
          if (mounted) {
            setState(() {
              _onlineUserIds = presenceList.where((p) => p.online).map((p) => p.userId).toSet();
            });
          }
        }
      } else {
        _items = [];
      }
      if (mounted) {
        setState(() {
          _loading = false;
          _lastRefreshedAt = DateTime.now();
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = e.toString();
          _loading = false;
        });
      }
    }
  }

  String _formatRefreshedAt(DateTime dt) {
    final local = dt.toLocal();
    final now = DateTime.now();
    final hh = local.hour.toString().padLeft(2, '0');
    final mm = local.minute.toString().padLeft(2, '0');
    if (local.year == now.year && local.month == now.month && local.day == now.day) {
      return '$hh:$mm';
    }
    return '${local.month}/${local.day} $hh:$mm';
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('你可能认识'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: _load,
            tooltip: '刷新推荐',
          ),
        ],
      ),
      body: Column(
        children: [
          if (_lastRefreshedAt != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
              child: Row(
                children: [
                  const Icon(Icons.access_time, size: 14, color: Colors.grey),
                  const SizedBox(width: 6),
                  Text(
                    '上次刷新 ${_formatRefreshedAt(_lastRefreshedAt!)}',
                    style: TextStyle(fontSize: 12, color: Colors.grey.shade600),
                  ),
                ],
              ),
            ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _error != null
                    ? Center(child: Text('加载失败: $_error'))
                    : _items.isEmpty
                        ? const Center(child: Text('暂无推荐'))
                        : RefreshIndicator(
                            onRefresh: _load,
                            child: ListView.separated(
                              itemCount: _items.length,
                              separatorBuilder: (_, __) => const Divider(height: 1),
                              itemBuilder: (context, idx) {
                                final r = _items[idx];
                                final online = _onlineUserIds.contains(r.userId);
                                return ListTile(
                                  leading: Stack(
                                    children: [
                                      CircleAvatar(
                                        radius: 24,
                                        backgroundImage: r.avatar != null ? NetworkImage(r.avatar!) : null,
                                        child: r.avatar == null
                                            ? Text(r.nickname.substring(0, 1))
                                            : null,
                                      ),
                                      if (online)
                                        Positioned(
                                          bottom: 0,
                                          right: 0,
                                          child: Container(
                                            width: 12,
                                            height: 12,
                                            decoration: BoxDecoration(
                                              color: Colors.green,
                                              shape: BoxShape.circle,
                                              border: Border.all(color: Colors.white, width: 2),
                                            ),
                                          ),
                                        ),
                                    ],
                                  ),
                                  title: Row(
                                    children: [
                                      Expanded(child: Text(r.nickname, overflow: TextOverflow.ellipsis)),
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                        decoration: BoxDecoration(
                                          color: Colors.purple.withValues(alpha: 0.1),
                                          borderRadius: BorderRadius.circular(4),
                                        ),
                                        child: Text(
                                          r.reason,
                                          style: const TextStyle(fontSize: 11, color: Colors.purple),
                                        ),
                                      ),
                                    ],
                                  ),
                                  subtitle: Text([
                                    if (r.realmName != null) r.realmName,
                                    if (r.sectName != null) r.sectName,
                                  ].whereType<String>().join(' · ')),
                                  trailing: FilledButton.tonal(
                                    onPressed: () => _sendRequest(r),
                                    child: const Text('加好友'),
                                  ),
                                  onTap: () {
                                    context.push('/friend/profile/${r.userId}');
                                  },
                                );
                              },
                            ),
                          ),
          ),
        ],
      ),
    );
  }

  Future<void> _sendRequest(FriendRecommendation r) async {
    try {
      await _apiClient.post('/friend/request/${r.userId}');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('好友请求已发送给 ${r.nickname}')),
        );
        setState(() {
          _items.removeWhere((it) => it.userId == r.userId);
        });
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('发送失败: $e')),
        );
      }
    }
  }
}