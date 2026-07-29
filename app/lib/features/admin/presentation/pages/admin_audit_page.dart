import 'package:flutter/material.dart';
import 'package:get_it/get_it.dart';

import '../../../../core/network/api_client.dart';
import '../../data/models/audit_log_model.dart';
import '../../data/services/admin_api_service.dart';

class AdminAuditPage extends StatefulWidget {
  const AdminAuditPage({super.key});

  @override
  State<AdminAuditPage> createState() => _AdminAuditPageState();
}

class _AdminAuditPageState extends State<AdminAuditPage> {
  final _apiService = AdminApiService(GetIt.I<ApiClient>());
  final _scrollController = ScrollController();

  List<AuditLog> _logs = [];
  int _total = 0;
  bool _isLoading = true;
  String? _error;

  // Filters
  String? _filterAction;
  String? _filterActorId;
  String? _filterTargetType;
  String? _filterTargetId;

  int _page = 1;
  static const _pageSize = 50;

  @override
  void initState() {
    super.initState();
    _loadLogs();
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  Future<void> _loadLogs() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      final result = await _apiService.queryAuditLogs(
        action: _filterAction,
        actorId: _filterActorId,
        targetType: _filterTargetType,
        targetId: _filterTargetId,
        limit: _pageSize,
        offset: (_page - 1) * _pageSize,
      );
      if (!mounted) return;
      setState(() {
        _logs = result.rows;
        _total = result.total;
        _isLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _isLoading = false;
      });
    }
  }

  int get _totalPages => (_total / _pageSize).ceil();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('审计日志'),
        actions: [
          IconButton(
            icon: const Icon(Icons.filter_list),
            onPressed: _showFilterDialog,
          ),
        ],
      ),
      body: _buildBody(),
    );
  }

  Widget _buildBody() {
    if (_error != null) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.error_outline, size: 64, color: Colors.red),
            const SizedBox(height: 16),
            Text('加载失败', style: Theme.of(context).textTheme.titleMedium),
            const SizedBox(height: 8),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 32),
              child: Text(_error!, textAlign: TextAlign.center, style: const TextStyle(color: Colors.grey)),
            ),
            const SizedBox(height: 16),
            ElevatedButton(onPressed: _loadLogs, child: const Text('重试')),
          ],
        ),
      );
    }

    if (_isLoading) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_logs.isEmpty) {
      return const Center(child: Text('暂无审计日志'));
    }

    return Column(
      children: [
        // Summary bar
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          child: Row(
            children: [
              Text('共 $_total 条记录', style: const TextStyle(fontWeight: FontWeight.w500)),
              if (_filterAction != null || _filterActorId != null ||
                  _filterTargetType != null || _filterTargetId != null)
                TextButton(
                  onPressed: () {
                    setState(() {
                      _filterAction = null;
                      _filterActorId = null;
                      _filterTargetType = null;
                      _filterTargetId = null;
                      _page = 1;
                    });
                    _loadLogs();
                  },
                  child: const Text('清除筛选'),
                ),
            ],
          ),
        ),
        // Log table
        Expanded(
          child: ListView.builder(
            controller: _scrollController,
            // ignore: deprecated_member_use
            cacheExtent: 200,
            itemCount: _logs.length,
            itemBuilder: (context, index) => _buildLogTile(_logs[index]),
          ),
        ),
        // Pagination
        if (_totalPages > 1)
          Padding(
            padding: const EdgeInsets.all(8),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                IconButton(
                  icon: const Icon(Icons.chevron_left),
                  onPressed: _page > 1
                      ? () {
                          setState(() => _page--);
                          _loadLogs();
                        }
                      : null,
                ),
                Text('第 $_page / $_totalPages 页'),
                IconButton(
                  icon: const Icon(Icons.chevron_right),
                  onPressed: _page < _totalPages
                      ? () {
                          setState(() => _page++);
                          _loadLogs();
                        }
                      : null,
                ),
              ],
            ),
          ),
      ],
    );
  }

  Widget _buildLogTile(AuditLog log) {
    return Card(
      margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                  decoration: BoxDecoration(
                    color: _actionColor(log.action).withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(4),
                  ),
                  child: Text(
                    log.actionLabel,
                    style: TextStyle(
                      color: _actionColor(log.action),
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                const Spacer(),
                Text(
                  _formatTime(log.createdAt),
                  style: const TextStyle(color: Colors.grey, fontSize: 12),
                ),
              ],
            ),
            const SizedBox(height: 8),
            _infoRow('操作者', log.actorId),
            _infoRow('对象类型', log.targetType),
            _infoRow('对象ID', log.targetId),
            if (log.metadata != null && log.metadata!.isNotEmpty)
              _infoRow('详情', log.metadata!.toString()),
          ],
        ),
      ),
    );
  }

  Widget _infoRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 1),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 60,
            child: Text(label, style: const TextStyle(color: Colors.grey, fontSize: 13)),
          ),
          Expanded(
            child: Text(value, style: const TextStyle(fontSize: 13)),
          ),
        ],
      ),
    );
  }

  String _formatTime(DateTime dt) {
    return '${dt.year}-${_pad(dt.month)}-${_pad(dt.day)} ${_pad(dt.hour)}:${_pad(dt.minute)}';
  }

  String _pad(int n) => n.toString().padLeft(2, '0');

  Color _actionColor(String action) {
    if (action.contains('block') || action.contains('kick') || action.contains('delete')) return Colors.red;
    if (action.contains('recall') || action.contains('reject')) return Colors.orange;
    if (action.contains('add') || action.contains('join') || action.contains('bind') || action.contains('purchase')) return Colors.green;
    if (action.contains('unblock') || action.contains('leave') || action.contains('cancel') || action.contains('unbind')) return Colors.blue;
    return Colors.grey;
  }

  void _showFilterDialog() {
    final actionCtrl = TextEditingController(text: _filterAction ?? '');
    final actorCtrl = TextEditingController(text: _filterActorId ?? '');
    final targetTypeCtrl = TextEditingController(text: _filterTargetType ?? '');
    final targetIdCtrl = TextEditingController(text: _filterTargetId ?? '');

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('筛选条件'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: actionCtrl,
                decoration: const InputDecoration(labelText: '操作类型', hintText: '如: block_user, add_friend'),
              ),
              TextField(
                controller: actorCtrl,
                decoration: const InputDecoration(labelText: '操作者ID'),
              ),
              TextField(
                controller: targetTypeCtrl,
                decoration: const InputDecoration(labelText: '对象类型', hintText: 'user / sect / message'),
              ),
              TextField(
                controller: targetIdCtrl,
                decoration: const InputDecoration(labelText: '对象ID'),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('取消')),
          ElevatedButton(
            onPressed: () {
              setState(() {
                _filterAction = actionCtrl.text.isNotEmpty ? actionCtrl.text : null;
                _filterActorId = actorCtrl.text.isNotEmpty ? actorCtrl.text : null;
                _filterTargetType = targetTypeCtrl.text.isNotEmpty ? targetTypeCtrl.text : null;
                _filterTargetId = targetIdCtrl.text.isNotEmpty ? targetIdCtrl.text : null;
                _page = 1;
              });
              Navigator.pop(ctx);
              _loadLogs();
            },
            child: const Text('应用'),
          ),
        ],
      ),
    );
  }
}