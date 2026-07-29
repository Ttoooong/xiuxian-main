import 'package:flutter/material.dart';

/// Generic paginated list with built-in pull-to-refresh, infinite scroll,
/// and empty/loading states.
///
/// Avoids expensive `ListView.builder` + `addAutomaticKeepAlives` by default.
class PaginatedList<T> extends StatefulWidget {
  final Future<List<T>> Function(int page) fetcher;
  final Widget Function(BuildContext context, T item, int index) itemBuilder;
  final Widget? emptyView;
  final Widget? errorView;
  final EdgeInsets padding;
  final ScrollPhysics? physics;
  final bool shrinkWrap;
  final bool pullToRefresh;
  final int pageSize;

  const PaginatedList({
    super.key,
    required this.fetcher,
    required this.itemBuilder,
    this.emptyView,
    this.errorView,
    this.padding = EdgeInsets.zero,
    this.physics,
    this.shrinkWrap = false,
    this.pullToRefresh = true,
    this.pageSize = 20,
  });

  @override
  State<PaginatedList<T>> createState() => _PaginatedListState<T>();
}

class _PaginatedListState<T> extends State<PaginatedList<T>> {
  final List<T> _items = [];
  int _page = 0;
  bool _hasMore = true;
  bool _isLoading = false;
  bool _isLoadingMore = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadFirst();
  }

  Future<void> _loadFirst() async {
    setState(() {
      _isLoading = true;
      _error = null;
      _items.clear();
      _page = 0;
      _hasMore = true;
    });
    await _loadPage(initial: true);
  }

  Future<void> _loadPage({bool initial = false}) async {
    if (_isLoading || _isLoadingMore) return;
    if (!_hasMore && !initial) return;

    if (initial) {
      setState(() => _isLoading = true);
    } else {
      setState(() => _isLoadingMore = true);
    }

    try {
      final newItems = await widget.fetcher(_page);
      if (!mounted) return;
      setState(() {
        _items.addAll(newItems);
        _page += 1;
        _hasMore = newItems.length >= widget.pageSize;
        _isLoading = false;
        _isLoadingMore = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _isLoading = false;
        _isLoadingMore = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null && _items.isEmpty) {
      return widget.errorView ?? _buildDefaultError();
    }
    if (_items.isEmpty) {
      return widget.emptyView ?? const Center(child: Text('暂无数据'));
    }

    final list = ListView.builder(
      padding: widget.padding,
      physics: widget.physics,
      shrinkWrap: widget.shrinkWrap,
      // ignore: deprecated_member_use
      cacheExtent: 200,
      itemCount: _items.length + (_hasMore ? 1 : 0),
      itemBuilder: (context, index) {
        if (index >= _items.length) {
          // Trigger next page load
          WidgetsBinding.instance.addPostFrameCallback((_) => _loadPage());
          return const Padding(
            padding: EdgeInsets.all(16),
            child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
          );
        }
        return widget.itemBuilder(context, _items[index], index);
      },
    );

    if (!widget.pullToRefresh) return list;
    return RefreshIndicator(
      onRefresh: _loadFirst,
      child: list,
    );
  }

  Widget _buildDefaultError() {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(Icons.error_outline, size: 48, color: Colors.grey),
          const SizedBox(height: 8),
          Text(_error!, style: const TextStyle(color: Colors.grey)),
          const SizedBox(height: 12),
          ElevatedButton(onPressed: _loadFirst, child: const Text('重试')),
        ],
      ),
    );
  }
}