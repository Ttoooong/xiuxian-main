import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:get_it/get_it.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../chat/data/services/chat_api_service.dart';
import '../../../chat/presentation/pages/chat_page.dart';
import '../../data/models/friend_model.dart';
import '../../data/services/friend_api_service.dart';
import '../bloc/friend_bloc.dart';
import '../bloc/friend_event.dart';
import '../bloc/friend_state.dart';

/// 好友页面
class FriendPage extends StatelessWidget {
  const FriendPage({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => FriendBloc(
        friendApiService: GetIt.instance<FriendApiService>(),
      )..add(const LoadFriends()),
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

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return BlocConsumer<FriendBloc, FriendState>(
      listener: (context, state) {
        if (state is FriendError) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(state.message), backgroundColor: Colors.red),
          );
        }
        if (state is FriendActionSuccess) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(state.message)),
          );
        }
      },
      builder: (context, state) {
        final friends = _getFriends(state);
        final requests = _getRequests(state);

        return Scaffold(
          appBar: AppBar(
            title: const Text('好友'),
            bottom: TabBar(
              controller: _tabController,
              tabs: [
                Tab(
                    text: '好友 (${friends.length})',
                    icon: const Icon(Icons.people)),
                Tab(
                    text: '请求 (${requests.length})',
                    icon: const Icon(Icons.person_add)),
              ],
            ),
          ),
          body: (state is FriendLoading)
              ? const Center(child: CircularProgressIndicator())
              : TabBarView(
                  controller: _tabController,
                  children: [
                    _buildFriendsList(context, friends),
                    _buildRequestsList(context, requests),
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

  Widget _buildFriendsList(BuildContext context, List<Friend> friends) {
    if (friends.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.people_outline, size: 80, color: Colors.grey[400]),
            const SizedBox(height: 16),
            Text(
              '暂无好友',
              style: TextStyle(color: Colors.grey[600], fontSize: 16),
            ),
            const SizedBox(height: 8),
            ElevatedButton(
              onPressed: () => _showAddFriendDialog(context),
              child: const Text('添加好友'),
            ),
          ],
        ),
      );
    }

    return ListView.builder(
      padding: const EdgeInsets.all(12),
      itemCount: friends.length,
      itemBuilder: (context, index) {
        final friend = friends[index];
        return Card(
          margin: const EdgeInsets.only(bottom: 8),
          child: ListTile(
            leading: CircleAvatar(
              backgroundColor: AppTheme.primaryColor.withValues(alpha:0.2),
              child: Text(
                friend.nickname[0].toUpperCase(),
                style: TextStyle(color: AppTheme.primaryColor),
              ),
            ),
            title: Text(friend.nickname),
            subtitle: Text('境界: ${friend.realmName}'),
            trailing: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  '${friend.totalQi}',
                  style: TextStyle(
                    color: AppTheme.primaryColor,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(width: 4),
                const Text('真气'),
                const SizedBox(width: 8),
                IconButton(
                  icon: const Icon(Icons.chat_bubble_outline, size: 20),
                  onPressed: () async {
                    try {
                      final chatService = GetIt.I<ChatApiService>();
                      final room =
                          await chatService.createPrivateRoom(friend.friendId);
                      if (context.mounted) {
                        Navigator.push(
                            context,
                            MaterialPageRoute(
                              builder: (_) => ChatDetailPage(
                                  roomId: room.id,
                                  roomName: friend.nickname),
                            ));
                      }
                    } catch (e) {
                      if (context.mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                              content: Text('打开聊天失败: $e'),
                              backgroundColor: Colors.red),
                        );
                      }
                    }
                  },
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildRequestsList(
      BuildContext context, List<FriendRequest> pendingRequests) {
    if (pendingRequests.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.person_add_disabled, size: 80, color: Colors.grey[400]),
            const SizedBox(height: 16),
            Text(
              '暂无好友请求',
              style: TextStyle(color: Colors.grey[600], fontSize: 16),
            ),
          ],
        ),
      );
    }

    return ListView.builder(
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
                  backgroundColor: AppTheme.primaryColor.withValues(alpha:0.2),
                  child: Text(
                    request.nickname[0].toUpperCase(),
                    style: TextStyle(color: AppTheme.primaryColor),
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
                        '请求添加您为好友',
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
                      icon: const Icon(Icons.check_circle,
                          color: Colors.green),
                      onPressed: () {
                        context
                            .read<FriendBloc>()
                            .add(AcceptRequest(request.userId));
                      },
                    ),
                    IconButton(
                      icon:
                          const Icon(Icons.cancel, color: Colors.red),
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

  void _showAddFriendDialog(BuildContext context) {
    final controller = TextEditingController();
    showDialog(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('添加好友'),
        content: TextField(
          controller: controller,
          decoration: const InputDecoration(
            hintText: '输入用户名',
            labelText: '用户名',
          ),
          textInputAction: TextInputAction.done,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: const Text('取消'),
          ),
          ElevatedButton(
            onPressed: () {
              final username = controller.text.trim();
              if (username.isEmpty) {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('请输入用户名')),
                );
                return;
              }

              Navigator.pop(dialogContext);
              context.read<FriendBloc>().add(SendRequestByUsername(username));
            },
            child: const Text('发送请求'),
          ),
        ],
      ),
    );
  }
}
