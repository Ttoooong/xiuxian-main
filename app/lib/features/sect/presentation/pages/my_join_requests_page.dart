import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/di/injection.dart' show getIt;
import '../../../../core/widgets/app_snackbar.dart';
import '../../../../core/widgets/empty_view.dart';
import '../../../../core/widgets/loading_view.dart';
import '../../../../l10n/translations.dart';
import '../../data/services/sect_api_service.dart';
import '../bloc/sect_join_request_bloc.dart';
import '../bloc/sect_join_request_event.dart';
import '../bloc/sect_join_request_state.dart';

/// 我的加入申请列表页（所有用户都能看）
class MyJoinRequestsPage extends StatefulWidget {
  const MyJoinRequestsPage({super.key});

  @override
  State<MyJoinRequestsPage> createState() => _MyJoinRequestsPageState();
}

class _MyJoinRequestsPageState extends State<MyJoinRequestsPage> {
  late final SectJoinRequestBloc _bloc;

  @override
  void initState() {
    super.initState();
    _bloc = getIt<SectJoinRequestBloc>();
    _bloc.add(const LoadMyJoinRequests());
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider<SectJoinRequestBloc>.value(
      value: _bloc,
      child: const _MyJoinRequestsView(),
    );
  }
}

class _MyJoinRequestsView extends StatelessWidget {
  const _MyJoinRequestsView();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('我的加入申请')),
      body: BlocConsumer<SectJoinRequestBloc, SectJoinRequestState>(
        listenWhen: (a, b) => b is JoinRequestActionSuccess || b is SectJoinRequestError,
        listener: (ctx, state) {
          if (state is JoinRequestActionSuccess) {
            AppSnackbar.success(ctx, state.message);
            ctx.read<SectJoinRequestBloc>().add(const LoadMyJoinRequests());
          } else if (state is SectJoinRequestError) {
            AppSnackbar.error(ctx, state.message);
          }
        },
        builder: (ctx, state) {
          if (state is SectJoinRequestLoading ||
              state is SectJoinRequestInitial ||
              state is JoinRequestActionSuccess) {
            // 撤销成功后 listener 会立刻重新拉取，这里用 spinner 衔接避免空白帧。
            return const LoadingView.spinner();
          }
          if (state is SectJoinRequestError) {
            return Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Text(state.message, textAlign: TextAlign.center),
              ),
            );
          }
          if (state is MyJoinRequestsLoaded) {
            if (state.items.isEmpty) {
              return EmptyView(
                icon: Icons.inbox_outlined,
                title: '暂无申请记录',
                subtitle: '在宗门列表点击「申请加入」即可发起',
                actionLabel: '去逛逛',
                onAction: () => ctx.go('/sect'),
              );
            }
            return RefreshIndicator(
              onRefresh: () async => ctx.read<SectJoinRequestBloc>().add(const LoadMyJoinRequests()),
              child: ListView.separated(
                padding: const EdgeInsets.all(12),
                itemCount: state.items.length,
                separatorBuilder: (_, __) => const SizedBox(height: 8),
                itemBuilder: (ctx, i) => _MyRequestTile(request: state.items[i]),
              ),
            );
          }
          return const SizedBox.shrink();
        },
      ),
    );
  }
}

class _MyRequestTile extends StatelessWidget {
  final SectJoinRequest request;
  const _MyRequestTile({required this.request});

  Color _statusColor() {
    switch (request.status) {
      case 'pending': return Colors.orange;
      case 'approved': return Colors.green;
      case 'rejected': return Colors.red;
      case 'cancelled': return Colors.grey;
      default: return Colors.grey;
    }
  }

  String _statusLabel() {
    switch (request.status) {
      case 'pending': return '待审批';
      case 'approved': return '已通过';
      case 'rejected': return '已拒绝';
      case 'cancelled': return '已撤销';
      default: return request.status;
    }
  }

  IconData _statusIcon() {
    switch (request.status) {
      case 'pending': return Icons.hourglass_top;
      case 'approved': return Icons.check_circle;
      case 'rejected': return Icons.cancel;
      case 'cancelled': return Icons.block;
      default: return Icons.help_outline;
    }
  }

  @override
  Widget build(BuildContext context) {
    final color = _statusColor();
    return Card(
      margin: EdgeInsets.zero,
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(_statusIcon(), color: color, size: 18),
                const SizedBox(width: 6),
                Text(_statusLabel(),
                    style: TextStyle(color: color, fontWeight: FontWeight.w600)),
                const Spacer(),
                Text(_formatTime(request.createdAt),
                    style: TextStyle(fontSize: 12, color: Colors.grey.shade500)),
              ],
            ),
            const SizedBox(height: 6),
            Text('宗门 ID: ${request.sectId.substring(0, 8)}…',
                style: TextStyle(fontSize: 12, color: Colors.grey.shade600)),
            if (request.applicantNote != null && request.applicantNote!.isNotEmpty) ...[
              const SizedBox(height: 6),
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: Colors.grey.shade100,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text('附言：${request.applicantNote}',
                    style: TextStyle(fontSize: 13, color: Colors.grey.shade700)),
              ),
            ],
            if (request.reviewNote != null && request.reviewNote!.isNotEmpty) ...[
              const SizedBox(height: 6),
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: color.withValues(alpha: 0.08),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Row(
                  children: [
                    Icon(Icons.feedback_outlined, size: 14, color: color),
                    const SizedBox(width: 4),
                    Expanded(child: Text('审批备注：${request.reviewNote}',
                        style: TextStyle(fontSize: 12, color: color))),
                  ],
                ),
              ),
            ],
            if (request.isPending) ...[
              const SizedBox(height: 8),
              Align(
                alignment: Alignment.centerRight,
                child: TextButton.icon(
                  onPressed: () => _confirmCancel(context),
                  icon: const Icon(Icons.close, size: 16),
                  label: const Text('撤销申请'),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  void _confirmCancel(BuildContext context) {
    showDialog<bool>(
      context: context,
      builder: (dCtx) => AlertDialog(
        title: const Text('撤销申请？'),
        content: const Text('撤销后无法恢复，需要重新提交。'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(dCtx, false), child: Text(t('common.cancel'))),
          TextButton(onPressed: () => Navigator.pop(dCtx, true), child: const Text('确认撤销')),
        ],
      ),
    ).then((ok) {
      if (ok == true && context.mounted) {
        context.read<SectJoinRequestBloc>().add(CancelJoinRequest(request.id));
      }
    });
  }

  String _formatTime(DateTime dt) {
    final d = dt.toLocal();
    final now = DateTime.now();
    if (d.year == now.year && d.month == now.month && d.day == now.day) {
      return '${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';
    }
    return '${d.month}/${d.day}';
  }
}