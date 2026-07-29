import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../core/di/injection.dart' show getIt;
import '../../../../core/widgets/app_image.dart';
import '../../../../core/widgets/app_snackbar.dart';
import '../../../../core/widgets/empty_view.dart';
import '../../../../core/widgets/loading_view.dart';
import '../../data/services/sect_api_service.dart';
import '../bloc/sect_join_request_bloc.dart';
import '../bloc/sect_join_request_event.dart';
import '../bloc/sect_join_request_state.dart';

/// 长者/宗主审批页：展示指定宗门内的 pending 申请
class PendingJoinRequestsPage extends StatefulWidget {
  final String sectId;
  final String sectName;

  const PendingJoinRequestsPage({
    super.key,
    required this.sectId,
    required this.sectName,
  });

  @override
  State<PendingJoinRequestsPage> createState() => _PendingJoinRequestsPageState();
}

class _PendingJoinRequestsPageState extends State<PendingJoinRequestsPage> {
  late final SectJoinRequestBloc _bloc;

  @override
  void initState() {
    super.initState();
    _bloc = getIt<SectJoinRequestBloc>()..setActiveSect(widget.sectId);
    _bloc.add(LoadPendingJoinRequests(widget.sectId));
  }

  @override
  void dispose() {
    // 离开页面时清空 active sect，避免 WS handler 误命中其他视图
    _bloc.setActiveSect(null);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider<SectJoinRequestBloc>.value(
      value: _bloc,
      child: _PendingJoinRequestsView(sectId: widget.sectId, sectName: widget.sectName),
    );
  }
}

class _PendingJoinRequestsView extends StatelessWidget {
  final String sectId;
  final String sectName;
  const _PendingJoinRequestsView({required this.sectId, required this.sectName});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text('$sectName · 加入申请'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: () {
              context.read<SectJoinRequestBloc>().add(LoadPendingJoinRequests(sectId));
            },
          ),
        ],
      ),
      body: BlocConsumer<SectJoinRequestBloc, SectJoinRequestState>(
        listenWhen: (a, b) => b is JoinRequestActionSuccess || b is SectJoinRequestError,
        listener: (ctx, state) {
          if (state is JoinRequestActionSuccess) {
            AppSnackbar.success(ctx, state.message);
            // 重新拉取当前宗门的待审批（state 已被覆盖为 JoinRequestActionSuccess，所以这里直接用 widget.sectId）
            ctx.read<SectJoinRequestBloc>().add(LoadPendingJoinRequests(sectId));
          } else if (state is SectJoinRequestError) {
            AppSnackbar.error(ctx, state.message);
          }
        },
        builder: (ctx, state) {
          if (state is SectJoinRequestLoading || state is SectJoinRequestInitial) {
            return const LoadingView.spinner();
          }
          if (state is SectJoinRequestError) {
            return Center(child: Text(state.message));
          }
          // 审核成功后 state 短暂为 JoinRequestActionSuccess，用其携带的上一份待审批
          // 列表继续渲染，避免 listener 触发重新拉取前出现空白帧。
          List<SectJoinRequest>? items;
          String activeSectId = sectId;
          if (state is PendingJoinRequestsLoaded) {
            items = state.items;
            activeSectId = state.sectId;
          } else if (state is JoinRequestActionSuccess &&
              state.previousPendingSectId == sectId) {
            items = state.previousPendingItems;
          }
          if (items != null) {
            if (items.isEmpty) {
              return const EmptyView(
                icon: Icons.people_outline,
                title: '暂无待审批申请',
                subtitle: '新申请会通过通知实时推送',
              );
            }
            final list = items;
            return RefreshIndicator(
              onRefresh: () async => ctx
                  .read<SectJoinRequestBloc>()
                  .add(LoadPendingJoinRequests(activeSectId)),
              child: ListView.separated(
                padding: const EdgeInsets.all(12),
                itemCount: list.length,
                separatorBuilder: (_, __) => const SizedBox(height: 8),
                itemBuilder: (ctx, i) => _RequestCard(request: list[i]),
              ),
            );
          }
          return const SizedBox.shrink();
        },
      ),
    );
  }
}

class _RequestCard extends StatelessWidget {
  final SectJoinRequest request;
  const _RequestCard({required this.request});

  @override
  Widget build(BuildContext context) {
    final nickname = request.nickname ?? '道友';
    final avatar = request.avatar;
    final realmLvl = request.realmLevel ?? 0;
    return Card(
      margin: EdgeInsets.zero,
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                CircleAvatar(
                  radius: 20,
                  backgroundColor: Colors.indigo.shade50,
                  child: avatar != null && avatar.isNotEmpty
                      ? AppImage(
                          url: avatar,
                          width: 40,
                          height: 40,
                          borderRadius: 20,
                          semanticLabel: nickname,
                          errorWidget: Text(
                            _initials(nickname),
                            style: const TextStyle(color: Colors.indigo),
                          ),
                        )
                      : Text(_initials(nickname), style: const TextStyle(color: Colors.indigo)),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(nickname, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15)),
                      Text('境界：$realmLvl',
                          style: TextStyle(fontSize: 12, color: Colors.grey.shade500)),
                    ],
                  ),
                ),
                Text(_relative(request.createdAt),
                    style: TextStyle(fontSize: 12, color: Colors.grey.shade500)),
              ],
            ),
            if (request.applicantNote != null && request.applicantNote!.isNotEmpty) ...[
              const SizedBox(height: 8),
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
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () => _confirmDecision(context, 'rejected'),
                    icon: const Icon(Icons.close, size: 16),
                    label: const Text('拒绝'),
                    style: OutlinedButton.styleFrom(foregroundColor: Colors.red),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: ElevatedButton.icon(
                    onPressed: () => _confirmDecision(context, 'approved'),
                    icon: const Icon(Icons.check, size: 16),
                    label: const Text('批准'),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  String _initials(String s) {
    final t = s.trim();
    if (t.isEmpty) return '?';
    return t.substring(0, 1).toUpperCase();
  }

  String _relative(DateTime dt) {
    final diff = DateTime.now().difference(dt.toLocal());
    if (diff.inMinutes < 1) return '刚刚';
    if (diff.inHours < 1) return '${diff.inMinutes} 分钟前';
    if (diff.inDays < 1) return '${diff.inHours} 小时前';
    if (diff.inDays < 7) return '${diff.inDays} 天前';
    return '${dt.month}/${dt.day}';
  }

  void _confirmDecision(BuildContext context, String decision) {
    final controller = TextEditingController();
    showDialog<bool>(
      context: context,
      builder: (dCtx) => AlertDialog(
        title: Text(decision == 'approved' ? '批准加入' : '拒绝加入'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('${request.nickname ?? '该道友'}（附言：${request.applicantNote ?? '无'}）'),
            const SizedBox(height: 12),
            TextField(
              controller: controller,
              maxLength: 200,
              maxLines: 2,
              decoration: InputDecoration(
                labelText: decision == 'approved' ? '欢迎语（可选）' : '驳回理由（可选）',
                border: const OutlineInputBorder(),
                isDense: true,
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () {
              controller.dispose();
              Navigator.pop(dCtx, false);
            },
            child: const Text('取消'),
          ),
          TextButton(
            onPressed: () {
              controller.dispose();
              Navigator.pop(dCtx, true);
            },
            child: Text(decision == 'approved' ? '批准' : '拒绝'),
          ),
        ],
      ),
    ).then((ok) {
      if (ok == true && context.mounted) {
        context.read<SectJoinRequestBloc>().add(ReviewJoinRequest(
          requestId: request.id,
          decision: decision,
          reviewNote: controller.text.trim().isEmpty ? null : controller.text.trim(),
        ));
      }
    });
  }
}