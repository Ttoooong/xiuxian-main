import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/app_snackbar.dart';
import '../../../../l10n/translations.dart';

class HelpPage extends StatefulWidget {
  const HelpPage({super.key});

  @override
  State<HelpPage> createState() => _HelpPageState();
}

class _HelpPageState extends State<HelpPage> {
  String _searchQuery = '';

  final _faqs = _FaqData.faqList;

  @override
  Widget build(BuildContext context) {
    final filtered = _searchQuery.isEmpty
        ? _faqs
        : _faqs.where((f) => f.matches(_searchQuery)).toList();

    return Scaffold(
      appBar: AppBar(
        title: Text(t('help.title')),
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
            child: TextField(
              decoration: InputDecoration(
                hintText: t('help.search_hint'),
                prefixIcon: const Icon(Icons.search),
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                filled: true,
                fillColor: Colors.grey.shade50,
              ),
              onChanged: (v) => setState(() => _searchQuery = v),
            ),
          ),
          Expanded(
            child: filtered.isEmpty
                ? Center(
                    child: Padding(
                      padding: const EdgeInsets.all(32),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.search_off, size: 64, color: Colors.grey.shade400),
                          const SizedBox(height: 12),
                          Text(t('help.no_results'),
                              style: TextStyle(color: Colors.grey.shade600)),
                        ],
                      ),
                    ),
                  )
                : ListView.builder(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                    // ignore: deprecated_member_use
                    cacheExtent: 200,
                    itemCount: filtered.length,
                    itemBuilder: (_, i) => _buildFaqCard(filtered[i]),
                  ),
          ),
          _buildContactBar(),
        ],
      ),
    );
  }

  Widget _buildFaqCard(_FaqItem item) {
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: ExpansionTile(
        leading: Icon(item.icon, color: AppTheme.primaryColor),
        title: Text(item.question, style: const TextStyle(fontWeight: FontWeight.w500)),
        childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
        expandedCrossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            item.answer,
            style: TextStyle(color: Colors.grey.shade700, fontSize: 14, height: 1.5),
          ),
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              TextButton.icon(
                icon: const Icon(Icons.copy, size: 16),
                label: Text(t('common.copy')),
                onPressed: () {
                  Clipboard.setData(ClipboardData(text: item.answer));
                  AppSnackbar.success(context, t('common.copy_success'));
                },
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildContactBar() {
    return Container(
      padding: EdgeInsets.fromLTRB(16, 12, 16, 12 + MediaQuery.of(context).padding.bottom),
      decoration: BoxDecoration(
        color: Colors.white,
        border: Border(top: BorderSide(color: Colors.grey.shade200)),
      ),
      child: Row(
        children: [
          Expanded(
            child: OutlinedButton.icon(
              icon: const Icon(Icons.chat_bubble_outline),
              label: Text(t('help.contact_support')),
              onPressed: () => Navigator.pushNamed(context, '/feedback'),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: OutlinedButton.icon(
              icon: const Icon(Icons.email_outlined),
              label: Text(t('help.email')),
              onPressed: () {
                Clipboard.setData(const ClipboardData(text: 'support@xiuxian.example'));
                AppSnackbar.success(context, t('common.copy_success'));
              },
            ),
          ),
        ],
      ),
    );
  }
}

class _FaqItem {
  final String category;
  final String question;
  final String answer;
  final IconData icon;

  const _FaqItem({
    required this.category,
    required this.question,
    required this.answer,
    this.icon = Icons.help_outline,
  });

  bool matches(String q) {
    final lower = q.toLowerCase();
    return question.toLowerCase().contains(lower) ||
        answer.toLowerCase().contains(lower) ||
        category.toLowerCase().contains(lower);
  }
}

class _FaqData {
  const _FaqData._();

  static const faqList = [
    _FaqItem(
      category: 'getting_started',
      question: '如何开始修炼？',
      answer: '完成新手引导后即可开始。每次走路、跑步、骑行都会转化为真气。真气累积到一定数量即可突破境界。建议每天记录步数并坚持签到。',
      icon: Icons.flag,
    ),
    _FaqItem(
      category: 'getting_started',
      question: '如何同步健康数据？',
      answer: '在「健康同步」页面授权步数读取权限（Android 需授权 ACTIVITY_RECOGNITION，iOS 需授权 Motion & Fitness）。授权后点击「立即同步」即可。',
      icon: Icons.sync,
    ),
    _FaqItem(
      category: 'realm',
      question: '境界如何突破？',
      answer: '积累足够真气并完成所有突破任务后，点击「突破」按钮进入渡劫考验。渡劫成功即晋升下一境界；失败会扣除部分真气但不会降级。',
      icon: Icons.auto_awesome,
    ),
    _FaqItem(
      category: 'realm',
      question: '不同境界的加成有什么不同？',
      answer: '境界越高，真气获取的倍率越高。例如练气期 1.0x、筑基期 1.5x、金丹期 2.0x 等。具体数值可在「境界」页面查看。',
      icon: Icons.trending_up,
    ),
    _FaqItem(
      category: 'tasks',
      question: '每日任务何时刷新？',
      answer: '每日任务每天 0 点刷新，未领取的奖励不会累计。每周任务周一刷新，每月任务每月 1 号刷新。',
      icon: Icons.calendar_today,
    ),
    _FaqItem(
      category: 'tasks',
      question: '成就解锁后如何领取奖励？',
      answer: '进入「成就」页面，已解锁的成就会显示「领取」按钮。点击即可领取对应的铜钱/银两/真气奖励。',
      icon: Icons.emoji_events,
    ),
    _FaqItem(
      category: 'social',
      question: '如何添加好友？',
      answer: '在「好友」页面点击右下角 + 按钮，输入对方的用户名即可发送好友申请。对方通过后即可在好友列表中查看。',
      icon: Icons.person_add,
    ),
    _FaqItem(
      category: 'social',
      question: '如何加入宗门？',
      answer: '在「宗门」页面浏览现有宗门或创建新宗门。加入宗门可享受宗门加成，与同门交流切磋。',
      icon: Icons.group,
    ),
    _FaqItem(
      category: 'account',
      question: '忘记密码怎么办？',
      answer: '在登录页点击「忘记密码」，通过已注册手机号接收验证码即可重置密码。如手机号不可用，请联系客服。',
      icon: Icons.lock_reset,
    ),
    _FaqItem(
      category: 'account',
      question: '如何注销账号？',
      answer: '进入「设置」→「账号」→「注销账号」，阅读警告后输入「确认注销」即可。注销后所有数据将永久删除且无法恢复。',
      icon: Icons.delete_forever,
    ),
    _FaqItem(
      category: 'privacy',
      question: '我的健康数据如何存储？',
      answer: '健康数据仅存储在本地用于真气计算，不会上传到第三方服务器。你可在「设置」中导出或删除所有数据。',
      icon: Icons.shield,
    ),
    _FaqItem(
      category: 'vip',
      question: 'VIP 有什么特权？',
      answer: 'VIP 享受真气加成、专属丹药、专属技能、聊天特权、签到双倍奖励等。具体特权可在「VIP 中心」查看。',
      icon: Icons.workspace_premium,
    ),
  ];
}