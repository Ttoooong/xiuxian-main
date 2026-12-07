import 'package:flutter/material.dart';

import '../../../../core/theme/app_theme.dart';
import '../../data/services/jianghu_api_service.dart';

/// 战斗日志面板（Phase 3.4）
///
/// 展示回合制战斗的逐回合记录：双方行动、伤害、暴击与血量变化。
class BattleLogPanel extends StatelessWidget {
  const BattleLogPanel({
    super.key,
    required this.rounds,
    this.win,
    this.message,
  });

  final List<BattleRound> rounds;
  final bool? win;
  final String? message;

  @override
  Widget build(BuildContext context) {
    if (rounds.isEmpty) {
      return const SizedBox.shrink();
    }

    final accent = win == null
        ? AppTheme.primaryColor
        : (win!
            ? AppTheme.successColor
            : AppTheme.errorColor);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Icon(Icons.sports_martial_arts, color: accent),
            const SizedBox(width: 8),
            Text(
              '战斗日志',
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w600,
                color: accent,
              ),
            ),
            const Spacer(),
            if (message != null)
              Flexible(
                child: Text(
                  message!,
                  style: TextStyle(fontSize: 12, color: Colors.grey.shade700),
                  textAlign: TextAlign.right,
                ),
              ),
          ],
        ),
        const SizedBox(height: 8),
        ...rounds.map(_buildRound),
      ],
    );
  }

  Widget _buildRound(BattleRound round) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.grey.shade50,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: Colors.grey.shade200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            '第 ${round.round} 回合',
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: Colors.grey.shade700,
            ),
          ),
          const SizedBox(height: 6),
          _buildActionLine(
            icon: Icons.person,
            iconColor: AppTheme.primaryColor,
            action: round.playerAction,
            damage: round.playerDamage,
            critical: round.playerCritical,
          ),
          const SizedBox(height: 4),
          _buildActionLine(
            icon: Icons.gps_not_fixed,
            iconColor: AppTheme.errorColor,
            action: round.enemyAction,
            damage: round.enemyDamage,
            critical: round.enemyCritical,
          ),
          const SizedBox(height: 6),
          Row(
            children: [
              Expanded(
                child: _buildHpBar(
                  '我方',
                  round.playerHp,
                  AppTheme.stepsColor,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _buildHpBar(
                  '敌方',
                  round.enemyHp,
                  AppTheme.errorColor,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildActionLine({
    required IconData icon,
    required Color iconColor,
    required String action,
    required int damage,
    required bool critical,
  }) {
    return Row(
      children: [
        Icon(icon, size: 16, color: iconColor),
        const SizedBox(width: 6),
        Expanded(
          child: Text(
            action,
            style: const TextStyle(fontSize: 13),
          ),
        ),
        if (critical)
          const Padding(
            padding: EdgeInsets.only(right: 6),
            child: Icon(Icons.bolt, size: 16, color: Colors.orange),
          ),
        if (damage > 0)
          Text(
            '-${damage}',
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: iconColor,
            ),
          ),
      ],
    );
  }

  Widget _buildHpBar(String label, int hp, Color color) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          '$label $hp',
          style: TextStyle(fontSize: 11, color: Colors.grey.shade700),
        ),
        const SizedBox(height: 3),
        ClipRRect(
          borderRadius: BorderRadius.circular(3),
          child: LinearProgressIndicator(
            value: (hp / 1000).clamp(0.0, 1.0),
            minHeight: 4,
            backgroundColor: Colors.grey.shade200,
            valueColor: AlwaysStoppedAnimation(color),
          ),
        ),
      ],
    );
  }
}
