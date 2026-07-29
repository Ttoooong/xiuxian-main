import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:get_it/get_it.dart';

import '../../../../core/theme/app_theme.dart';
import '../bloc/health_bloc.dart';
import '../bloc/health_event.dart';
import '../bloc/health_state.dart';
import '../../data/services/health_api_service.dart';
import '../../data/services/health_device_service.dart';
import '../../../../l10n/translations.dart';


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
                    content: Text('${t('home.sync')} 成功！获得 ${state.earnedQi} ${t('common.qi')}'),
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
              appBar: AppBar(
                title: Text('健康数据 ${t('home.sync')}'),
                actions: [
                  IconButton(
                    icon: const Icon(Icons.health_and_safety_outlined),
                    tooltip: '撤销健康数据授权',
                    onPressed: () => _showRevokeDialog(context),
                  ),
                ],
              ),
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
                              Text('今日已 ${t('home.sync')}',
                                  style: TextStyle(
                                      fontSize: 15, fontWeight: FontWeight.bold)),
                              Text(
                                "获得 ${state.earnedQi} ${t('common.qi')}（${state.earnedMultiplier}x 加成）",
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
                          '需要健康数据权限才能 ${t('home.sync')}，请授权后 ${t('common.retry')}',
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
                    state is HealthPermissionDenied ? '授权并 ${t('home.sync')}' : '${t('home.sync')} 今日 ${t('health.exercise')}数据',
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
          // 同步成功后会异步刷新历史；此处展示空态以避免 loading 死循环
          // 历史刷新完成后 BlocBuilder 会重建到 HealthHistoryLoaded
        } else if (state is HealthError) {
          return Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.error_outline, size: 56, color: Colors.red.shade300),
                  const SizedBox(height: 12),
                  Text(state.message,
                      textAlign: TextAlign.center,
                      style: TextStyle(color: Colors.red.shade700)),
                ],
              ),
            ),
          );
        }

        if (records.isEmpty) {
          return Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(Icons.history, size: 64, color: Colors.grey.shade400),
                const SizedBox(height: 16),
                Text("暂无\${t('home.sync')}记录",
                    style:
                        TextStyle(fontSize: 16, color: Colors.grey.shade600)),
                const SizedBox(height: 8),
                Text("点击上方按钮\${t('home.sync')}今日\${t('health.exercise')}数据",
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
            // ignore: deprecated_member_use
            cacheExtent: 200,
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
                      Text(t('common.qi'),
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
        title: Text('需要健康数据权限'),
        content: Text(
            '${t('home.sync')} ${t('health.exercise')}数据需要读取手机健康数据的权限。\n\n请在系统 ${t('settings.title')} 中开启"健康"或"Health Connect"的读取权限。'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: Text('暂不开启'),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(ctx);
              context
                  .read<HealthBloc>()
                  .add(const RequestHealthPermission());
            },
            child: Text('去授权'),
          ),
        ],
      ),
    );
  }

  /// 撤销授权引导 dialog
  ///
  /// 健康数据的真正"撤销"必须在系统层完成（HealthKit / Health Connect），
  /// 应用层无法直接调用 revoke API。本方法跳转系统设置页让用户手动关闭。
  /// 后端仅清空本地缓存（不入库的 health_records 不删；用户撤销后下次同步会
  /// 失败，前端 fallback 到 HealthPermissionDenied 提示）。
  void _showRevokeDialog(BuildContext context) {
    final platformHint = Platform.isIOS
        ? 'iOS：请在"健康 App → 共享"中关闭本应用的读取权限'
        : 'Android：请在"Health Connect → 数据来源与权限"中关闭本应用的读取权限';
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('撤销健康数据授权'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('健康数据的权限由系统统一管理，应用层无法直接撤销。'),
            const SizedBox(height: 8),
            Text(platformHint, style: const TextStyle(fontSize: 13)),
            const SizedBox(height: 8),
            const Text(
              '点击"去设置"将打开系统健康设置页；撤销后再次同步将需要重新授权。',
              style: TextStyle(fontSize: 12, color: Colors.grey),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('取消'),
          ),
          ElevatedButton(
            onPressed: () async {
              Navigator.pop(ctx);
              await GetIt.I<HealthDeviceService>().openHealthSettings();
              // 重新探测权限：失败则弹 HealthPermissionDenied 让用户知情
              final stillGranted = await GetIt.I<HealthDeviceService>().hasPermissions();
              if (!stillGranted && context.mounted) {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('已撤销健康数据权限，下次同步需重新授权'),
                    backgroundColor: Colors.orange,
                  ),
                );
              }
            },
            child: const Text('去设置'),
          ),
        ],
      ),
    );
  }
}
