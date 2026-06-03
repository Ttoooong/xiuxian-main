import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:get_it/get_it.dart';

import '../../../../core/theme/app_theme.dart';
import '../bloc/health_bloc.dart';
import '../bloc/health_event.dart';
import '../bloc/health_state.dart';
import '../../data/services/health_api_service.dart';

class HealthSyncPage extends StatelessWidget {
  const HealthSyncPage({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => GetIt.I<HealthBloc>()..add(const LoadHealthHistory()),
      child: Builder(
        builder: (context) {
          return BlocListener<HealthBloc, HealthState>(
            listener: (context, state) {
              if (state is HealthSyncSuccess) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text('同步成功！获得 ${state.earnedQi} 真气'),
                    backgroundColor: Colors.green,
                  ),
                );
              } else if (state is HealthPermissionDenied) {
                _showPermissionDialog(context);
              } else if (state is HealthError) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text(state.message),
                    backgroundColor: Colors.red,
                  ),
                );
              }
            },
            child: Scaffold(
              appBar: AppBar(title: const Text('健康数据同步')),
              body: Column(
                children: [
                  _buildSyncCard(context),
                  const Divider(height: 1),
                  Expanded(child: _buildHistoryList(context)),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildSyncCard(BuildContext context) {
    return BlocBuilder<HealthBloc, HealthState>(
      buildWhen: (previous, current) =>
          current is HealthSyncSuccess ||
          current is HealthPermissionDenied ||
          current is HealthLoading ||
          (previous is HealthLoading && current is! HealthLoading),
      builder: (context, state) {
        return Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            children: [
              // 同步成功提示
              if (state is HealthSyncSuccess) ...[
                Card(
                  color: AppTheme.successColor.withValues(alpha:0.1),
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Row(
                      children: [
                        const Icon(Icons.check_circle,
                            color: AppTheme.successColor, size: 36),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('今日已同步',
                                  style: TextStyle(
                                      fontSize: 15, fontWeight: FontWeight.bold)),
                              Text(
                                '获得 ${state.earnedQi} 真气（${state.earnedMultiplier}x 加成）',
                                style: TextStyle(
                                    fontSize: 13, color: Colors.grey.shade600),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 12),
              ],

              // 权限被拒绝提示
              if (state is HealthPermissionDenied) ...[
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: Colors.orange.withValues(alpha:0.1),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.warning_amber,
                          color: Colors.orange, size: 20),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          '需要健康数据权限才能同步，请授权后重试',
                          style: TextStyle(
                              fontSize: 13, color: Colors.orange.shade800),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 12),
              ],

              // 同步按钮
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: state is HealthLoading
                      ? null
                      : () => context
                          .read<HealthBloc>()
                          .add(const AutoSyncFromDevice()),
                  icon: state is HealthLoading
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child:
                              CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.sync),
                  label: Text(
                    state is HealthPermissionDenied ? '授权并同步' : '同步今日运动数据',
                  ),
                  style: ElevatedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    backgroundColor: AppTheme.stepsColor,
                    foregroundColor: Colors.white,
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildHistoryList(BuildContext context) {
    return BlocBuilder<HealthBloc, HealthState>(
      builder: (context, state) {
        if (state is HealthLoading) {
          return const Center(child: CircularProgressIndicator());
        }

        List<HealthRecordItem> records = [];
        if (state is HealthHistoryLoaded) {
          records = state.records;
        } else if (state is HealthSyncSuccess) {
          return const Center(child: CircularProgressIndicator());
        }

        if (records.isEmpty) {
          return Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(Icons.history, size: 64, color: Colors.grey.shade400),
                const SizedBox(height: 16),
                Text('暂无同步记录',
                    style:
                        TextStyle(fontSize: 16, color: Colors.grey.shade600)),
                const SizedBox(height: 8),
                Text('点击上方按钮同步今日运动数据',
                    style:
                        TextStyle(fontSize: 14, color: Colors.grey.shade500)),
              ],
            ),
          );
        }

        return RefreshIndicator(
          onRefresh: () async {
            context.read<HealthBloc>().add(const LoadHealthHistory());
          },
          child: ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: records.length,
            itemBuilder: (context, index) {
              final record = records[index];
              return Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  leading: CircleAvatar(
                    backgroundColor: AppTheme.stepsColor.withValues(alpha:0.1),
                    child: const Icon(Icons.directions_walk,
                        color: AppTheme.stepsColor),
                  ),
                  title: Text('${record.steps} 步'),
                  subtitle: Text(record.date),
                  trailing: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text('+${record.trueQiEarned}',
                          style: const TextStyle(
                              fontWeight: FontWeight.bold,
                              color: AppTheme.trueQiColor)),
                      const Text('真气',
                          style: TextStyle(fontSize: 11)),
                    ],
                  ),
                ),
              );
            },
          ),
        );
      },
    );
  }

  void _showPermissionDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('需要健康数据权限'),
        content: const Text(
            '同步运动数据需要读取手机健康数据的权限。\n\n请在系统设置中开启"健康"或"Health Connect"的读取权限。'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('暂不开启'),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(ctx);
              context
                  .read<HealthBloc>()
                  .add(const RequestHealthPermission());
            },
            child: const Text('去授权'),
          ),
        ],
      ),
    );
  }
}
