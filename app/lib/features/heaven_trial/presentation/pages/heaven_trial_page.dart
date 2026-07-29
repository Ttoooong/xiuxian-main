import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:get_it/get_it.dart';
import '../../../../core/config/game_config_service.dart';
import '../../../../core/theme/app_theme.dart';
import '../../data/models/trial_model.dart';
import '../../data/services/heaven_trial_api_service.dart';
import '../bloc/heaven_trial_bloc.dart';
import '../bloc/heaven_trial_event.dart';
import '../bloc/heaven_trial_state.dart';
import '../../../../l10n/translations.dart';


class HeavenTrialPage extends StatelessWidget {
  const HeavenTrialPage({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => HeavenTrialBloc(
        trialApiService: GetIt.instance<HeavenTrialApiService>(),
      )..add(const LoadTrials()),
      child: const _HeavenTrialView(),
    );
  }
}

class _HeavenTrialView extends StatefulWidget {
  const _HeavenTrialView();

  @override
  State<_HeavenTrialView> createState() => _HeavenTrialViewState();
}

class _HeavenTrialViewState extends State<_HeavenTrialView>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;

  // 动画相关
  double _hpBarValue = 1.0;
  String? _lastEventMessage;
  Color? _lastEventColor;
  bool _isExecuting = false;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 3, vsync: this);
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return BlocConsumer<HeavenTrialBloc, HeavenTrialState>(
      listener: (context, state) {
        if (state is TrialError) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(state.message), backgroundColor: Colors.red),
          );
        }
        if (state is TrialActionExecuted) {
          final event = state.event;
          final dmg = event['damage_taken'] ?? 0;
          final dealt = event['damage_dealt'] ?? 0;
          setState(() {
            _lastEventMessage =
                _buildEventMessage(state.action, dmg, dealt, event);
            _lastEventColor = _getActionColor(state.action);
            _hpBarValue =
                (state.trial.currentHp / state.trial.maxHp).clamp(0.0, 1.0);
            _isExecuting = false;
          });
        }
        if (state is TrialCompleted) {
          setState(() => _isExecuting = false);
          _showTrialResultDialog(
            isSuccess: state.status == 'success',
            rewards: state.rewards,
          );
        }
        if (state is TrialsLoaded && state.activeTrial != null) {
          _hpBarValue =
              (state.activeTrial!.currentHp / state.activeTrial!.maxHp)
                  .clamp(0.0, 1.0);
        }
      },
      builder: (context, state) {
        return Scaffold(
          appBar: AppBar(
            title: Text(t('heaven_trial.title')),
            bottom: TabBar(
              controller: _tabController,
              tabs:  [
                Tab(text: '渡劫', icon: Icon(Icons.flash_on)),
                Tab(text: '进行中', icon: Icon(Icons.play_circle)),
                Tab(text: '历史', icon: Icon(Icons.history)),
              ],
            ),
          ),
          body: _buildBody(context, state),
        );
      },
    );
  }

  Widget _buildBody(BuildContext context, HeavenTrialState state) {
    if (state is TrialLoading || state is TrialInitial) {
      return const Center(child: CircularProgressIndicator());
    }

    if (state is TrialError && state is! TrialsLoaded) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text('加载失败: ${state.message}'),
            const SizedBox(height: 16),
            ElevatedButton(
              onPressed: () =>
                  context.read<HeavenTrialBloc>().add(const LoadTrials()),
              child: Text(t('common.retry')),
            ),
          ],
        ),
      );
    }

    // TrialsLoaded, TrialActionExecuted, TrialCompleted etc.
    final trialsState = _getTrialsState(state);

    return TabBarView(
      controller: _tabController,
      children: [
        _buildAvailableTab(context, trialsState),
        _buildActiveTab(context, trialsState),
        _buildHistoryTab(context, trialsState),
      ],
    );
  }

  TrialsLoaded? _getTrialsState(HeavenTrialState state) {
    if (state is TrialsLoaded) return state;
    // For other states, try to get from the bloc's current state
    final blocState = context.read<HeavenTrialBloc>().state;
    if (blocState is TrialsLoaded) return blocState;
    return null;
  }

  Widget _buildAvailableTab(BuildContext context, TrialsLoaded? state) {
    final availableTrials = state?.availableTrials ?? [];
    final hasActive = state?.activeTrial != null;

    if (availableTrials.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.cloud_off, size: 80, color: Colors.grey.shade400),
            const SizedBox(height: 16),
            Text('当前境界无可渡天劫',
                style: TextStyle(color: Colors.grey.shade600, fontSize: 16)),
            const SizedBox(height: 8),
            Text('提升境界后可解锁新的天劫',
                style: TextStyle(color: Colors.grey.shade500, fontSize: 14)),
          ],
        ),
      );
    }
    return ListView.builder(
      padding: const EdgeInsets.all(12),
      // ignore: deprecated_member_use
      cacheExtent: 200,
      itemCount: availableTrials.length,
      itemBuilder: (context, index) =>
          _buildTrialCard(context, availableTrials[index], hasActive),
    );
  }

  Widget _buildTrialCard(
      BuildContext context, HeavenTrial trial, bool hasActive) {
    final difficultyColors = {
      'easy': Colors.green,
      'normal': Colors.blue,
      'hard': Colors.orange,
      'nightmare': Colors.red,
    };
    final typeIcons = {
      'thunder': Icons.flash_on,
      'fire': Icons.local_fire_department,
      'water': Icons.water_drop,
      'wind': Icons.air,
      'heart': Icons.psychology,
    };
    final color = difficultyColors[trial.difficulty] ?? Colors.grey;

    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: InkWell(
        onTap: () => _showTrialDetail(context, trial, hasActive),
        borderRadius: BorderRadius.circular(16),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                        color: color.withValues(alpha:0.1),
                        borderRadius: BorderRadius.circular(12)),
                    child: Icon(typeIcons[trial.type] ?? Icons.flash_on,
                        color: color, size: 28),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(trial.name,
                            style: const TextStyle(
                                fontSize: 18, fontWeight: FontWeight.bold)),
                        const SizedBox(height: 4),
                        Row(children: [
                          _buildTag(trial.difficulty, color),
                          const SizedBox(width: 8),
                          _buildTag(trial.type, AppTheme.realmColor),
                        ]),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Text(trial.description,
                  style: TextStyle(color: Colors.grey.shade600, fontSize: 14)),
              const SizedBox(height: 12),
              Row(
                children: [
                  _buildRewardInfo(
                      Icons.diamond, '${trial.baseRewardCopper}铜', const Color(0xFFCD7F32)),
                  if (trial.baseRewardSilver > 0) ...[
                    const SizedBox(width: 16),
                    _buildRewardInfo(
                        Icons.diamond, '${trial.baseRewardSilver}银', Colors.grey),
                  ],
                  const SizedBox(width: 16),
                  _buildRewardInfo(
                      Icons.bolt, '${trial.baseRewardQi}', AppTheme.realmColor),
                  const Spacer(),
                  ElevatedButton.icon(
                    onPressed: hasActive
                        ? null
                        : () => _startTrial(context, trial.id),
                    icon: const Icon(Icons.play_arrow),
                    label: Text('开始渡劫('),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildTag(String text, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
          color: color.withValues(alpha:0.1), borderRadius: BorderRadius.circular(4)),
      child: Text(text,
          style: TextStyle(
              color: color, fontSize: 12, fontWeight: FontWeight.bold)),
    );
  }

  Widget _buildRewardInfo(IconData icon, String value, Color color) {
    return Row(children: [
      Icon(icon, size: 16, color: color),
      const SizedBox(width: 4),
      Text(value,
          style: TextStyle(color: color, fontWeight: FontWeight.bold))
    ]);
  }

  // ==================== 进行中 天试（带动画） ====================

  Widget _buildActiveTab(BuildContext context, TrialsLoaded? state) {
    final activeTrial = state?.activeTrial;

    if (activeTrial == null) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.hourglass_empty, size: 80, color: Colors.grey.shade400),
            const SizedBox(height: 16),
            Text(')暂无进行中的天劫',
                style: TextStyle(color: Colors.grey.shade600, fontSize: 16)),
          ],
        ),
      );
    }

    final trial = activeTrial;
    final trialType = trial.trialType;
    final typeGradients = {
      'thunder': [const Color(0xFF1A237E), const Color(0xFF311B92)],
      'fire': [const Color(0xFFBF360C), const Color(0xFFE65100)],
      'water': [const Color(0xFF01579B), const Color(0xFF0277BD)],
      'wind': [const Color(0xFF004D40), const Color(0xFF00695C)],
      'heart': [const Color(0xFF4A148C), const Color(0xFF6A1B9A)],
    };
    final typeIcons = {
      'thunder': Icons.flash_on,
      'fire': Icons.local_fire_department,
      'water': Icons.water_drop,
      'wind': Icons.air,
      'heart': Icons.psychology,
    };
    final typeNames = {
      'thunder': '雷劫',
      'fire': '火劫',
      'water': '水劫',
      'wind': '风劫',
      'heart': '心魔劫',
    };
    final gradient = typeGradients[trialType] ?? typeGradients['thunder(']!;

    return Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: gradient),
      ),
      child: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Column(
            children: [
              // 天试类型大图标动画
              TweenAnimationBuilder<double>(
                tween: Tween(begin: 0, end: 1),
                duration: const Duration(milliseconds: 800),
                curve: Curves.elasticOut,
                builder: (context, val, child) {
                  return Transform.scale(scale: val, child: child);
                },
                child: Container(
                  width: 100,
                  height: 100,
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha:0.15),
                    shape: BoxShape.circle,
                  ),
                  child: Icon(typeIcons[trialType] ?? Icons.flash_on,
                      size: 56, color: Colors.white),
                ),
              ),
              const SizedBox(height: 12),
              Text(
                trial.trialName.isNotEmpty
                    ? trial.trialName
                    : (typeNames[trialType] ?? ')天劫'),
                style: const TextStyle(
                    fontSize: 28,
                    fontWeight: FontWeight.bold,
                    color: Colors.white),
              ),
              const SizedBox(height: 4),
              Text(
                '第 ${trial.currentRound}/${trial.totalRounds} 回合(',
                style:
                    const TextStyle(fontSize: 16, color: Colors.white70),
              ),
              const SizedBox(height: 24),

              // 生命值
              _buildAnimatedHpBar(trial),
              const SizedBox(height: 16),

              // 事件反馈区
              if (_lastEventMessage != null)
                Container(
                  margin: const EdgeInsets.only(bottom: 16),
                  padding:
                      const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                  decoration: BoxDecoration(
                    color: (_lastEventColor ?? Colors.white).withValues(alpha:0.15),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                        color:
                            (_lastEventColor ?? Colors.white).withValues(alpha:0.3)),
                  ),
                  child: Row(
                    children: [
                      Icon(Icons.auto_awesome,
                          color: _lastEventColor ?? Colors.white),
                      const SizedBox(width: 8),
                      Expanded(
                          child: Text(_lastEventMessage!,
                              style: const TextStyle(
                                  color: Colors.white, fontSize: 14))),
                    ],
                  ),
                ),

              // 灵力信息
              _buildPowerInfo(trial),
              const SizedBox(height: 24),

              // 行动按钮
              Text(')选择行动',
                  style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w600,
                      color: Colors.white70)),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                      child: _buildTrialAction(Icons.flash_on, '攻击',
                          Colors.redAccent, () => _executeAction(context, 'attack'))),
                  const SizedBox(width: 8),
                  Expanded(
                      child: _buildTrialAction(Icons.shield, '防御',
                          Colors.blueAccent, () => _executeAction(context, 'defend'))),
                ],
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                      child: _buildTrialAction(Icons.self_improvement, '冥想',
                          Colors.purpleAccent, () => _executeAction(context, 'meditate'))),
                  const SizedBox(width: 8),
                  Expanded(
                      child: _buildTrialAction(Icons.medication, '道具',
                          Colors.greenAccent, () => _executeAction(context, 'use_item'))),
                ],
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                      child: _buildTrialAction(Icons.auto_awesome, '神通',
                          Colors.amber, () => _executeAction(context, 'special_skill'))),
                  const SizedBox(width: 8),
                  Expanded(
                      child: _buildTrialAction(Icons.whatshot, '燃真气',
                          Colors.deepOrange, () => _executeAction(context, 'sacrifice_qi'))),
                ],
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                      child: _buildTrialAction(Icons.charging_station, '蓄力',
                          Colors.cyan, () => _executeAction(context, 'channel_power'))),
                  const SizedBox(width: 8),
                  Expanded(
                      child: _buildTrialAction(Icons.diamond, '法宝',
                          Colors.indigoAccent, () => _executeAction(context, 'use_artifact'))),
                ],
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                      child: _buildTrialAction(Icons.pets, '灵宠',
                          Colors.brown, () => _executeAction(context, 'call_pet'))),
                  const SizedBox(width: 8),
                  Expanded(
                      child: _buildTrialAction(Icons.volunteer_activism, '祈祷',
                          Colors.pinkAccent, () => _executeAction(context, 'pray'))),
                ],
              ),
              const SizedBox(height: 16),
              TextButton.icon(
                onPressed: _isExecuting ? null : () => _showSkipDialog(context),
                icon: const Icon(Icons.fast_forward, color: Colors.white54),
                label: Text('跳过天劫 (${GetIt.I<GameConfigService>().trialSkipCostCopper}铜钱)',
                    style: const TextStyle(color: Colors.white54)),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildAnimatedHpBar(HeavenTrial trial) {
    final targetValue = (trial.currentHp / trial.maxHp).clamp(0.0, 1.0);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text('生命值',
                style: TextStyle(color: Colors.white70, fontSize: 13)),
            Text('${trial.currentHp}/${trial.maxHp}',
                style: const TextStyle(
                    color: Colors.white, fontWeight: FontWeight.bold)),
          ],
        ),
        const SizedBox(height: 6),
        TweenAnimationBuilder<double>(
          tween: Tween(begin: _hpBarValue, end: targetValue),
          duration: const Duration(milliseconds: 600),
          curve: Curves.easeOutCubic,
          builder: (context, val, _) {
            return ClipRRect(
              borderRadius: BorderRadius.circular(8),
              child: Stack(
                children: [
                  Container(
                      height: 24,
                      decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha:0.1),
                          borderRadius: BorderRadius.circular(8))),
                  FractionallySizedBox(
                    widthFactor: val,
                    child: Container(
                      height: 24,
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          colors: val > 0.5
                              ? [Colors.green.shade400, Colors.green.shade600]
                              : val > 0.25
                                  ? [
                                      Colors.orange.shade400,
                                      Colors.orange.shade600
                                    ]
                                  : [Colors.red.shade400, Colors.red.shade600],
                        ),
                        borderRadius: BorderRadius.circular(8),
                      ),
                    ),
                  ),
                ],
              ),
            );
          },
        ),
      ],
    );
  }

  Widget _buildPowerInfo(HeavenTrial trial) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceAround,
      children: [
        _buildPowerItem(
            '灵力', '${trial.currentPower}', Icons.bolt, Colors.amber),
        _buildPowerItem('攻击加成', '+${trial.attackBonus}', Icons.flash_on,
            Colors.redAccent),
        _buildPowerItem('防御加成', '+${trial.defenseBonus}', Icons.shield,
            Colors.blueAccent),
      ],
    );
  }

  Widget _buildPowerItem(
      String label, String value, IconData icon, Color color) {
    return Column(
      children: [
        Icon(icon, color: color, size: 20),
        const SizedBox(height: 4),
        Text(value,
            style: const TextStyle(
                color: Colors.white,
                fontWeight: FontWeight.bold,
                fontSize: 16)),
        Text(label,
            style: const TextStyle(color: Colors.white54, fontSize: 11)),
      ],
    );
  }

  Widget _buildTrialAction(
      IconData icon, String label, Color color, VoidCallback onTap) {
    return Material(
      color: Colors.white.withValues(alpha:0.1),
      borderRadius: BorderRadius.circular(12),
      child: InkWell(
        onTap: _isExecuting ? null : onTap,
        borderRadius: BorderRadius.circular(12),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 16),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: color.withValues(alpha:0.4)),
          ),
          child: Column(
            children: [
              Icon(icon, color: color, size: 28),
              const SizedBox(height: 6),
              Text(label,
                  style: TextStyle(color: color, fontWeight: FontWeight.w600)),
            ],
          ),
        ),
      ),
    );
  }

  // ==================== 历史记录 ====================

  Widget _buildHistoryTab(BuildContext context, TrialsLoaded? state) {
    final trialStats = state?.trialStats;
    final trialHistory = state?.trialHistory ?? [];

    return Column(
      children: [
        if (trialStats != null)
          Container(
            margin: const EdgeInsets.all(12),
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              gradient: LinearGradient(colors: [
                AppTheme.realmColor,
                AppTheme.realmColor.withValues(alpha:0.7)
              ]),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _buildStatItem('总次数', '${trialStats.total}'),
                _buildStatItem('成功', '${trialStats.success}'),
                _buildStatItem('失败', '${trialStats.failed}'),
                _buildStatItem('成功率', '${trialStats.rate}%'),
              ],
            ),
          ),
        Expanded(
          child: trialHistory.isEmpty
              ? Center(
                  child: Text('暂无渡劫记录',
                      style: TextStyle(color: Colors.grey.shade600)))
              : ListView.builder(
                  padding: const EdgeInsets.all(12),
                  // ignore: deprecated_member_use
                  cacheExtent: 200,
                  itemCount: trialHistory.length,
                  itemBuilder: (context, index) =>
                      _buildHistoryItem(trialHistory[index]),
                ),
        ),
      ],
    );
  }

  Widget _buildStatItem(String label, String value) {
    return Column(children: [
      Text(value,
          style: const TextStyle(
              fontSize: 24, fontWeight: FontWeight.bold, color: Colors.white)),
      Text(label, style: const TextStyle(color: Colors.white70, fontSize: 12)),
    ]);
  }

  Widget _buildHistoryItem(TrialHistory trial) {
    final isSuccess = trial.status == 'success';
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: ListTile(
        leading: CircleAvatar(
          backgroundColor: (isSuccess ? Colors.green : Colors.red)
              .withValues(alpha:0.1),
          child: Icon(isSuccess ? Icons.check_circle : Icons.cancel,
              color: isSuccess ? Colors.green : Colors.red),
        ),
        title: Text(trial.trialName),
        subtitle: Text('${trial.difficulty} · ${trial.trialType}'),
        trailing: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            if (isSuccess && trial.rewardCopper != null && trial.rewardCopper! > 0)
              Text('+${trial.rewardCopper}铜钱',
                  style: const TextStyle(
                      color: Color(0xFFCD7F32), fontWeight: FontWeight.bold)),
            if (isSuccess && trial.rewardSilver != null && trial.rewardSilver! > 0)
              Text('+${trial.rewardSilver}银两',
                  style: const TextStyle(
                      color: Colors.grey, fontWeight: FontWeight.bold)),
            if (isSuccess && trial.rewardQi != null)
              Text('+${trial.rewardQi}真气',
                  style: const TextStyle(
                      color: AppTheme.trueQiColor, fontSize: 12)),
          ],
        ),
      ),
    );
  }

  // ==================== 操作 ====================

  void _showTrialDetail(
      BuildContext context, HeavenTrial trial, bool hasActive) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (context) => DraggableScrollableSheet(
        initialChildSize: 0.6,
        minChildSize: 0.4,
        maxChildSize: 0.9,
        expand: false,
        builder: (context, scrollController) => SingleChildScrollView(
          controller: scrollController,
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                  child: Container(
                      width: 40,
                      height: 4,
                      decoration: BoxDecoration(
                          color: Colors.grey.shade300,
                          borderRadius: BorderRadius.circular(2)))),
              const SizedBox(height: 20),
              Text(trial.name,
                  style: const TextStyle(
                      fontSize: 24, fontWeight: FontWeight.bold)),
              const SizedBox(height: 8),
              Text(trial.description,
                  style: TextStyle(color: Colors.grey.shade600)),
              const SizedBox(height: 20),
              _buildDetailRow('难度', trial.difficulty),
              _buildDetailRow('类型', trial.type),
              _buildDetailRow('需要境界', '第 ${trial.realmRequired} 层'),
              _buildDetailRow('运动要求', '${trial.requiredExerciseMinutes} 分钟'),
              _buildDetailRow('基础奖励',
                  '${trial.baseRewardCopper} 铜钱 + ${trial.baseRewardQi} 真气'),
              const SizedBox(height: 20),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: hasActive
                      ? null
                      : () {
                          Navigator.pop(context);
                          _startTrial(context, trial.id);
                        },
                  style: ElevatedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 16)),
                  child:
                      Text(hasActive ? '已有进行中的天劫' : '开始渡劫'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildDetailRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(label, style: TextStyle(color: Colors.grey.shade600)),
            Text(value, style: const TextStyle(fontWeight: FontWeight.bold)),
          ]),
    );
  }

  void _startTrial(BuildContext context, String trialId) {
    context.read<HeavenTrialBloc>().add(CreateTrial(trialId));
    _tabController.animateTo(1);
  }

  void _executeAction(BuildContext context, String action) {
    final state = context.read<HeavenTrialBloc>().state;
    TrialsLoaded? trialsState;
    if (state is TrialsLoaded) {
      trialsState = state;
    }

    final activeTrial = trialsState?.activeTrial;
    if (activeTrial == null || _isExecuting) return;

    setState(() => _isExecuting = true);
    context
        .read<HeavenTrialBloc>()
        .add(ExecuteAction(activeTrial.id, action));
  }

  Color _getActionColor(String action) {
    switch (action) {
      case 'attack': return Colors.redAccent;
      case 'defend': return Colors.blueAccent;
      case 'meditate': return Colors.purpleAccent;
      case 'use_item': return Colors.greenAccent;
      case 'special_skill': return Colors.amber;
      case 'sacrifice_qi': return Colors.deepOrange;
      case 'channel_power': return Colors.cyan;
      case 'use_artifact': return Colors.indigoAccent;
      case 'call_pet': return Colors.brown;
      case 'pray': return Colors.pinkAccent;
      default: return Colors.purpleAccent;
    }
  }

  String _buildEventMessage(
      String action, int dmgTaken, int dmgDealt, Map<String, dynamic> event) {
    switch (action) {
      case 'attack':
        return '全力出击！造成 $dmgDealt 点伤害${dmgTaken > 0 ? '，受到 $dmgTaken 点反击' : ''}';
      case 'defend':
        return '运功防御！${dmgTaken > 0 ? '减免后受到 $dmgTaken 点伤害' : '完美格挡！'}';
      case 'meditate':
        return '凝神冥想，恢复灵力';
      case 'use_item':
        return '使用道具辅助渡劫';
      case 'special_skill':
        return '施展神通！造成 $dmgDealt 点伤害${dmgTaken > 0 ? '，受到 $dmgTaken 点反击' : ''}';
      case 'sacrifice_qi':
        return '燃烧真气！造成 $dmgDealt 点伤害，消耗灵力';
      case 'channel_power':
        return '蓄力中...准备下轮爆发';
      case 'use_artifact':
        return '激活法宝特效，恢复生命和灵力';
      case 'call_pet':
        return '灵宠助战！${dmgDealt > 0 ? '造成 $dmgDealt 点伤害' : ''}';
      case 'pray':
        return '向天道祈祷...';
      default:
        return event['event_description'] ?? '回合结束';
    }
  }

  void _showTrialResultDialog(
      {required bool isSuccess, Map<String, dynamic>? rewards}) {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(20)),
        title: Row(
          children: [
            Icon(isSuccess ? Icons.emoji_events : Icons.close,
                color: isSuccess ? Colors.amber : Colors.red, size: 32),
            const SizedBox(width: 8),
            Text(isSuccess ? '渡劫成功！' : '渡劫失败'),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              isSuccess ? '天道认可，突破成功！' : '天劫未过，来日再战。',
              style: const TextStyle(fontSize: 16),
            ),
            if (isSuccess && rewards != null) ...[
              const SizedBox(height: 16),
              const Divider(),
              const SizedBox(height: 8),
              Text('渡劫奖励',
                  style: TextStyle(fontWeight: FontWeight.bold)),
              const SizedBox(height: 8),
              if (rewards['copper'] != null && rewards['copper'] > 0)
                Row(children: [
                  const Icon(Icons.diamond, color: Color(0xFFCD7F32), size: 20),
                  const SizedBox(width: 8),
                  Text('+${rewards['copper']} 铜钱')
                ]),
              if (rewards['silver'] != null && rewards['silver'] > 0)
                Row(children: [
                  const Icon(Icons.diamond, color: Colors.grey, size: 20),
                  const SizedBox(width: 8),
                  Text('+${rewards['silver']} 银两')
                ]),
              if (rewards['qi'] != null)
                Row(children: [
                  const Icon(Icons.bolt, color: AppTheme.trueQiColor, size: 20),
                  const SizedBox(width: 8),
                  Text('+${rewards['qi']} 真气')
                ]),
              if (rewards['realm'] != null)
                Row(children: [
                  const Icon(Icons.auto_awesome,
                      color: AppTheme.realmColor, size: 20),
                  const SizedBox(width: 8),
                  Text('境界提升至 ${rewards['realm']} 层')
                ]),
            ],
          ],
        ),
        actions: [
          TextButton(
            onPressed: () {
              Navigator.pop(context);
              context
                  .read<HeavenTrialBloc>()
                  .add(const LoadTrials());
              _tabController.animateTo(2);
            },
            child: Text('确定'),
          ),
        ],
      ),
    );
  }

  void _showSkipDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text('跳过天劫'),
        content: Text('消耗 ${GetIt.I<GameConfigService>().trialSkipCostCopper} 铜钱可以直接跳过本次天劫，是否继续？'),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(dialogContext),
              child: Text('取消')),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(dialogContext);
              final state = context.read<HeavenTrialBloc>().state;
              TrialsLoaded? trialsState;
              if (state is TrialsLoaded) {
                trialsState = state;
              }
              final activeTrial = trialsState?.activeTrial;
              if (activeTrial != null) {
                context
                    .read<HeavenTrialBloc>()
                    .add(SkipTrial(activeTrial.id, copperCost: GetIt.I<GameConfigService>().trialSkipCostCopper));
              }
            },
            child: Text('确认跳过'),
          ),
        ],
      ),
    );
  }
}
