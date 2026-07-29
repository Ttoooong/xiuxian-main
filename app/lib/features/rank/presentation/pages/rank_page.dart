import 'dart:async';

import 'package:flutter/material.dart';
import 'package:get_it/get_it.dart';

import '../../../../core/network/api_client.dart';
import '../../../../core/network/ws_client.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/online_avatar.dart';
import '../../data/services/rank_api_service.dart';
import '../../../../l10n/translations.dart';


/// 排行榜页面
class RankPage extends StatefulWidget {
  const RankPage({super.key});

  @override
  State<RankPage> createState() => _RankPageState();
}

class _RankPageState extends State<RankPage> with SingleTickerProviderStateMixin {
  late TabController _tabController;

  List<RankItem> _trueQiRank = [];
  List<RankItem> _stepsRank = [];
  List<RankItem> _realmRank = [];
  List<RankItem> _realtimeTop10 = [];

  bool _isLoading = true;
  String? _errorMessage;
  Timer? _realtimeTimer;
  StreamSubscription<WsEvent>? _wsSub;
  final Map<String, bool> _onlineUsers = <String, bool>{};

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 4, vsync: this);
    _loadData();
    _startRealtimePolling();
    _subscribePresence();
  }

  void _subscribePresence() {
    _wsSub = GetIt.I<WsClient>().events.listen((event) {
      if (event is PresenceChanged) {
        if (!mounted) return;
        setState(() {
          _onlineUsers[event.userId] = event.online;
        });
      }
    });
  }

  @override
  void dispose() {
    _wsSub?.cancel();
    _realtimeTimer?.cancel();
    _tabController.dispose();
    super.dispose();
  }

  void _startRealtimePolling() {
    _realtimeTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      _fetchRealtimeTop10();
    });
  }

  Future<void> _fetchRealtimeTop10() async {
    try {
      final api = GetIt.I<ApiClient>();
      final response = await api.get('/leaderboard/realtime');
      final data = response.data['data'] as Map<String, dynamic>?;
      if (data == null) return;
      final entries = data['entries'] as List? ?? [];
      final parsed = entries
          .whereType<Map<String, dynamic>>()
          .map(RankItem.fromJson)
          .toList();
      if (!mounted) return;
      setState(() => _realtimeTop10 = parsed);
    } catch (_) {
      // 静默失败，下次重试
    }
  }

  Future<void> _loadData() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final rankService = GetIt.I<RankApiService>();

      final results = await Future.wait([
        rankService.getTrueQiRank(),
        rankService.getStepsRank(),
        rankService.getRealmRank(),
      ]);

      if (!mounted) return;
      setState(() {
        _trueQiRank = results[0];
        _stepsRank = results[1];
        _realmRank = results[2];
        _isLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _errorMessage = '加载失败: $e';
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: NestedScrollView(
        headerSliverBuilder: (context, innerBoxIsScrolled) {
          return [
            SliverAppBar(
              title: Text(t('rank.title')),
              floating: true,
              pinned: true,
              actions: [
                IconButton(
                  icon: const Icon(Icons.refresh),
                  onPressed: _loadData,
                ),
              ],
              bottom: TabBar(
                controller: _tabController,
                tabs: [
                  Tab(text: '${t('common.qi')}榜'),
                  Tab(text: '${t('health.steps')}榜'),
                  Tab(text: '${t('realm.title')}榜'),
                  const Tab(text: '实时'),
                ],
              ),
            ),
          ];
        },
        body: _isLoading
            ? const Center(child: CircularProgressIndicator())
            : _errorMessage != null
                ? _buildError()
                : TabBarView(
                    controller: _tabController,
                    children: [
                      _buildTrueQiRank(),
                      _buildStepsRank(),
                      _buildRealmRank(),
                      _buildRealtimeRank(),
                    ],
                  ),
      ),
    );
  }

  Widget _buildRealtimeRank() {
    if (_realtimeTop10.isEmpty) {
      return _buildEmpty(t('common.empty_data'));
    }
    return RefreshIndicator(
      onRefresh: _loadData,
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        // ignore: deprecated_member_use
        cacheExtent: 200,
        itemCount: _realtimeTop10.length,
        itemBuilder: (context, index) {
          final rank = _realtimeTop10[index];
          final isTopThree = rank.rank <= 3;
          final isOnline = _onlineUsers[rank.userId] ?? false;

          return Card(
            margin: const EdgeInsets.only(bottom: 8),
            child: ListTile(
              leading: OnlineAvatar(
                online: isOnline,
                size: 40,
                dotSize: 12,
                child: _buildRankBadge(rank.rank),
              ),
              title: Text(
                rank.nickname,
                style: TextStyle(
                  fontWeight: isTopThree ? FontWeight.bold : FontWeight.normal,
                ),
              ),
              trailing: Text(
                '${_formatNumber(rank.value)} ${t('common.qi')}',
                style: TextStyle(
                  color: AppTheme.trueQiColor,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildError() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const Icon(Icons.error_outline, size: 64, color: Colors.red),
          const SizedBox(height: 16),
          Text(_errorMessage!, textAlign: TextAlign.center),
          const SizedBox(height: 16),
          ElevatedButton(
            onPressed: _loadData,
            child: Text(t('common.retry')),
          ),
        ],
      ),
    );
  }

  Widget _buildTrueQiRank() {
    if (_trueQiRank.isEmpty) {
      return _buildEmpty(t('common.empty_data'));
    }
    return _buildRankList(_trueQiRank, 'trueQi');
  }

  Widget _buildStepsRank() {
    if (_stepsRank.isEmpty) {
      return _buildEmpty(t('common.empty_data'));
    }
    return _buildRankList(_stepsRank, 'steps');
  }

  Widget _buildRealmRank() {
    if (_realmRank.isEmpty) {
      return _buildEmpty(t('common.empty_data'));
    }
    return _buildRealmList(_realmRank);
  }

  Widget _buildEmpty(String message) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.inbox, size: 64, color: Colors.grey.shade400),
          const SizedBox(height: 16),
          Text(message, style: TextStyle(color: Colors.grey.shade600)),
        ],
      ),
    );
  }

  Widget _buildRankList(List<RankItem> ranks, String type) {
    return RefreshIndicator(
      onRefresh: _loadData,
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        // ignore: deprecated_member_use
        cacheExtent: 200,
        itemCount: ranks.length,
        itemBuilder: (context, index) {
          final rank = ranks[index];
          final isTopThree = rank.rank <= 3;
          final isOnline = _onlineUsers[rank.userId] ?? false;

          return Card(
            margin: const EdgeInsets.only(bottom: 8),
            child: ListTile(
              leading: OnlineAvatar(
                online: isOnline,
                size: 40,
                dotSize: 12,
                child: _buildRankBadge(rank.rank),
              ),
              title: Text(
                rank.nickname,
                style: TextStyle(
                  fontWeight: isTopThree ? FontWeight.bold : FontWeight.normal,
                ),
              ),
              trailing: Text(
                type == 'trueQi'
                    ? '${_formatNumber(rank.value)} ${t('common.qi')}'
                    : '${_formatNumber(rank.value)} 步',
                style: TextStyle(
                  color: type == 'trueQi' ? AppTheme.trueQiColor : AppTheme.stepsColor,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildRealmList(List<RankItem> ranks) {
    return RefreshIndicator(
      onRefresh: _loadData,
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        // ignore: deprecated_member_use
        cacheExtent: 200,
        itemCount: ranks.length,
        itemBuilder: (context, index) {
          final rank = ranks[index];
          final isTopThree = rank.rank <= 3;
          final isOnline = _onlineUsers[rank.userId] ?? false;

          return Card(
            margin: const EdgeInsets.only(bottom: 8),
            child: ListTile(
              leading: OnlineAvatar(
                online: isOnline,
                size: 40,
                dotSize: 12,
                child: _buildRankBadge(rank.rank),
              ),
              title: Text(
                rank.nickname,
                style: TextStyle(
                  fontWeight: isTopThree ? FontWeight.bold : FontWeight.normal,
                ),
              ),
              subtitle: Text(rank.realm ?? '练气期'),
              trailing: Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                decoration: BoxDecoration(
                  color: AppTheme.realmColor.withValues(alpha:0.1),
                  borderRadius: BorderRadius.circular(16),
                ),
                child: Text(
                  'Lv.${rank.realmLevel ?? 1}',
                  style: const TextStyle(
                    color: AppTheme.realmColor,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildRankBadge(int rank) {
    Color bgColor;
    IconData? icon;

    switch (rank) {
      case 1:
        bgColor = const Color(0xFFFFD700);
        icon = Icons.emoji_events;
        break;
      case 2:
        bgColor = const Color(0xFFC0C0C0);
        icon = Icons.emoji_events;
        break;
      case 3:
        bgColor = const Color(0xFFCD7F32);
        icon = Icons.emoji_events;
        break;
      default:
        bgColor = Colors.grey.shade200;
        icon = null;
    }

    return CircleAvatar(
      backgroundColor: bgColor,
      radius: 20,
      child: icon != null
          ? Icon(icon, color: Colors.white, size: 20)
          : Text(
              '$rank',
              style: const TextStyle(
                fontWeight: FontWeight.bold,
                color: Colors.black54,
              ),
            ),
    );
  }

  String _formatNumber(int number) {
    if (number >= 10000) {
      return '${(number / 10000).toStringAsFixed(1)}万';
    }
    return number.toString().replaceAllMapped(
      RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'),
      (Match m) => '${m[1]},',
    );
  }
}
