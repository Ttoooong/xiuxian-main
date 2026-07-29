import 'package:flutter/material.dart';
import 'package:get_it/get_it.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../core/visual/visual.dart';
import '../../data/services/skill_api_service.dart';
import '../../../../l10n/translations.dart';


/// 技能页面
class SkillPage extends StatefulWidget {
  const SkillPage({super.key});

  @override
  State<SkillPage> createState() => _SkillPageState();
}

class _SkillPageState extends State<SkillPage> with SingleTickerProviderStateMixin {
  late TabController _tabController;
  final _skillApi = GetIt.I<SkillApiService>();

  List<Skill> _shopSkills = [];
  List<UserSkill> _mySkills = [];
  QiBonuses? _bonuses;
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
      final results = await Future.wait([
        _skillApi.getSkillShop(),
        _skillApi.getMySkills(),
        _skillApi.getQiBonuses().catchError((e) => null),
      ]);

      setState(() {
        _shopSkills = results[0] as List<Skill>;
        _mySkills = results[1] as List<UserSkill>;
        _bonuses = results[2] as QiBonuses?;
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
        title: Text(t('skill.title')),
        bottom: TabBar(
          controller: _tabController,
          tabs:  [
            Tab(text: '${t('home.tab_profile')}${t('skill.title')}'),
            Tab(text: '${t('skill.title')} 商店'),
            Tab(text: '加成'),
          ],
        ),
      ),
      body: TabBarView(
        controller: _tabController,
        children: [
          _buildMySkillsTab(),
          _buildShopTab(),
          _buildBonusesTab(),
        ],
      ),
    );
  }

  /// 我的功法 Tab
  Widget _buildMySkillsTab() {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_mySkills.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.fitness_center, size: 80, color: Colors.grey.shade400),
            const SizedBox(height: 16),
            Text('还没有 ${t('skill.learn')}${t('skill.title')}', style: TextStyle(color: Colors.grey.shade600)),
            const SizedBox(height: 8),
            ElevatedButton(
              onPressed: () => _tabController.animateTo(1),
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
        itemCount: _mySkills.length,
        itemBuilder: (context, index) {
          final skill = _mySkills[index];
          return _buildMySkillCard(skill);
        },
      ),
    );
  }

  Widget _buildMySkillCard(UserSkill skill) {
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                // Plan 4: procedural skill icon (custom painter, animated).
                SkillIconWidget(
                  category: skill.category,
                  level: skill.level,
                  size: 48,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        skill.skillName,
                        style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
                      ),
                      Text(
                        _getCategoryName(skill.category),
                        style: TextStyle(color: Colors.grey.shade600, fontSize: 12),
                      ),
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(
                    color: AppTheme.trueQiColor.withValues(alpha:0.1),
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: Text(
                    'Lv.${skill.level}',
                    style: const TextStyle(
                      color: AppTheme.trueQiColor,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  '${t('skill.title')} 加成: +${skill.totalBonus}',
                  style: TextStyle(color: Colors.grey.shade600),
                ),
                Text(
                  '已 ${t('health.calories')}: ${skill.usedTrueQi} ${t('common.qi')}',
                  style: TextStyle(color: Colors.grey.shade500, fontSize: 12),
                ),
              ],
            ),
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton(
                onPressed: () => _upgradeSkill(skill.skillId),
                child: Text('${t('skill.upgrade')}${t('skill.title')}'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  /// 功法商店 Tab
  Widget _buildShopTab() {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator());
    }

    // 按分类分组
    final attackSkills = _shopSkills.where((s) => s.category == 'attack').toList();
    final defenseSkills = _shopSkills.where((s) => s.category == 'defense').toList();
    final supportSkills = _shopSkills.where((s) => s.category == 'support').toList();
    final speedSkills = _shopSkills.where((s) => s.category == 'speed').toList();

    return RefreshIndicator(
      onRefresh: _loadData,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (attackSkills.isNotEmpty) ...[
            _buildCategorySection(t('heaven_trial.action_attack'), Icons.flash_on, AppTheme.realmColor, attackSkills),
          ],
          if (defenseSkills.isNotEmpty) ...[
            _buildCategorySection(t('heaven_trial.action_defend'), Icons.shield, Colors.blue, defenseSkills),
          ],
          if (supportSkills.isNotEmpty) ...[
            _buildCategorySection('辅助', Icons.healing, Colors.green, supportSkills),
          ],
          if (speedSkills.isNotEmpty) ...[
            _buildCategorySection('身法', Icons.speed, Colors.orange, speedSkills),
          ],
        ],
      ),
    );
  }

  Widget _buildCategorySection(String name, IconData icon, Color color, List<Skill> skills) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Icon(icon, color: color, size: 20),
            const SizedBox(width: 8),
            Text(name, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600)),
          ],
        ),
        const SizedBox(height: 12),
        ...skills.map((skill) => _buildShopSkillCard(skill, color)),
        const SizedBox(height: 16),
      ],
    );
  }

  Widget _buildShopSkillCard(Skill skill, Color color) {
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: ListTile(
        // Plan 4: procedural shop icon — slightly smaller than "我的功法".
        leading: SkillIconWidget(
          category: skill.category,
          level: skill.userLevel > 0 ? skill.userLevel : 1,
          size: 40,
        ),
        title: Text(skill.name, style: const TextStyle(fontWeight: FontWeight.w500)),
        subtitle: Text(
          skill.isLearned ? '已${t('skill.learn')} Lv.${skill.userLevel}' : '${skill.price} ${t('common.qi')}',
          style: TextStyle(
            color: skill.isLearned ? Colors.green : AppTheme.trueQiColor,
          ),
        ),
        trailing: skill.isLearned
            ? TextButton(
                onPressed: () {
                  // 切换到"我的功法"Tab查看已学习的功法
                  _tabController.animateTo(0);
                },
                child: Text('已习得'),
              )
            : ElevatedButton(
                onPressed: () => _learnSkill(skill.id, skill.price),
                style: ElevatedButton.styleFrom(
                  backgroundColor: color,
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                ),
                child: Text(t('skill.learn')),
              ),
      ),
    );
  }

  /// 加成 Tab
  Widget _buildBonusesTab() {
    if (_bonuses == null) {
      return  Center(child: Text('暂无加成数据'));
    }

    return RefreshIndicator(
      onRefresh: _loadData,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            // 总加成
            Card(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  children: [
                    Text("总\${t('common.qi')}加成", style: TextStyle(fontSize: 16)),
                    const SizedBox(height: 8),
                    Text(
                      '+${_bonuses!.totalBonus}',
                      style: const TextStyle(
                        fontSize: 48,
                        fontWeight: FontWeight.bold,
                        color: AppTheme.trueQiColor,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      '来自 ${_bonuses!.details.length} 个${t('skill.title')}',
                      style: TextStyle(color: Colors.grey.shade600),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),
            // 分类加成
            Row(
              children: [
                Expanded(child: _buildBonusCard(t('heaven_trial.action_attack'), _bonuses!.attackBonus, Icons.flash_on, AppTheme.realmColor)),
                const SizedBox(width: 8),
                Expanded(child: _buildBonusCard(t('heaven_trial.action_defend'), _bonuses!.defenseBonus, Icons.shield, Colors.blue)),
              ],
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(child: _buildBonusCard('辅助', _bonuses!.supportBonus, Icons.healing, Colors.green)),
                const SizedBox(width: 8),
                Expanded(child: _buildBonusCard('身法', _bonuses!.speedBonus, Icons.speed, Colors.orange)),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBonusCard(String label, int value, IconData icon, Color color) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            Icon(icon, color: color),
            const SizedBox(height: 8),
            Text('+$value', style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: color)),
            Text(label, style: TextStyle(color: Colors.grey.shade600, fontSize: 12)),
          ],
        ),
      ),
    );
  }

  // 学习技能
  Future<void> _learnSkill(String skillId, int price) async {
    try {
      await _skillApi.learnSkill(skillId);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('${t('skill.learn')} 成功!')),
        );
        _loadData();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('${t('skill.learn')} 技能失败，请 ${t('common.retry')}')),
        );
      }
    }
  }

  // 升级技能
  Future<void> _upgradeSkill(String skillId) async {
    try {
      await _skillApi.upgradeSkill(skillId);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('${t('skill.upgrade')} 成功!')),
        );
        _loadData();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('${t('skill.upgrade')} 技能失败，请 ${t('common.retry')}')),
        );
      }
    }
  }

  Color _getCategoryColor(String category) {
    switch (category) {
      case 'attack':
        return AppTheme.realmColor;
      case 'defense':
        return Colors.blue;
      case 'support':
        return Colors.green;
      case 'speed':
        return Colors.orange;
      default:
        return Colors.grey;
    }
  }

  String _getCategoryName(String category) {
    switch (category) {
      case 'attack':
        return t('heaven_trial.action_attack');
      case 'defense':
        return t('heaven_trial.action_defend');
      case 'support':
        return '辅助';
      case 'speed':
        return '身法';
      default:
        return t('skill.title');
    }
  }
}
