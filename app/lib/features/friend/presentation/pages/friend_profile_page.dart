import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:get_it/get_it.dart';

import '../../../../core/network/api_client.dart';
import '../../../../core/network/ws_client.dart';
import '../../../../core/widgets/online_avatar.dart';

class FriendProfile {
  final String userId;
  final String username;
  final String? nickname;
  final String? avatar;
  final int realmLevel;
  final String? realmName;
  final int totalQi;
  final int copper;
  final String? remark;
  final int intimacy;
  final String? lastSeenAt;
  final String? lastInteractionAt;
  final bool isFriend;
  final String? sectId;
  final String? sectName;
  final String createdAt;

  FriendProfile({
    required this.userId, required this.username, this.nickname, this.avatar,
    this.realmLevel = 0, this.realmName, this.totalQi = 0, this.copper = 0,
    this.remark, this.intimacy = 0, this.lastSeenAt, this.lastInteractionAt,
    this.isFriend = false, this.sectId, this.sectName, required this.createdAt,
  });

  factory FriendProfile.fromJson(Map<String, dynamic> json) => FriendProfile(
    userId: json['user_id']?.toString() ?? '',
    username: json['username']?.toString() ?? '',
    nickname: json['nickname']?.toString(),
    avatar: json['avatar']?.toString(),
    realmLevel: (json['realm_level'] as num?)?.toInt() ?? 0,
    realmName: json['realm_name']?.toString(),
    totalQi: (json['total_qi'] as num?)?.toInt() ?? 0,
    copper: (json['copper'] as num?)?.toInt() ?? 0,
    remark: json['remark']?.toString(),
    intimacy: (json['intimacy'] as num?)?.toInt() ?? 0,
    lastSeenAt: json['last_seen_at']?.toString(),
    lastInteractionAt: json['last_interaction_at']?.toString(),
    isFriend: json['is_friend'] == true,
    sectId: json['sect_id']?.toString(),
    sectName: json['sect_name']?.toString(),
    createdAt: json['created_at']?.toString() ?? '',
  );
}

class FriendProfilePage extends StatefulWidget {
  final String userId;
  const FriendProfilePage({super.key, required this.userId});

  @override
  State<FriendProfilePage> createState() => _FriendProfilePageState();
}

class _FriendProfilePageState extends State<FriendProfilePage> {
  bool _isOnline = false;
  StreamSubscription<WsEvent>? _wsSub;

  @override
  void initState() {
    super.initState();
    _wsSub = GetIt.I<WsClient>().events.listen((event) {
      if (event is PresenceChanged && event.userId == widget.userId) {
        if (!mounted) return;
        setState(() => _isOnline = event.online);
      }
    });
  }

  @override
  void dispose() {
    _wsSub?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('道友资料')),
      body: FutureBuilder<FriendProfile>(
        future: _loadProfile(context),
        builder: (context, snap) {
          if (snap.connectionState == ConnectionState.waiting) {
            return const Center(child: CircularProgressIndicator());
          }
          if (snap.hasError) {
            return Center(child: Text('加载失败: ${snap.error}'));
          }
          final profile = snap.data!;
          return ListView(
            padding: const EdgeInsets.all(24),
            children: [
              Center(
                child: Column(children: [
                  OnlineAvatar(
                    online: _isOnline,
                    size: 96,
                    dotSize: 18,
                    child: CircleAvatar(
                      radius: 48,
                      backgroundImage: profile.avatar != null ? NetworkImage(profile.avatar!) : null,
                      child: profile.avatar == null ? const Icon(Icons.person, size: 48) : null,
                    ),
                  ),
                  const SizedBox(height: 12),
                  Text(profile.nickname ?? profile.username,
                      style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold)),
                  if (profile.remark != null)
                    Text('备注: ${profile.remark}', style: TextStyle(color: Colors.grey[600])),
                ]),
              ),
              const SizedBox(height: 24),
              _infoRow('境界', profile.realmName ?? '凡人'),
              _infoRow('真气', '${profile.totalQi}'),
              _infoRow('铜钱', '${profile.copper}'),
              _infoRow('宗门', profile.sectName ?? '无'),
              _infoRow('亲密度', '${profile.intimacy}'),
              if (_isOnline)
                _infoRow('状态', '在线')
              else if (profile.lastSeenAt != null)
                _infoRow('最后在线', _formatTime(profile.lastSeenAt!)),
              const SizedBox(height: 24),
              if (profile.isFriend)
                FilledButton(onPressed: () => _startChat(context, profile), child: const Text('发消息')),
            ],
          );
        },
      ),
    );
  }

  Future<FriendProfile> _loadProfile(BuildContext context) async {
    final api = context.read<ApiClient>();
    final response = await api.get('/friend/profile/${widget.userId}');
    return FriendProfile.fromJson(Map<String, dynamic>.from(response.data['data']));
  }

  Widget _infoRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
        Text(label, style: TextStyle(color: Colors.grey[600])),
        Text(value, style: const TextStyle(fontWeight: FontWeight.w500)),
      ]),
    );
  }

  String _formatTime(String iso) {
    try {
      final dt = DateTime.parse(iso);
      final diff = DateTime.now().difference(dt);
      if (diff.inMinutes < 1) return '刚刚';
      if (diff.inMinutes < 60) return '${diff.inMinutes}分钟前';
      if (diff.inHours < 24) return '${diff.inHours}小时前';
      return '${diff.inDays}天前';
    } catch (_) {
      return '';
    }
  }

  void _startChat(BuildContext context, FriendProfile profile) {
    Navigator.pop(context);
    // Navigate to chat detail with this user
  }
}