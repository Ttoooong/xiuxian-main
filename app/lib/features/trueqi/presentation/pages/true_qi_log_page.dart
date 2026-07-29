import 'package:flutter/material.dart';
import 'package:get_it/get_it.dart';

import '../../../../core/theme/app_theme.dart';
import '../../data/services/true_qi_api_service.dart';
import '../../../../l10n/translations.dart';


/// 真气流水页面
class TrueQiLogPage extends StatefulWidget {
  const TrueQiLogPage({super.key});

  @override
  State<TrueQiLogPage> createState() => _TrueQiLogPageState();
}

class _TrueQiLogPageState extends State<TrueQiLogPage> {
  int _currentTrueQi = 0;
  List<Map<String, dynamic>> _logs = [];
  bool _isLoading = true;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final trueQiService = GetIt.I<TrueQiApiService>();
      
      // 获取当前真气
      final trueQi = await trueQiService.getTrueQi();
      _currentTrueQi = trueQi.currentTrueQi;
      
      // 获取流水记录
      final logs = await trueQiService.getTrueQiLogs();
      
      // 转换格式
      _logs = logs.map((log) => {
        'id': log.id,
        'type': _getTypeName(log.type),
        'amount': log.amount,
        'balance': log.balance,
        'time': _formatTime(log.createdAt),
        'date': _formatDate(log.createdAt),
      }).toList();

      setState(() => _isLoading = false);
    } catch (e) {
      setState(() {
        _errorMessage = '加载失败: $e';
        _isLoading = false;
      });
    }
  }

  String _getTypeName(String type) {
    switch (type) {
      case 'steps':
        return '${t('health.steps')} 转化';
      case 'task_reward':
        return '${t('task.title')} 奖励';
      case 'breakthrough':
        return '${t('realm.title')} 突破';
      case 'realm_bonus':
        return '${t('realm.title')} 加成';
      default:
        return type;
    }
  }

  String _formatTime(DateTime dt) {
    return '${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}';
  }

  String _formatDate(DateTime dt) {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final yesterday = today.subtract(const Duration(days: 1));
    final logDate = DateTime(dt.year, dt.month, dt.day);

    if (logDate == today) return t('time.today');
    if (logDate == yesterday) return t('time.yesterday');
    return '${dt.month}月${dt.day}日';
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text('${t('common.qi')} 流水'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: _loadData,
          ),
        ],
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : _errorMessage != null
              ? _buildError()
              : _buildContent(),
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

  Widget _buildContent() {
    return Column(
      children: [
        _buildSummary(),
        Expanded(
          child: _logs.isEmpty ? _buildEmpty() : _buildLogList(),
        ),
      ],
    );
  }

  Widget _buildSummary() {
    int totalEarned = 0;
    int totalConsumed = 0;

    for (var log in _logs) {
      final amount = log['amount'] as int;
      if (amount > 0) {
        totalEarned += amount;
      } else {
        totalConsumed += amount.abs();
      }
    }

    return Container(
      margin: const EdgeInsets.all(16),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            AppTheme.trueQiColor,
            AppTheme.trueQiColor.withValues(alpha:0.8),
          ],
        ),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        children: [
          Text(
            '当前 ${t('common.qi')}',
            style: TextStyle(
              color: Colors.white70,
              fontSize: 14,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            '$_currentTrueQi',
            style: const TextStyle(
              color: Colors.white,
              fontSize: 40,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 16),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: [
              _buildSummaryItem('累计获得', totalEarned),
              Container(width: 1, height: 40, color: Colors.white30),
              _buildSummaryItem('累计${t('health.calories')}', totalConsumed),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildSummaryItem(String label, int value) {
    return Column(
      children: [
        Text(
          label,
          style: const TextStyle(
            color: Colors.white70,
            fontSize: 12,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          '+$value',
          style: const TextStyle(
            color: Colors.white,
            fontSize: 18,
            fontWeight: FontWeight.w600,
          ),
        ),
      ],
    );
  }

  Widget _buildEmpty() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.inbox, size: 64, color: Colors.grey.shade400),
          const SizedBox(height: 16),
          Text('暂无记录', style: TextStyle(color: Colors.grey.shade600)),
        ],
      ),
    );
  }

  Widget _buildLogList() {
    return RefreshIndicator(
      onRefresh: _loadData,
      child: ListView.builder(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        // ignore: deprecated_member_use
        cacheExtent: 200,
        itemCount: _logs.length,
        itemBuilder: (context, index) {
          final log = _logs[index];
          final isIncome = (log['amount'] as int) > 0;

          return Card(
            margin: const EdgeInsets.only(bottom: 8),
            child: ListTile(
              leading: CircleAvatar(
                backgroundColor: isIncome
                    ? AppTheme.trueQiColor.withValues(alpha:0.1)
                    : Colors.red.shade50,
                child: Icon(
                  isIncome ? Icons.add_circle : Icons.remove_circle,
                  color: isIncome ? AppTheme.trueQiColor : Colors.red,
                ),
              ),
              title: Text(log['type']),
              subtitle: Text('${log['date']} ${log['time']}'),
              trailing: Text(
                '${isIncome ? '+' : ''}${log['amount']}',
                style: TextStyle(
                  color: isIncome ? AppTheme.trueQiColor : Colors.red,
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}
