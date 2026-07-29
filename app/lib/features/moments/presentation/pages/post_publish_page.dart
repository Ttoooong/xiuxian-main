import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../data/services/moments_api_service.dart';

class PostPublishPage extends StatefulWidget {
  const PostPublishPage({super.key});

  @override
  State<PostPublishPage> createState() => _PostPublishPageState();
}

class _PostPublishPageState extends State<PostPublishPage> {
  final _controller = TextEditingController();
  bool _publishing = false;
  String _visibility = 'public';

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('发布动态'),
        actions: [
          TextButton(
            onPressed: _publishing ? null : _publish,
            child: const Text('发布', style: TextStyle(fontSize: 16)),
          ),
        ],
      ),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            TextField(
              controller: _controller,
              maxLines: 8,
              maxLength: 2000,
              decoration: const InputDecoration(
                hintText: '分享你的修仙心得...',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                const Text('可见性: '),
                DropdownButton<String>(
                  value: _visibility,
                  items: const [
                    DropdownMenuItem(value: 'public', child: Text('公开')),
                    DropdownMenuItem(value: 'friends', child: Text('仅好友')),
                    DropdownMenuItem(value: 'private', child: Text('仅自己')),
                  ],
                  onChanged: (v) => setState(() => _visibility = v ?? 'public'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _publish() async {
    final content = _controller.text.trim();
    if (content.isEmpty) return;

    setState(() => _publishing = true);
    try {
      final apiService = context.read<MomentsApiService>();
      await apiService.createPost(content: content, visibility: _visibility);
      if (mounted) {
        Navigator.pop(context, true);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('发布失败: $e')));
      }
    } finally {
      if (mounted) setState(() => _publishing = false);
    }
  }
}