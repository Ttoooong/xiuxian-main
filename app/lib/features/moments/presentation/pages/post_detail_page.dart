import 'package:flutter/material.dart';
import '../../../../core/widgets/app_image.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../data/services/moments_api_service.dart';

class PostDetailPage extends StatefulWidget {
  final String postId;
  final Post? post;
  const PostDetailPage({super.key, required this.postId, this.post});

  @override
  State<PostDetailPage> createState() => _PostDetailPageState();
}

class _PostDetailPageState extends State<PostDetailPage> {
  Post? _post;
  List<PostComment> _comments = [];
  final _commentController = TextEditingController();
  bool _loading = true;
  bool _loadingComments = true;

  @override
  void initState() {
    super.initState();
    _post = widget.post;
    _load();
  }

  Future<void> _load() async {
    final api = context.read<MomentsApiService>();
    try {
      if (_post == null) {
        final posts = await api.getUserPosts('', limit: 1);
      }
    } catch (_) {}
    try {
      _comments = await api.getComments(widget.postId);
    } catch (_) {}
    if (mounted) {
      setState(() { _loading = false; _loadingComments = false; });
    }
  }

  @override
  void dispose() {
    _commentController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (_loading && _post == null) {
      return Scaffold(appBar: AppBar(title: const Text('动态详情')), body: const Center(child: CircularProgressIndicator()));
    }

    return Scaffold(
      appBar: AppBar(title: const Text('动态详情')),
      body: _post == null ? const Center(child: Text('动态不存在')) : ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(children: [
            CircleAvatar(radius: 20,
              backgroundImage: _post!.authorAvatar != null ? NetworkImage(_post!.authorAvatar!) : null,
              child: _post!.authorAvatar == null ? const Icon(Icons.person) : null,
            ),
            const SizedBox(width: 10),
            Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(_post!.authorNickname ?? '未知', style: const TextStyle(fontWeight: FontWeight.bold)),
              if (_post!.authorRealm != null) Text(_post!.authorRealm!, style: TextStyle(color: Colors.grey[600], fontSize: 12)),
            ]),
          ]),
          const SizedBox(height: 12),
          Text(_post!.content),
          if (_post!.images.isNotEmpty) ...[
            const SizedBox(height: 12),
            SizedBox(
              height: 200,
              child: PageView.builder(
                itemCount: _post!.images.length,
                itemBuilder: (_, i) => Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  child: AppImage(
                    url: _post!.images[i],
                    width: 600,
                    height: 200,
                    fit: BoxFit.contain,
                    borderRadius: 8,
                    semanticLabel: tf('moments.detail_image_semantics', {'index': i + 1, 'total': _post!.images.length}),
                  ),
                ),
              ),
            ),
          ],
          const SizedBox(height: 12),
          Text('${_post!.likeCount} 赞 · ${_post!.commentCount} 评论', style: TextStyle(color: Colors.grey[500])),
          const Divider(),
          const Text('评论', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
          ..._comments.map((c) => Padding(
            padding: const EdgeInsets.symmetric(vertical: 6),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              CircleAvatar(radius: 14,
                backgroundImage: c.authorAvatar != null ? NetworkImage(c.authorAvatar!) : null,
                child: c.authorAvatar == null ? const Icon(Icons.person, size: 16) : null,
              ),
              const SizedBox(width: 8),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(c.authorNickname ?? '未知', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                Text(c.content, style: const TextStyle(fontSize: 14)),
              ])),
            ]),
          )),
        ],
      ),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(8),
          child: Row(children: [
            Expanded(child: TextField(
              controller: _commentController,
              decoration: const InputDecoration(hintText: '写评论...', border: OutlineInputBorder(), contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 8)),
            )),
            IconButton(icon: const Icon(Icons.send), onPressed: _sendComment),
          ]),
        ),
      ),
    );
  }

  Future<void> _sendComment() async {
    final text = _commentController.text.trim();
    if (text.isEmpty) return;
    _commentController.clear();
    try {
      final api = context.read<MomentsApiService>();
      final comment = await api.addComment(widget.postId, text);
      setState(() => _comments.add(comment));
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('评论失败: $e')));
      }
    }
  }
}