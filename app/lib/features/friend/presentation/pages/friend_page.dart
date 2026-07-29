import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:get_it/get_it.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/loading_view.dart';
import '../../../../core/widgets/empty_view.dart';
import '../../../../core/widgets/app_snackbar.dart';
import '../../../../core/widgets/app_dialog.dart';
import '../../../../core/widgets/online_avatar.dart';
import '../../../../core/network/ws_client.dart';
import '../../../../l10n/translations.dart';
import '../../../chat/data/services/chat_api_service.dart';
import '../../../chat/presentation/pages/chat_page.dart';
import '../../data/models/friend_model.dart';
import '../bloc/friend_bloc.dart';
import '../bloc/friend_event.dart';
import '../bloc/friend_state.dart';

/// 好友页面
class FriendPage extends StatelessWidget {
  const FriendPage({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider.value(
      value: GetIt.instance<FriendBloc>()..add(const LoadFriends()),
      child: const _FriendView(),
    );
  }
}

class _FriendView extends StatefulWidget {
  const _FriendView();

  @override
  State<_FriendView> createState() => _FriendViewState();
}

class _FriendViewState extends State<_FriendView>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;
  StreamSubscription<WsEvent>? _wsSub;
  final Map<String, bool> _friendOnlineStatus = <String, bool>{};

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 3, vsync: this);
    _subscribePresence();
  }

  void _subscribePresence() {
    final ws = GetIt.I<WsClient>();
    _wsSub = ws.events.listen((event) {
      if (event is PresenceChanged) {
        if (!mounted) return;
        setState(() {
          _friendOnlineStatus[event.userId] = event.online;
        });
      } else if (event is Connected) {
        if (!mounted) return;
        // 重连后清空旧缓存，避免展示过期状态
        setState(_friendOnlineStatus.clear);
      }
    });
  }

  @override
  void dispose() {
    _wsSub?.cancel();
    _tabController.dispose();
    super.dispose();
  }

  String _nicknameInitial(String? nickname) {
    if (nickname == null || nickname.isEmpty) return '?';
    return nickname.substring(0, 1).toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    return BlocConsumer<FriendBloc, FriendState>(
      listener: (context, state) {
        if (state is FriendError) {
          AppSnackbar.error(context, state.message);
        }
        if (state is FriendActionSuccess) {
          AppSnackbar.success(context, state.message);
        }
      },
      builder: (context, state) {
        final friends = _getFriends(state);
        final requests = _getRequests(state);
        final blocked = _getBlocked(state);

        return Scaffold(
          appBar: AppBar(
            title: Text(t('friend.title')),
            bottom: TabBar(
              controller: _tabController,
              tabs: [
                Tab(
                  icon: const Icon(Icons.people),
                  child: Semantics(
                    label: tf('friend.semantics.tab_friends', {'count': friends.length}),
                    selected: _tabController.index == 0,
                    child: Text(
                      '${t('friend.tab_friends')} (${friends.length})',
                      semanticsLabel: '',
                    ),
                  ),
                ),
                Tab(
                  icon: const Icon(Icons.person_add),
                  child: Semantics(
                    label: tf('friend.semantics.tab_requests', {'count': requests.length}),
                    selected: _tabController.index == 1,
                    child: Text(
                      '${t('friend.tab_requests')} (${requests.length})',
                      semanticsLabel: '',
                    ),
                  ),
                ),
                Tab(
                  icon: const Icon(Icons.block),
                  child: Semantics(
                    label: tf('friend.semantics.tab_blocked', {'count': blocked.length}),
                    selected: _tabController.index == 2,
                    child: Text(
                      '${t('friend.tab_blocked')} (${blocked.length})',
                      semanticsLabel: '',
                    ),
                  ),
                ),
              ],
            ),
          ),
          body: (state is FriendLoading)
              ? const LoadingView.spinner()
              : TabBarView(
                  controller: _tabController,
                  children: [
                    _buildFriendsList(context, friends),
                    _buildRequestsList(context, requests),
                    _buildBlockedList(context, blocked),
                  ],
                ),
          floatingActionButton: FloatingActionButton(
            onPressed: () => _showAddFriendDialog(context),
            backgroundColor: AppTheme.primaryColor,
            child: const Icon(Icons.person_add),
          ),
        );
      },
    );
  }

  List<Friend> _getFriends(FriendState state) {
    if (state is FriendsLoaded) return state.friends;
    if (state is FriendActionSuccess && state.friends != null) {
      return state.friends!;
    }
    return [];
  }

  List<FriendRequest> _getRequests(FriendState state) {
    if (state is FriendsLoaded) return state.pendingRequests;
    if (state is FriendActionSuccess && state.pendingRequests != null) {
      return state.pendingRequests!;
    }
    if (state is RequestsLoaded) return state.requests;
    return [];
  }

  List<Friend> _getBlocked(FriendState state) {
    if (state is FriendsLoaded) return state.blockedUsers;
    if (state is FriendActionSuccess && state.blockedUsers != null) {
      return state.blockedUsers!;
    }
    return [];
  }

  Widget _buildFriendsList(BuildContext context, List<Friend> friends) {
    if (friends.isEmpty) {
      return EmptyView(
        icon: Icons.people_outline,
        title: t('friend.no_friends'),
        actionLabel: t('friend.add'),
        onAction: () => _showAddFriendDialog(context),
      );
    }

    return ListView.builder(
      // ignore: deprecated_member_use
      cacheExtent: 200,
      padding: const EdgeInsets.all(12),
      itemCount: friends.length,
      itemBuilder: (context, index) {
        final friend = friends[index];
        final isOnline = _friendOnlineStatus[friend.friendId] ?? false;
        return Card(
          margin: const EdgeInsets.only(bottom: 8),
          child: ListTile(
            leading: OnlineAvatar(
              online: isOnline,
              child: CircleAvatar(
                backgroundColor: AppTheme.primaryColor.withValues(alpha: 0.2),
                child: Text(
                  _nicknameInitial(friend.nickname),
                  style: const TextStyle(color: AppTheme.primaryColor),
                ),
              ),
            ),
            title: Text(friend.nickname),
            subtitle:
                Text('${t('friend.realm_label')}: ${friend.realmName ?? t('common.unknown')}'),
            trailing: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  '${friend.totalQi}',
                  style: const TextStyle(
                    color: AppTheme.primaryColor,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(width: 4),
                Text(t('common.qi')),
                const SizedBox(width: 8),
                IconButton(
                  icon: const Icon(Icons.chat_bubble_outline, size: 20),
                  onPressed: () async {
                    try {
                      final chatService = GetIt.I<ChatApiService>();
                      final room = await chatService.createPrivateRoom(
                          friend.friendId);
                      if (context.mounted) {
                        Navigator.push(
                          context,
                          MaterialPageRoute(
                            builder: (_) => ChatDetailPage(
                                roomId: room.id, roomName: friend.nickname),
                          ),
                        );
                      }
                    } catch (e) {
                      if (context.mounted) {
                        AppSnackbar.error(context, '${t('friend.chat_open_failed')}: $e');
                      }
                    }
                  },
                ),
                PopupMenuButton<String>(
                  icon: const Icon(Icons.more_vert, size: 20),
                  tooltip: t('friend.menu_more'),
                  onSelected: (value) {
                    if (value == 'block') {
                      _showBlockDialog(context, friend);
                    }
                  },
                  itemBuilder: (_) => [
                    PopupMenuItem(
                      value: 'block',
                      child: Row(
                        children: [
                          const Icon(Icons.block, size: 18),
                          const SizedBox(width: 8),
                          Text(t('friend.block_action')),
                        ],
                      ),
                    ),
                  ],
                ),
              ],
            ),
            onLongPress: () => _showBlockDialog(context, friend),
          ),
        );
      },
    );
  }

  Widget _buildRequestsList(
      BuildContext context, List<FriendRequest> pendingRequests) {
    if (pendingRequests.isEmpty) {
      return EmptyView(
        icon: Icons.person_add_disabled,
        title: t('friend.no_requests'),
      );
    }

    return ListView.builder(
      // ignore: deprecated_member_use
      cacheExtent: 200,
      padding: const EdgeInsets.all(12),
      itemCount: pendingRequests.length,
      itemBuilder: (context, index) {
        final request = pendingRequests[index];
        return Card(
          margin: const EdgeInsets.only(bottom: 8),
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(
              children: [
                CircleAvatar(
                  backgroundColor:
                      AppTheme.primaryColor.withValues(alpha: 0.2),
                  child: Text(
                    _nicknameInitial(request.nickname),
                    style: const TextStyle(color: AppTheme.primaryColor),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        request.nickname,
                        style: const TextStyle(fontWeight: FontWeight.bold),
                      ),
                      Text(
                        t('friend.request_add_you'),
                        style:
                            TextStyle(color: Colors.grey[600], fontSize: 12),
                      ),
                    ],
                  ),
                ),
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    IconButton(
                      icon: const Icon(Icons.check_circle, color: Colors.green),
                      onPressed: () {
                        context
                            .read<FriendBloc>()
                            .add(AcceptRequest(request.userId));
                      },
                    ),
                    IconButton(
                      icon: const Icon(Icons.cancel, color: Colors.red),
                      onPressed: () {
                        context
                            .read<FriendBloc>()
                            .add(RejectRequest(request.userId));
                      },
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

  Widget _buildBlockedList(BuildContext context, List<Friend> blocked) {
    if (blocked.isEmpty) {
      return EmptyView(
        icon: Icons.block,
        title: t('friend.no_blocked'),
      );
    }

    return ListView.builder(
      // ignore: deprecated_member_use
      cacheExtent: 200,
      padding: const EdgeInsets.all(12),
      itemCount: blocked.length,
      itemBuilder: (context, index) {
        final user = blocked[index];
        return Card(
          margin: const EdgeInsets.only(bottom: 8),
          child: ListTile(
            leading: CircleAvatar(
              backgroundColor: Colors.grey.shade300,
              child: Text(
                _nicknameInitial(user.nickname),
                style: const TextStyle(color: Colors.black54),
              ),
            ),
            title: Text(user.nickname),
            subtitle:
                Text('${t('friend.realm_label')}: ${user.realmName}'),
            trailing: TextButton.icon(
              onPressed: () => _showUnblockDialog(context, user),
              icon: const Icon(Icons.lock_open, size: 18),
              label: Text(t('friend.unblock')),
            ),
          ),
        );
      },
    );
  }

  void _showBlockDialog(BuildContext context, Friend friend) {
    final bloc = context.read<FriendBloc>();
    const reasons = <String>['骚扰', '欺诈', '垃圾广告', '其他'];
    showModalBottomSheet<void>(
      context: context,
      builder: (sheetCtx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.all(16),
              child: Text(
                t('friend.block_dialog_title'),
                style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
              ),
            ),
            const Divider(height: 1),
            for (final reason in reasons)
              ListTile(
                leading: const Icon(Icons.flag_outlined, color: Colors.redAccent),
                title: Text(reason),
                onTap: () {
                  Navigator.pop(sheetCtx);
                  _confirmBlock(context, bloc, friend, reason);
                },
              ),
            ListTile(
              leading: const Icon(Icons.close),
              title: Text(t('common.cancel')),
              onTap: () => Navigator.pop(sheetCtx),
            ),
          ],
        ),
      ),
    );
  }

  void _confirmBlock(BuildContext context, FriendBloc bloc, Friend friend, String reason) {
    AppDialog.confirm(
      context,
      title: t('friend.block_dialog_title'),
      message: '${t('friend.block_dialog_message')}\n拉黑原因：$reason',
      confirmLabel: t('friend.block_action'),
      cancelLabel: t('common.cancel'),
      isDestructive: true,
    ).then((ok) {
      if (ok == true) bloc.add(BlockUser(friend.friendId, reason: reason));
    });
  }

  void _showUnblockDialog(BuildContext context, Friend user) {
    final bloc = context.read<FriendBloc>();
    AppDialog.confirm(
      context,
      title: t('friend.unblock_dialog_title'),
      message: t('friend.unblock_dialog_message'),
      confirmLabel: t('friend.unblock'),
      cancelLabel: t('common.cancel'),
    ).then((ok) {
      if (ok == true) bloc.add(UnblockUser(user.friendId));
    });
  }

  void _showAddFriendDialog(BuildContext context) {
    final bloc = context.read<FriendBloc>();
    AppDialog.prompt(
      context,
      title: t('friend.add'),
      hintText: t('friend.input_username'),
      confirmLabel: t('friend.send_request'),
      cancelLabel: t('common.cancel'),
    ).then((username) {
      final trimmed = username?.trim() ?? '';
      if (trimmed.isEmpty) {
        AppSnackbar.warning(context, t('friend.username_required'));
        return;
      }
      bloc.add(SendRequestByUsername(trimmed));
    });
  }
}
