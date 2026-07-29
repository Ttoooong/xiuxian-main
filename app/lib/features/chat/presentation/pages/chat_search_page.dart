import 'dart:async';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../data/services/chat_api_service.dart';
import '../../../../core/di/injection.dart';

class ChatSearchPage extends StatefulWidget {
  const ChatSearchPage({super.key});

  @override
  State<ChatSearchPage> createState() => _ChatSearchPageState();
}

class _ChatSearchPageState extends State<ChatSearchPage> {
  final ChatApiService _apiService = getIt<ChatApiService>();
  final TextEditingController _controller = TextEditingController();
  String _keyword = '';
  List<ChatMessage> _results = [];
  bool _loading = false;
  String? _error;

  Timer? _debounce;

  @override
  void dispose() {
    _debounce?.cancel();
    _controller.dispose();
    super.dispose();
  }

  void _onChanged(String value) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 400), () {
      _search(value);
    });
  }

  Future<void> _search(String keyword) async {
    final kw = keyword.trim();
    if (kw.isEmpty) {
      setState(() {
        _results = [];
        _keyword = '';
      });
      return;
    }
    setState(() {
      _loading = true;
      _keyword = kw;
      _error = null;
    });
    try {
      final results = await _apiService.searchMessages(kw, limit: 100);
      if (mounted) {
        setState(() {
          _results = results;
          _loading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = e.toString();
          _loading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: TextField(
          controller: _controller,
          autofocus: true,
          decoration: const InputDecoration(
            hintText: '搜索聊天记录',
            border: InputBorder.none,
          ),
          onChanged: _onChanged,
          onSubmitted: _search,
        ),
        actions: [
          if (_controller.text.isNotEmpty)
            IconButton(
              icon: const Icon(Icons.clear),
              onPressed: () {
                _controller.clear();
                setState(() {
                  _results = [];
                  _keyword = '';
                });
              },
            ),
        ],
      ),
      body: _keyword.isEmpty
          ? const Center(child: Text('输入关键词搜索聊天记录'))
          : _loading
              ? const Center(child: CircularProgressIndicator())
              : _error != null
                  ? Center(child: Text('搜索失败: $_error'))
                  : _results.isEmpty
                      ? const Center(child: Text('未找到匹配的消息'))
                      : ListView.separated(
                          itemCount: _results.length,
                          separatorBuilder: (_, __) => const Divider(height: 1),
                          itemBuilder: (context, idx) {
                            final m = _results[idx];
                            return ListTile(
                              leading: CircleAvatar(
                                child: Text((m.senderName ?? m.senderId).substring(0, 1)),
                              ),
                              title: _highlight(m.content, _keyword),
                              subtitle: Text(
                                '${m.senderName ?? '未知'} · ${_formatTime(m.createdAt)}',
                                style: const TextStyle(fontSize: 12),
                              ),
                              onTap: () {
                                context.push('/chat/${m.roomId}', extra: m.roomId);
                              },
                            );
                          },
                        ),
    );
  }

  Widget _highlight(String content, String keyword) {
    if (keyword.isEmpty) return Text(content);
    final lower = content.toLowerCase();
    final kwLower = keyword.toLowerCase();
    final spans = <TextSpan>[];
    int start = 0;
    int idx = lower.indexOf(kwLower);
    while (idx >= 0) {
      if (idx > start) {
        spans.add(TextSpan(text: content.substring(start, idx)));
      }
      spans.add(TextSpan(
        text: content.substring(idx, idx + keyword.length),
        style: const TextStyle(
          color: Colors.orange,
          fontWeight: FontWeight.bold,
        ),
      ));
      start = idx + keyword.length;
      idx = lower.indexOf(kwLower, start);
    }
    if (start < content.length) {
      spans.add(TextSpan(text: content.substring(start)));
    }
    return RichText(
      text: TextSpan(
        style: DefaultTextStyle.of(context).style,
        children: spans,
      ),
      maxLines: 2,
      overflow: TextOverflow.ellipsis,
    );
  }

  String _formatTime(String iso) {
    try {
      final dt = DateTime.parse(iso).toLocal();
      final now = DateTime.now();
      if (dt.year == now.year && dt.month == now.month && dt.day == now.day) {
        return '${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}';
      }
      return '${dt.month}/${dt.day}';
    } catch (_) {
      return iso;
    }
  }
}