import 'dart:async';
import 'package:flutter/material.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:get_it/get_it.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../core/storage/secure_storage.dart';
import '../../../../core/widgets/loading_view.dart';
import '../../../../core/widgets/empty_view.dart';
import '../../../../core/widgets/app_snackbar.dart';
import '../../../../core/widgets/online_avatar.dart';
import '../../../../core/network/ws_client.dart';
import '../../data/services/chat_api_service.dart';
import '../../../../l10n/translations.dart';


class ChatListPage extends StatefulWidget {
  const ChatListPage({super.key});

  @override
  State<ChatListPage> createState() => _ChatListPageState();
}

class _ChatListPageState extends State<ChatListPage> {
  final _chatService = GetIt.I<ChatApiService>();
  List<ChatRoom> _rooms = [];
  bool _isLoading = true;
  StreamSubscription<WsEvent>? _wsSub;
  final Map<String, bool> _peerOnline = <String, bool>{};

  @override
  void initState() {
    super.initState();
    _loadRooms();
    _subscribePresence();
  }

  void _subscribePresence() {
    _wsSub = GetIt.I<WsClient>().events.listen((event) {
      if (event is PresenceChanged) {
        if (!mounted) return;
        setState(() {
          _peerOnline[event.userId] = event.online;
        });
      }
    });
  }

  @override
  void dispose() {
    _wsSub?.cancel();
    super.dispose();
  }

  Future<void> _loadRooms() async {
    setState(() => _isLoading = true);
    try {
      final rooms = await _chatService.getRooms();
      if (!mounted) return;
      setState(() {
        _rooms = rooms;
        _isLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _isLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text('消息')),
      body: _isLoading
          ? const LoadingView.spinner()
          : _rooms.isEmpty
              ? EmptyView(
                  icon: Icons.chat_bubble_outline,
                  title: '暂无消息',
                  subtitle: t('friend_chat_empty_hint'),
                  actionLabel: t('common.refresh'),
                  onAction: _loadRooms,
                )
              : RefreshIndicator(
                  onRefresh: _loadRooms,
                  child: ListView.builder(
                    // ignore: deprecated_member_use
                    cacheExtent: 200,
                    itemCount: _rooms.length,
                    itemBuilder: (context, index) => _buildRoomItem(_rooms[index]),
                  ),
                ),
    );
  }

  Widget _buildRoomItem(ChatRoom room) {
    final isPrivate = room.type == 'private';
    final isPeerOnline = isPrivate && room.peerId != null
        ? (_peerOnline[room.peerId!] ?? false)
        : false;
    final displayName = room.type == 'sect'
        ? (room.name ?? '宗门频道')
        : (room.peerName ?? t('common.unknown'));
    final preview = room.lastMessage ?? '暂无消息';
    final unreadLabel = room.unreadCount > 0
        ? ', ${room.unreadCount > 99 ? '99+' : room.unreadCount} unread'
        : '';
    return Semantics(
      button: true,
      label: '$displayName: $preview$unreadLabel',
      child: ListTile(
        leading: OnlineAvatar(
          online: isPeerOnline,
          child: CircleAvatar(
            backgroundColor: (room.type == 'sect' ? AppTheme.sectColor : AppTheme.realmColor).withValues(alpha:0.1),
            child: Icon(
              room.type == 'sect' ? Icons.groups : Icons.person,
              color: room.type == 'sect' ? AppTheme.sectColor : AppTheme.realmColor,
            ),
          ),
        ),
        title: Text(
          displayName,
          style: const TextStyle(fontWeight: FontWeight.w600),
        ),
        subtitle: room.lastMessage != null
            ? Text(room.lastMessage!, style: TextStyle(color: Colors.grey.shade600, fontSize: 13), maxLines: 1, overflow: TextOverflow.ellipsis)
            : Text('暂无消息', style: TextStyle(color: Colors.grey.shade400, fontSize: 13)),
        trailing: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            if (room.lastMessageAt != null)
              Text(_formatTime(room.lastMessageAt!), style: TextStyle(fontSize: 11, color: Colors.grey.shade500)),
            if (room.unreadCount > 0)
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                decoration: const BoxDecoration(color: Colors.red, shape: BoxShape.circle),
                constraints: const BoxConstraints(minWidth: 18, minHeight: 18),
                child: Text(
                  '${room.unreadCount > 99 ? '99+' : room.unreadCount}',
                  style: const TextStyle(color: Colors.white, fontSize: 10),
                  textAlign: TextAlign.center,
                ),
              ),
          ],
        ),
        onTap: () => _openChat(room),
      ),
    );
  }

  void _openChat(ChatRoom room) {
    final roomName = room.type == 'sect'
        ? (room.name ?? '宗门频道')
        : (room.peerName ?? t('chat.title'));
    context.push(
      '/chat/${room.id}',
      extra: <String, String>{'roomName': roomName, 'peerId': room.peerId ?? ''},
    ).then((_) => _loadRooms());
  }

  String _formatTime(String dateStr) {
    final date = DateTime.tryParse(dateStr)?.toLocal();
    if (date == null) return '';
    final now = DateTime.now();
    final diff = now.difference(date);
    if (diff.inMinutes < 1) return '刚刚';
    if (diff.inHours < 24) return '${date.hour}:${date.minute.toString().padLeft(2, '0')}';
    return '${date.month}/${date.day}';
  }
}

class ChatDetailPage extends StatefulWidget {
  final String roomId;
  final String roomName;
  final String peerId;

  const ChatDetailPage({
    super.key,
    required this.roomId,
    required this.roomName,
    this.peerId = '',
  });

  @override
  State<ChatDetailPage> createState() => _ChatDetailPageState();
}

class _ChatDetailPageState extends State<ChatDetailPage> {
  final _chatService = GetIt.I<ChatApiService>();
  final _messageController = TextEditingController();
  final _scrollController = ScrollController();
  List<ChatMessage> _messages = [];
  bool _isLoading = true;
  bool _isSending = false;
  String? _currentUserId;
  bool _peerOnline = false;
  bool _greetingAdded = false;
  StreamSubscription<WsEvent>? _wsSub;

  // 跟踪发送失败的消息 ID
  final Set<String> _failedMessageIds = {};

  // 临时本地消息（发送成功后被服务端返回消息替换）
  final Map<String, ChatMessage> _pendingMessages = {};

  @override
  void initState() {
    super.initState();
    _initChat();
    if (widget.peerId.isNotEmpty) {
      _wsSub = GetIt.I<WsClient>().events.listen((event) {
        if (event is PresenceChanged && event.userId == widget.peerId) {
          if (!mounted) return;
          setState(() => _peerOnline = event.online);
        }
      });
    }
  }

  Future<void> _initChat() async {
    final userId = await SecureStorage.instance.getUserId();
    _currentUserId = userId?.toString();
    _loadMessages();
  }

  @override
  void dispose() {
    _wsSub?.cancel();
    _messageController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  Future<void> _loadMessages() async {
    setState(() => _isLoading = true);
    try {
      final messages = await _chatService.getMessages(widget.roomId);
      if (!mounted) return;
      setState(() {
        _messages = messages;
        _maybeAddDailyGreeting();
        _isLoading = false;
      });
      _scrollToBottom();
    } catch (e) {
      if (!mounted) return;
      setState(() => _isLoading = false);
    }
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOut,
        );
      }
    });
  }

  Future<void> _sendMessage() async {
    final content = _messageController.text.trim();
    if (content.isEmpty || _isSending) return;

    setState(() => _isSending = true);

    final clientMsgId = DateTime.now().microsecondsSinceEpoch.toString();
    // 添加一个临时消息到列表，让用户立即看到发送中的消息
    final tempMsg = ChatMessage(
      id: clientMsgId,
      roomId: widget.roomId,
      senderId: _currentUserId ?? '',
      content: content,
      type: 'text',
      senderName: '我',
      createdAt: DateTime.now().toIso8601String(),
    );
    setState(() {
      _pendingMessages[clientMsgId] = tempMsg;
      _messages.add(tempMsg);
    });

    try {
      final message = await _chatService.sendMessage(widget.roomId, content);
      if (!mounted) return;
      setState(() {
        _messageController.clear();
        // 替换临时消息为服务端返回的消息
        final idx = _messages.indexWhere((m) => m.id == clientMsgId);
        if (idx >= 0) {
          _messages[idx] = message;
        } else {
          _messages.add(message);
        }
        _pendingMessages.remove(clientMsgId);
        _failedMessageIds.remove(clientMsgId);
        _isSending = false;
      });
      _scrollToBottom();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _failedMessageIds.add(clientMsgId);
        _isSending = false;
      });
    }
  }

  Future<void> _retryMessage(ChatMessage msg) async {
    if (_isSending) return;
    final clientMsgId = msg.id;
    setState(() {
      _isSending = true;
    });

    try {
      final message = await _chatService.sendMessage(widget.roomId, msg.content);
      if (!mounted) return;
      setState(() {
        final idx = _messages.indexWhere((m) => m.id == clientMsgId);
        if (idx >= 0) {
          _messages[idx] = message;
        }
        _failedMessageIds.remove(clientMsgId);
        _isSending = false;
      });
      _scrollToBottom();
    } catch (e) {
      if (!mounted) return;
      setState(() => _isSending = false);
      AppSnackbar.error(context, t('chat.send_failed'));
    }
  }

  @override
  Widget build(BuildContext context) {
    final hasPeer = widget.peerId.isNotEmpty;
    return Scaffold(
      appBar: AppBar(
        title: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Flexible(child: Text(widget.roomName, overflow: TextOverflow.ellipsis)),
            if (hasPeer) ...[
              const SizedBox(width: 8),
              Tooltip(
                message: _peerOnline ? t('presence.online') : t('presence.offline'),
                child: Container(
                  width: 8,
                  height: 8,
                  decoration: BoxDecoration(
                    color: _peerOnline ? const Color(0xFF4CAF50) : Colors.grey,
                    shape: BoxShape.circle,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
      body: Column(
        children: [
          Expanded(
            child: _isLoading
                ? const LoadingView.spinner()
                : _messages.isEmpty
                    ? EmptyView(
                        icon: Icons.chat_outlined,
                        title: t('chat.empty_chat_send_first'),
                      )
                    : ListView.builder(
                        controller: _scrollController,
                        padding: const EdgeInsets.all(12),
                        // ignore: deprecated_member_use
                        cacheExtent: 200,
                        itemCount: _messages.length,
                        itemBuilder: (context, index) => _buildMessageBubble(_messages[index]),
                      ),
          ),
          _buildInputBar(),
        ],
      ),
    );
  }

  Widget _buildMessageBubble(ChatMessage msg) {
    // Determine if it's from current user - we'll treat system messages differently
    if (msg.isSystem) {
      return Center(
        child: Container(
          margin: const EdgeInsets.symmetric(vertical: 8),
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
          decoration: BoxDecoration(color: Colors.grey.shade200, borderRadius: BorderRadius.circular(12)),
          child: Text(msg.content, style: TextStyle(fontSize: 12, color: Colors.grey.shade600)),
        ),
      );
    }

    // Use senderId to check if it's "me"
    final isMe = _currentUserId != null && msg.senderId == _currentUserId;

    // 富媒体消息：名片 / 位置
    if (!msg.isRecalled) {
      if (msg.type == 'card') return _buildCardBubble(msg, isMe);
      if (msg.type == 'location') return _buildLocationBubble(msg, isMe);
    }

    final isFailed = _failedMessageIds.contains(msg.id);
    final isPending = _pendingMessages.containsKey(msg.id);

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: isMe ? MainAxisAlignment.end : MainAxisAlignment.start,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (!isMe) ...[
            CircleAvatar(
              radius: 16,
              backgroundColor: AppTheme.realmColor.withValues(alpha:0.1),
              child: const Icon(Icons.person, size: 16, color: AppTheme.realmColor),
            ),
            const SizedBox(width: 8),
          ],
          // 失败消息：左侧显示重发按钮
          if (isMe && isFailed) ...[
            GestureDetector(
              onTap: () => _retryMessage(msg),
              child: Container(
                padding: const EdgeInsets.all(6),
                decoration: BoxDecoration(
                  color: Colors.red.shade50,
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Icon(Icons.refresh, size: 18, color: Colors.red.shade400),
              ),
            ),
            const SizedBox(width: 6),
          ],
          Flexible(
            child: GestureDetector(
              onLongPress: isFailed ? () => _retryMessage(msg) : null,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                decoration: BoxDecoration(
                  color: isFailed ? Colors.red.shade50 : (isMe ? AppTheme.realmColor : Colors.grey.shade100),
                  border: isFailed ? Border.all(color: Colors.red.shade300) : null,
                  borderRadius: BorderRadius.only(
                    topLeft: const Radius.circular(16),
                    topRight: const Radius.circular(16),
                    bottomLeft: Radius.circular(isMe ? 16 : 4),
                    bottomRight: Radius.circular(isMe ? 4 : 16),
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (!isMe && msg.senderName != null)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 4),
                        child: Text(msg.senderName!, style: TextStyle(fontSize: 11, color: Colors.grey.shade600, fontWeight: FontWeight.w500)),
                      ),
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Flexible(
                          child: Text(
                            msg.content,
                            style: TextStyle(
                              color: isFailed ? Colors.red.shade800 : (isMe ? Colors.white : Colors.black87),
                              fontSize: 15,
                            ),
                          ),
                        ),
                        if (isFailed) ...[
                          const SizedBox(width: 6),
                          Icon(Icons.error_outline, size: 14, color: Colors.red.shade400),
                        ],
                        if (isPending && !isFailed) ...[
                          const SizedBox(width: 6),
                          SizedBox(
                            width: 12, height: 12,
                            child: CircularProgressIndicator(strokeWidth: 1.5, color: isMe ? Colors.white70 : Colors.grey),
                          ),
                        ],
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
          if (isMe) const SizedBox(width: 8),
        ],
      ),
    );
  }

  /// 进入私聊时，若今日尚无任何消息往来，自动插入一条本地问候系统消息（不落库、不发送）
  void _maybeAddDailyGreeting() {
    if (widget.peerId.isEmpty || _greetingAdded) return;
    final now = DateTime.now();
    final hasToday = _messages.any((m) {
      final d = DateTime.tryParse(m.createdAt)?.toLocal();
      return d != null && d.year == now.year && d.month == now.month && d.day == now.day;
    });
    if (hasToday) return;
    _greetingAdded = true;
    _messages.add(ChatMessage(
      id: 'auto-greeting-${now.millisecondsSinceEpoch}',
      roomId: widget.roomId,
      senderId: '',
      content: '道友安好，今日又见 🌤',
      type: 'text',
      isSystem: true,
      createdAt: now.toIso8601String(),
    ));
  }

  /// 对齐 + 头像 + 昵称的气泡外壳，供富媒体气泡复用
  Widget _alignedBubble({
    required bool isMe,
    required String? senderName,
    required Widget child,
  }) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: isMe ? MainAxisAlignment.end : MainAxisAlignment.start,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (!isMe) ...[
            CircleAvatar(
              radius: 16,
              backgroundColor: AppTheme.realmColor.withValues(alpha: 0.1),
              child: const Icon(Icons.person, size: 16, color: AppTheme.realmColor),
            ),
            const SizedBox(width: 8),
          ],
          Flexible(
            child: Column(
              crossAxisAlignment: isMe ? CrossAxisAlignment.end : CrossAxisAlignment.start,
              children: [
                if (!isMe && senderName != null && senderName.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 4, left: 4),
                    child: Text(senderName, style: TextStyle(fontSize: 11, color: Colors.grey.shade600, fontWeight: FontWeight.w500)),
                  ),
                child,
              ],
            ),
          ),
          if (isMe) const SizedBox(width: 8),
        ],
      ),
    );
  }

  Widget _avatar(String url, {required IconData fallbackIcon, double radius = 22}) {
    if (url.isNotEmpty) {
      return CircleAvatar(radius: radius, backgroundImage: CachedNetworkImageProvider(url));
    }
    return CircleAvatar(
      radius: radius,
      backgroundColor: AppTheme.realmColor.withValues(alpha: 0.1),
      child: Icon(fallbackIcon, color: AppTheme.realmColor),
    );
  }

  /// 名片消息气泡：头像 + 昵称 + 点击查看资料
  Widget _buildCardBubble(ChatMessage msg, bool isMe) {
    final meta = msg.mediaMeta ?? const <String, dynamic>{};
    final cardUserId = (meta['user_id'] ?? meta['userId'] ?? '').toString();
    final cardName = (meta['nickname'] ?? meta['name'] ?? msg.content).toString();
    final cardAvatar = (meta['avatar'] ?? '').toString();
    final cardSubtitle = (meta['realm'] ?? meta['title'] ?? meta['subtitle'] ?? '').toString();
    return _alignedBubble(
      isMe: isMe,
      senderName: msg.senderName,
      child: GestureDetector(
        onTap: cardUserId.isEmpty ? null : () => context.push('/friend/profile/$cardUserId'),
        child: Container(
          constraints: const BoxConstraints(maxWidth: 240),
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: Colors.grey.shade200),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                children: [
                  _avatar(cardAvatar, fallbackIcon: Icons.person),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(cardName.isEmpty ? '道友' : cardName, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15), maxLines: 1, overflow: TextOverflow.ellipsis),
                        if (cardSubtitle.isNotEmpty)
                          Text(cardSubtitle, style: TextStyle(fontSize: 12, color: Colors.grey.shade500), maxLines: 1, overflow: TextOverflow.ellipsis),
                      ],
                    ),
                  ),
                ],
              ),
              const Divider(height: 16),
              Row(
                children: [
                  const Icon(Icons.contact_page_outlined, size: 14, color: Colors.grey),
                  const SizedBox(width: 4),
                  Text('个人名片', style: TextStyle(fontSize: 11, color: Colors.grey.shade400)),
                  const Spacer(),
                  const Text('查看资料 ›', style: TextStyle(fontSize: 12, color: AppTheme.realmColor)),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  /// 位置消息气泡：静态地图缩略图 + 名称 + 点击查看详情
  Widget _buildLocationBubble(ChatMessage msg, bool isMe) {
    final meta = msg.mediaMeta ?? const <String, dynamic>{};
    final name = (meta['name'] ?? meta['title'] ?? msg.content).toString();
    final address = (meta['address'] ?? '').toString();
    final thumb = msg.mediaUrl ?? '';
    return _alignedBubble(
      isMe: isMe,
      senderName: msg.senderName,
      child: GestureDetector(
        onTap: () => _showLocationDetail(name, address, meta),
        child: Container(
          constraints: const BoxConstraints(maxWidth: 240),
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: Colors.grey.shade200),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              _locationThumb(thumb),
              Padding(
                padding: const EdgeInsets.all(10),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Row(
                      children: [
                        const Icon(Icons.place, size: 14, color: AppTheme.realmColor),
                        const SizedBox(width: 4),
                        Flexible(child: Text(name.isEmpty ? '位置' : name, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14), maxLines: 1, overflow: TextOverflow.ellipsis)),
                      ],
                    ),
                    if (address.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(address, style: TextStyle(fontSize: 12, color: Colors.grey.shade500), maxLines: 2, overflow: TextOverflow.ellipsis),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _locationThumb(String url) {
    if (url.isNotEmpty) {
      return CachedNetworkImage(
        imageUrl: url,
        width: 240,
        height: 120,
        fit: BoxFit.cover,
        placeholder: (_, __) => _mapPlaceholder(),
        errorWidget: (_, __, ___) => _mapPlaceholder(),
      );
    }
    return _mapPlaceholder();
  }

  Widget _mapPlaceholder() => Container(
        width: 240,
        height: 120,
        color: Colors.grey.shade100,
        alignment: Alignment.center,
        child: Icon(Icons.map_outlined, size: 40, color: Colors.grey.shade400),
      );

  void _showLocationDetail(String name, String address, Map<String, dynamic> meta) {
    final lat = meta['latitude'] ?? meta['lat'];
    final lng = meta['longitude'] ?? meta['lng'];
    showModalBottomSheet(
      context: context,
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(Icons.place, color: AppTheme.realmColor),
                  const SizedBox(width: 8),
                  Expanded(child: Text(name.isEmpty ? '位置' : name, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold))),
                ],
              ),
              if (address.isNotEmpty) ...[
                const SizedBox(height: 8),
                Text(address, style: TextStyle(color: Colors.grey.shade600)),
              ],
              if (lat != null && lng != null) ...[
                const SizedBox(height: 8),
                Text('坐标：$lat, $lng', style: TextStyle(fontSize: 12, color: Colors.grey.shade400)),
              ],
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton.icon(
                  onPressed: () => Navigator.pop(ctx),
                  icon: const Icon(Icons.close),
                  label: const Text('关闭'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildInputBar() {
    return SafeArea(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(
          color: Theme.of(context).scaffoldBackgroundColor,
          border: Border(top: BorderSide(color: Colors.grey.shade200)),
        ),
        child: Row(
          children: [
            Expanded(
              child: TextField(
                controller: _messageController,
                decoration: InputDecoration(
                  hintText: '输入消息...',
                  contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(24), borderSide: BorderSide.none),
                  filled: true,
                  fillColor: Colors.grey.shade100,
                ),
                textInputAction: TextInputAction.send,
                onSubmitted: (_) => _sendMessage(),
              ),
            ),
            const SizedBox(width: 8),
            IconButton(
              onPressed: _isSending ? null : _sendMessage,
              icon: _isSending
                  ? const SizedBox(width: 24, height: 24, child: CircularProgressIndicator(strokeWidth: 2))
                  : const Icon(Icons.send, color: AppTheme.realmColor),
            ),
          ],
        ),
      ),
    );
  }
}
