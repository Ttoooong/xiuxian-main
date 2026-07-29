import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../../core/widgets/loading_view.dart';
import '../../../../core/widgets/app_dialog.dart';
import '../../../../l10n/translations.dart';

/// Legal document viewer.
///
/// - Loads text from `assets/legal/`.
/// - Supports scroll-to-bottom acceptance (`requireAcceptance: true`).
class LegalPage extends StatefulWidget {
  final String title;
  final String assetPath;
  final bool requireAcceptance;
  final String? acceptanceKey;

  const LegalPage({
    super.key,
    required this.title,
    required this.assetPath,
    this.requireAcceptance = false,
    this.acceptanceKey,
  });

  @override
  State<LegalPage> createState() => _LegalPageState();
}

class _LegalPageState extends State<LegalPage> {
  String _content = '';
  bool _loading = true;
  bool _scrolledToEnd = false;
  late final ScrollController _scrollController;

  @override
  void initState() {
    super.initState();
    _scrollController = ScrollController()..addListener(_onScroll);
    _loadContent();
  }

  @override
  void dispose() {
    _scrollController.removeListener(_onScroll);
    _scrollController.dispose();
    super.dispose();
  }

  void _onScroll() {
    if (!widget.requireAcceptance || _scrolledToEnd) return;
    if (!_scrollController.hasClients) return;
    final maxScroll = _scrollController.position.maxScrollExtent;
    final currentScroll = _scrollController.position.pixels;
    if (maxScroll > 0 && currentScroll >= maxScroll - 32) {
      setState(() => _scrolledToEnd = true);
    }
  }

  Future<void> _loadContent() async {
    try {
      final content = await rootBundle.loadString(widget.assetPath);
      if (!mounted) return;
      setState(() {
        _content = content;
        _loading = false;
      });
      if (!widget.requireAcceptance) {
        _scrolledToEnd = true;
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _content = t('legal.load_failed');
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.title),
        actions: [
          IconButton(
            tooltip: t('common.copy'),
            icon: const Icon(Icons.copy),
            onPressed: _loading ? null : _copyAll,
          ),
        ],
      ),
      body: _loading
          ? const LoadingView.spinner()
          : Column(
              children: [
                if (_scrolledToEnd && widget.requireAcceptance)
                  Container(
                    width: double.infinity,
                    color: Colors.green.shade50,
                    padding: const EdgeInsets.all(12),
                    child: Row(
                      children: [
                        Icon(Icons.check_circle, color: Colors.green.shade700),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            t('legal.read_complete'),
                            style: TextStyle(color: Colors.green.shade900),
                          ),
                        ),
                      ],
                    ),
                  ),
                Expanded(
                  child: Scrollbar(
                    controller: _scrollController,
                    thumbVisibility: true,
                    child: SingleChildScrollView(
                      controller: _scrollController,
                      padding: const EdgeInsets.all(16),
                      child: Text(
                        _content,
                        style: const TextStyle(fontSize: 14, height: 1.8),
                      ),
                    ),
                  ),
                ),
                if (widget.requireAcceptance)
                  SafeArea(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Row(
                        children: [
                          Expanded(
                            child: OutlinedButton(
                              onPressed: () => Navigator.pop(context, false),
                              child: Text(t('common.cancel')),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: ElevatedButton(
                              onPressed: _scrolledToEnd
                                  ? () => Navigator.pop(context, true)
                                  : null,
                              child: Text(t('legal.accept')),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
    );
  }

  Future<void> _copyAll() async {
    await Clipboard.setData(ClipboardData(text: _content));
    if (!mounted) return;
    AppDialog.alert(
      context,
      title: t('common.copy_success'),
      message: t('legal.copied_to_clipboard'),
      buttonLabel: t('common.confirm'),
    );
  }
}