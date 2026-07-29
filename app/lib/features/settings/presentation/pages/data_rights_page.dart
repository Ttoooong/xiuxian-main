import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:get_it/get_it.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/widgets/app_snackbar.dart';
import '../../../../core/widgets/loading_view.dart';
import '../../../../l10n/translations.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../auth/presentation/bloc/auth_event.dart';
import '../../data/services/gdpr_service.dart';

/// Page exposing GDPR / 个保法 data-subject rights: export and deletion.
class DataRightsPage extends StatefulWidget {
  const DataRightsPage({super.key});

  @override
  State<DataRightsPage> createState() => _DataRightsPageState();
}

class _DataRightsPageState extends State<DataRightsPage> {
  final _gdpr = GetIt.I<GdprService>();
  String? _exportedJson;
  bool _isExporting = false;
  bool _isDeleting = false;

  Future<void> _export() async {
    setState(() => _isExporting = true);
    try {
      final json = await _gdpr.fetchExportJson();
      if (!mounted) return;
      setState(() => _exportedJson = json);
      AppSnackbar.success(context, t('gdpr.export_success'));
    } catch (e) {
      if (mounted) AppSnackbar.error(context, '${t('gdpr.export_failed')}: $e');
    } finally {
      if (mounted) setState(() => _isExporting = false);
    }
  }

  Future<void> _deleteAccount() async {
    final controller = TextEditingController();
    final requiredPhrase = t('gdpr.confirm_phrase');
    final isConfirmed = ValueNotifier<bool>(false);

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(t('gdpr.delete_title')),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(t('gdpr.delete_warning')),
              const SizedBox(height: 16),
              Text(t('gdpr.type_to_confirm')),
              const SizedBox(height: 8),
              StatefulBuilder(
                builder: (ctx, setLocal) => TextField(
                  controller: controller,
                  decoration: InputDecoration(
                    hintText: requiredPhrase,
                    border: const OutlineInputBorder(),
                  ),
                  onChanged: (v) {
                    final ok = v == requiredPhrase;
                    if (isConfirmed.value != ok) {
                      isConfirmed.value = ok;
                      setLocal(() {});
                    }
                  },
                ),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: Text(t('common.cancel')),
          ),
          ValueListenableBuilder<bool>(
            valueListenable: isConfirmed,
            builder: (_, ok, __) => ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: ok ? Colors.red : Colors.grey,
              ),
              onPressed: ok ? () => Navigator.pop(ctx, true) : null,
              child: Text(t('gdpr.delete_button'),
                  style: const TextStyle(color: Colors.white)),
            ),
          ),
        ],
      ),
    );

    if (confirmed != true) return;
    if (!mounted) return;

    final authBloc = context.read<AuthBloc>();
    setState(() => _isDeleting = true);
    try {
      await _gdpr.gdprDelete();
      if (!mounted) return;
      AppSnackbar.success(context, t('auth.account_deleted'));
      authBloc.add(const Logout());
      context.go('/');
    } catch (e) {
      if (!mounted) return;
      AppSnackbar.error(context, '${t('gdpr.delete_failed')}: $e');
    } finally {
      if (mounted) setState(() => _isDeleting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(t('gdpr.title'))),
      body: _isDeleting
          ? const LoadingView.spinner(message: '正在永久删除…')
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                _buildInfoCard(),
                const SizedBox(height: 16),
                _buildExportCard(),
                if (_exportedJson != null) ...[
                  const SizedBox(height: 16),
                  _buildExportPreview(),
                ],
                const SizedBox(height: 16),
                _buildDeleteCard(),
              ],
            ),
    );
  }

  Widget _buildInfoCard() {
    return Card(
      color: Colors.blue.shade50,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          children: [
            Icon(Icons.shield_outlined, color: Colors.blue.shade700),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                t('gdpr.info_text'),
                style: TextStyle(color: Colors.blue.shade900, fontSize: 13, height: 1.5),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildExportCard() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(t('gdpr.export_title'),
                style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 16)),
            const SizedBox(height: 8),
            Text(t('gdpr.export_description'),
                style: TextStyle(color: Colors.grey.shade600, fontSize: 13)),
            const SizedBox(height: 12),
            ElevatedButton.icon(
              onPressed: _isExporting ? null : _export,
              icon: const Icon(Icons.download, size: 18),
              label: Text(_isExporting ? t('common.loading') : t('gdpr.export_button')),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildExportPreview() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.data_object, size: 18),
                const SizedBox(width: 8),
                Text(t('gdpr.preview_title'),
                    style: const TextStyle(fontWeight: FontWeight.w600)),
              ],
            ),
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.grey.shade100,
                borderRadius: BorderRadius.circular(8),
              ),
              child: Text(
                _exportedJson!.length > 1000
                    ? '${_exportedJson!.substring(0, 1000)}...'
                    : _exportedJson!,
                style: const TextStyle(fontFamily: 'monospace', fontSize: 11),
              ),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                TextButton.icon(
                  onPressed: () {
                    Clipboard.setData(ClipboardData(text: _exportedJson!));
                    AppSnackbar.success(context, t('common.copy_success'));
                  },
                  icon: const Icon(Icons.copy, size: 16),
                  label: Text(t('common.copy')),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildDeleteCard() {
    return Card(
      color: Colors.red.shade50,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(Icons.warning_amber_rounded, color: Colors.red.shade700),
                const SizedBox(width: 8),
                Text(t('gdpr.delete_title'),
                    style: TextStyle(
                        color: Colors.red.shade700,
                        fontWeight: FontWeight.w600,
                        fontSize: 16)),
              ],
            ),
            const SizedBox(height: 8),
            Text(t('gdpr.delete_description'),
                style: TextStyle(color: Colors.red.shade900, fontSize: 13, height: 1.5)),
            const SizedBox(height: 12),
            ElevatedButton.icon(
              onPressed: _deleteAccount,
              style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
              icon: const Icon(Icons.delete_forever, size: 18, color: Colors.white),
              label: Text(t('gdpr.delete_button'),
                  style: const TextStyle(color: Colors.white)),
            ),
          ],
        ),
      ),
    );
  }
}