import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../core/di/injection.dart' show getIt;
import '../../../../core/widgets/app_snackbar.dart';
import '../../../../core/widgets/loading_view.dart';
import '../../../../l10n/translations.dart';
import '../bloc/sect_join_request_bloc.dart';
import '../bloc/sect_join_request_event.dart';
import '../bloc/sect_join_request_state.dart';

/// 宗门加入申请提交底部表单。
///
/// 用户在宗门列表点击「申请加入」时弹出。
/// 包含可选的附言输入（最长 500 字），提交后展示结果（成功/失败/等待审批）。
class JoinRequestSubmitSheet extends StatefulWidget {
  final String sectId;
  final String sectName;

  const JoinRequestSubmitSheet({
    super.key,
    required this.sectId,
    required this.sectName,
  });

  /// 便捷弹出方法。返回 true 表示用户成功提交了一个 pending 申请。
  static Future<bool> show(BuildContext context, {required String sectId, required String sectName}) async {
    final bloc = getIt<SectJoinRequestBloc>();
    final result = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      builder: (_) => BlocProvider.value(
        value: bloc,
        child: JoinRequestSubmitSheet(sectId: sectId, sectName: sectName),
      ),
    );
    return result ?? false;
  }

  @override
  State<JoinRequestSubmitSheet> createState() => _JoinRequestSubmitSheetState();
}

class _JoinRequestSubmitSheetState extends State<JoinRequestSubmitSheet> {
  static const int _maxLen = 500;
  final _noteController = TextEditingController();

  @override
  void dispose() {
    _noteController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return BlocConsumer<SectJoinRequestBloc, SectJoinRequestState>(
      listenWhen: (a, b) => b is JoinRequestActionSuccess || b is SectJoinRequestError,
      listener: (ctx, state) {
        if (state is JoinRequestActionSuccess) {
          Navigator.pop(ctx, true);
          AppSnackbar.success(ctx, state.message);
        } else if (state is SectJoinRequestError) {
          AppSnackbar.error(ctx, state.message);
        }
      },
      builder: (ctx, state) {
        final loading = state is SectJoinRequestLoading;
        return SafeArea(
          child: Padding(
            padding: EdgeInsets.only(
              left: 20, right: 20, top: 16,
              bottom: 16 + MediaQuery.of(ctx).viewInsets.bottom,
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(Icons.group_add, color: Colors.indigo),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        '申请加入「${widget.sectName}」',
                        style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  '附言将随申请一同发送给宗主与长老（可选）',
                  style: TextStyle(fontSize: 12, color: Colors.grey.shade600),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _noteController,
                  maxLength: _maxLen,
                  maxLines: 4,
                  minLines: 3,
                  decoration: const InputDecoration(
                    hintText: '请输入附言…',
                    border: OutlineInputBorder(),
                    isDense: true,
                  ),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    TextButton(
                      onPressed: loading ? null : () => Navigator.pop(ctx, false),
                      child: Text(t('common.cancel')),
                    ),
                    const Spacer(),
                    ElevatedButton.icon(
                      onPressed: loading ? null : _submit,
                      icon: loading
                          ? const SizedBox(
                              width: 16, height: 16,
                              child: LoadingView.spinner(),
                            )
                          : const Icon(Icons.send, size: 18),
                      label: Text(loading ? '提交中…' : '提交申请'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  void _submit() {
    final note = _noteController.text.trim();
    context.read<SectJoinRequestBloc>().add(SubmitJoinRequest(
      sectId: widget.sectId,
      applicantNote: note.isEmpty ? null : note,
    ));
  }
}