import 'package:flutter/material.dart';
import 'package:get_it/get_it.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../core/visual/visual.dart';
import '../../data/services/pill_api_service.dart';
import '../../../../l10n/translations.dart';


/// 灵丹页面
class PillPage extends StatefulWidget {
  const PillPage({super.key});

  @override
  State<PillPage> createState() => _PillPageState();
}

class _PillPageState extends State<PillPage> with SingleTickerProviderStateMixin {
  late TabController _tabController;
  final _pillApi = GetIt.I<PillApiService>();

  List<Pill> _shopPills = [];
  List<UserPill> _myPills = [];
  List<PillEffect> _activeEffects = [];
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 3, vsync: this);
    _loadData();
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _loadData() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      // 并行加载，失败时回退空列表并记录错误以便 UI 提示
      Object? firstError;
      final results = await Future.wait([
        _pillApi.getPillShop()
            .then<List<Pill>>((v) => v)
            .catchError((e) {
              firstError ??= e;
              return <Pill>[];
            }),
        _pillApi.getMyPills()
            .then<List<UserPill>>((v) => v)
            .catchError((e) {
              firstError ??= e;
              return <UserPill>[];
            }),
        _pillApi.getActiveEffects()
            .then<List<PillEffect>>((v) => v)
            .catchError((e) {
              firstError ??= e;
              return <PillEffect>[];
            }),
      ]);

      if (firstError != null && mounted) {
        setState(() {
          _error = '部分数据加载失败：${firstError.toString()}';
        });
      }

      setState(() {
        _shopPills = results[0] as List<Pill>;
        _myPills = results[1] as List<UserPill>;
        _activeEffects = results[2] as List<PillEffect>;
        _isLoading = false;
      });
    } catch (e) {
      setState(() {
        _error = e.toString();
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text('灵丹'),
        bottom: TabBar(
          controller: _tabController,
          tabs:  [
            Tab(text: '商店'),
            Tab(text: t('home.tab_profile')),
            Tab(text: '生效中'),
          ],
        ),
      ),
      body: TabBarView(
        controller: _tabController,
        children: [
          _buildShopTab(),
          _buildMyPillsTab(),
          _buildActiveEffectsTab(),
        ],
      ),
    );
  }

  /// 商店 Tab
  Widget _buildShopTab() {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_shopPills.isEmpty) {
      return  Center(child: Text('暂无灵丹'));
    }

    return RefreshIndicator(
      onRefresh: _loadData,
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        // ignore: deprecated_member_use
        cacheExtent: 200,
        itemCount: _shopPills.length,
        itemBuilder: (context, index) {
          final pill = _shopPills[index];
          return _buildShopPillCard(pill);
        },
      ),
    );
  }

  Widget _buildShopPillCard(Pill pill) {
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          children: [
            // Plan 4: procedural pill orb (custom painter, animated glow).
            PillIconWidget(
              effectType: pill.effectType,
              level: 1,
              size: 60,
            ),
            const SizedBox(width: 16),
            // 灵丹信息
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    pill.name,
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    pill.effectDescription,
                    style: TextStyle(
                      fontSize: 12,
                      color: Colors.grey.shade600,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    pill.description,
                    style: TextStyle(
                      fontSize: 11,
                      color: Colors.grey.shade500,
                    ),
                  ),
                ],
              ),
            ),
            // 价格和购买
            Column(
              children: [
                Row(
                  children: [
                    const Icon(Icons.bolt, size: 14, color: AppTheme.trueQiColor),
                    Text(
                      '${pill.price}',
                      style: const TextStyle(
                        fontWeight: FontWeight.bold,
                        color: AppTheme.trueQiColor,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                ElevatedButton(
                  onPressed: () => _buyPill(pill),
                  style: ElevatedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                  ),
                  child: Text(t('pill.buy')),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  /// 我的灵丹 Tab
  Widget _buildMyPillsTab() {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_myPills.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.inventory_2_outlined, size: 80, color: Colors.grey.shade400),
            const SizedBox(height: 16),
            Text('还没有灵丹', style: TextStyle(color: Colors.grey.shade600)),
            const SizedBox(height: 8),
            ElevatedButton(
              onPressed: () => _tabController.animateTo(0),
              child: Text('去商店看看'),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _loadData,
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        // ignore: deprecated_member_use
        cacheExtent: 200,
        itemCount: _myPills.length,
        itemBuilder: (context, index) {
          final userPill = _myPills[index];
          return _buildMyPillCard(userPill);
        },
      ),
    );
  }

  Widget _buildMyPillCard(UserPill userPill) {
    final isExpired = userPill.expiresAt != null && 
        userPill.expiresAt!.isBefore(DateTime.now());
    
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          children: [
            Container(
              width: 50,
              height: 50,
              decoration: BoxDecoration(
                color: isExpired 
                    ? Colors.grey.withValues(alpha:0.2)
                    : _getPillColor(userPill.effectType).withValues(alpha:0.2),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Center(
                child: Text(
                  '${userPill.quantity}',
                  style: TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.bold,
                    color: isExpired ? Colors.grey : _getPillColor(userPill.effectType),
                  ),
                ),
              ),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    userPill.pillName,
                    style: const TextStyle(fontWeight: FontWeight.w600),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    isExpired 
                        ? '已过期' 
                        : userPill.isActive 
                            ? '生效中' 
                            : '未使用',
                    style: TextStyle(
                      fontSize: 12,
                      color: isExpired 
                          ? Colors.grey 
                          : userPill.isActive 
                              ? Colors.green 
                              : Colors.orange,
                    ),
                  ),
                ],
              ),
            ),
            if (!isExpired && !userPill.isActive)
              ElevatedButton(
                onPressed: () => _usePill(userPill.pillId),
                style: ElevatedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                ),
                child: Text('使用'),
              ),
          ],
        ),
      ),
    );
  }

  /// 生效中 Tab
  Widget _buildActiveEffectsTab() {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_activeEffects.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.check_circle_outline, size: 80, color: Colors.grey.shade400),
            const SizedBox(height: 16),
            Text('暂无生效中的灵丹', style: TextStyle(color: Colors.grey.shade600)),
            const SizedBox(height: 8),
            Text(
              '${t('pill.buy')} 并使用灵丹后可获得效果',
              style: TextStyle(color: Colors.grey, fontSize: 12),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _loadData,
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        // ignore: deprecated_member_use
        cacheExtent: 200,
        itemCount: _activeEffects.length,
        itemBuilder: (context, index) {
          final effect = _activeEffects[index];
          return _buildEffectCard(effect);
        },
      ),
    );
  }

  Widget _buildEffectCard(PillEffect effect) {
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          children: [
            Container(
              width: 50,
              height: 50,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    Colors.green,
                    Colors.green.withValues(alpha:0.7),
                  ],
                ),
                borderRadius: BorderRadius.circular(12),
              ),
              child: const Icon(Icons.bolt, color: Colors.white),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    effect.pillName,
                    style: const TextStyle(fontWeight: FontWeight.w600),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    effect.effectDescription,
                    style: const TextStyle(color: Colors.green),
                  ),
                ],
              ),
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  '${effect.remainingHours}h',
                  style: const TextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 18,
                  ),
                ),
                Text('剩余', style: TextStyle(fontSize: 10, color: Colors.grey)),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Color _getPillColor(String effectType) {
    switch (effectType) {
      case 'qi_double':
        return AppTheme.trueQiColor;
      case 'exercise_bonus':
        return Colors.green;
      case 'sleep_bonus':
        return Colors.indigo;
      case 'breakthrough_ease':
        return AppTheme.realmColor;
      case 'tribulation_reduce':
        return Colors.red;
      default:
        return Colors.grey;
    }
  }

  Future<void> _buyPill(Pill pill) async {
    try {
      await _pillApi.buyPill(pill.id);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('${t('pill.buy')} ${pill.name} 成功!')),
        );
        _loadData();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('${t('pill.buy')} ${t('pill.title')} 失败，请 ${t('common.retry')}')),
        );
      }
    }
  }

  Future<void> _usePill(String pillId) async {
    try {
      await _pillApi.usePill(pillId);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('使用成功!')),
        );
        _loadData();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('使用 ${t('pill.title')} 失败，请 ${t('common.retry')}')),
        );
      }
    }
  }
}
