import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// 法律文档展示页面
///
/// 从 assets/legal/ 读取文本文件并展示。
class LegalPage extends StatefulWidget {
  final String title;
  final String assetPath;

  const LegalPage({
    super.key,
    required this.title,
    required this.assetPath,
  });

  @override
  State<LegalPage> createState() => _LegalPageState();
}

class _LegalPageState extends State<LegalPage> {
  String _content = '';
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _loadContent();
  }

  Future<void> _loadContent() async {
    try {
      final content = await rootBundle.loadString(widget.assetPath);
      if (mounted) {
        setState(() {
          _content = content;
          _loading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _content = '文档加载失败';
          _loading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: Text(
                _content,
                style: const TextStyle(fontSize: 14, height: 1.8),
              ),
            ),
    );
  }
}
