import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/widgets/app_image.dart';
import '../../data/services/moments_api_service.dart';
import '../../../../core/network/ws_client.dart';
import '../bloc/moments_bloc.dart';
import 'post_publish_page.dart';
import 'post_detail_page.dart';

class MomentsPage extends StatelessWidget {
  const MomentsPage({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => MomentsBloc(
        apiService: context.read<MomentsApiService>(),
        wsClient: context.read<WsClient>(),
      )..add(const LoadMoments()),
      child: const _MomentsView(),
    );
  }
}

class _MomentsView extends StatefulWidget {
  const _MomentsView();
  @override
  State<_MomentsView> createState() => _MomentsViewState();
}

class _MomentsViewState extends State<_MomentsView> {
  final _scrollController = ScrollController();

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(() {
      if (_scrollController.position.pixels >= _scrollController.position.maxScrollExtent - 200) {
        context.read<MomentsBloc>().add(const LoadMoreMoments());
      }
    });
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('道友动态'), actions: [
        IconButton(
          icon: const Icon(Icons.add_circle_outline),
          onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const PostPublishPage())),
        ),
      ]),
      body: BlocBuilder<MomentsBloc, MomentsState>(
        builder: (context, state) {
          if (state is MomentsLoading) {
            return const Center(child: CircularProgressIndicator());
          }
          if (state is MomentsError) {
            return Center(child: Text('加载失败: ${state.message}'));
          }
          if (state is MomentsLoaded) {
            if (state.posts.isEmpty) {
              return const Center(child: Text('暂无动态，点击右上角发布第一条'));
            }
            return RefreshIndicator(
              onRefresh: () async => context.read<MomentsBloc>().add(const LoadMoments()),
              child: ListView.builder(
                controller: _scrollController,
                // ignore: deprecated_member_use
                cacheExtent: 200,
                itemCount: state.posts.length + (state.hasMore ? 1 : 0),
                itemBuilder: (context, index) {
                  if (index == state.posts.length) {
                    return const Center(child: Padding(padding: EdgeInsets.all(16), child: CircularProgressIndicator(strokeWidth: 2)));
                  }
                  final post = state.posts[index];
                  return _PostCard(
                    post: post,
                    onTap: () => Navigator.push(context, MaterialPageRoute(
                      builder: (_) => PostDetailPage(postId: post.id, post: post),
                    )),
                    onLike: () => context.read<MomentsBloc>().add(ToggleLike(postId: post.id, liked: post.liked)),
                  );
                },
              ),
            );
          }
          return const SizedBox();
        },
      ),
    );
  }
}

class _PostCard extends StatelessWidget {
  final Post post;
  final VoidCallback onTap;
  final VoidCallback onLike;
  const _PostCard({required this.post, required this.onTap, required this.onLike});

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  CircleAvatar(
                    radius: 20,
                    backgroundImage: post.authorAvatar != null ? NetworkImage(post.authorAvatar!) : null,
                    child: post.authorAvatar == null ? const Icon(Icons.person) : null,
                  ),
                  const SizedBox(width: 10),
                  Expanded(child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(post.authorNickname ?? '未知', style: const TextStyle(fontWeight: FontWeight.bold)),
                      if (post.authorRealm != null) Text(post.authorRealm!, style: TextStyle(color: Colors.grey[600], fontSize: 12)),
                    ],
                  )),
                  Text(_timeAgo(post.createdAt), style: TextStyle(color: Colors.grey[500], fontSize: 12)),
                ],
              ),
              const SizedBox(height: 8),
              Text(post.content),
              if (post.images.isNotEmpty) ...[
                const SizedBox(height: 8),
                SizedBox(
                  height: 100,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: post.images.length,
                    separatorBuilder: (_, __) => const SizedBox(width: 4),
                    itemBuilder: (_, i) => AppImage(
                      url: post.images[i],
                      width: 100,
                      height: 100,
                      fit: BoxFit.cover,
                      borderRadius: 8,
                    ),
                  ),
                ),
              ],
              const SizedBox(height: 8),
              Row(
                children: [
                  IconButton(
                    icon: Icon(post.liked ? Icons.favorite : Icons.favorite_border, color: post.liked ? Colors.red : null),
                    onPressed: onLike,
                    constraints: const BoxConstraints(),
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                  ),
                  Text('${post.likeCount}', style: const TextStyle(fontSize: 12)),
                  const SizedBox(width: 16),
                  const Icon(Icons.chat_bubble_outline, size: 18),
                  const SizedBox(width: 4),
                  Text('${post.commentCount}', style: const TextStyle(fontSize: 12)),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  String _timeAgo(String iso) {
    try {
      final dt = DateTime.parse(iso);
      final diff = DateTime.now().difference(dt);
      if (diff.inMinutes < 1) return '刚刚';
      if (diff.inMinutes < 60) return '${diff.inMinutes}分钟前';
      if (diff.inHours < 24) return '${diff.inHours}小时前';
      if (diff.inDays < 7) return '${diff.inDays}天前';
      return '${dt.month}/${dt.day}';
    } catch (_) {
      return '';
    }
  }
}