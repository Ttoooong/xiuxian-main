import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:get_it/get_it.dart';
import 'package:package_info_plus/package_info_plus.dart';

import '../../../../core/config/game_config_service.dart';
import '../../../../core/di/injection.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/theme/theme_cubit.dart';
import '../../../../core/theme/text_scale_cubit.dart';
import '../../../../core/visual/visual.dart';
import '../../../../core/widgets/loading_view.dart';
import '../../../../core/widgets/app_snackbar.dart';
import '../../../../core/widgets/app_dialog.dart';
import '../../../../l10n/translations.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../auth/presentation/bloc/auth_event.dart';
import '../../data/models/settings_model.dart';
import '../../data/services/settings_api_service.dart';
import '../../../help/presentation/help_page.dart';
import 'data_rights_page.dart';
import 'legal_page.dart';

/// 设置页面
class SettingsPage extends StatefulWidget {
  const SettingsPage({super.key});

  @override
  State<SettingsPage> createState() => _SettingsPageState();
}

class _SettingsPageState extends State<SettingsPage> {
  final _settingsApi = GetIt.I<SettingsApiService>();

  bool _isLoading = true;
  bool _notifications = true;
  bool _tribulationReminder = true;
  bool _friendRequestNotify = true;
  bool _marketingPush = true;
  String _version = '';
  String _buildTime = '';

  @override
  void initState() {
    super.initState();
    _loadSettings();
    _loadVersion();
  }

  Future<void> _loadSettings() async {
    try {
      final settings = await _settingsApi.getSettings();
      if (mounted) {
        setState(() {
          _notifications = settings.notifications;
          _tribulationReminder = settings.tribulationReminder;
          _friendRequestNotify = settings.friendRequestNotify;
          _marketingPush = settings.marketingPush;
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _loadVersion() async {
    final info = await PackageInfo.fromPlatform();
    if (mounted) {
      setState(() {
        _version = '${info.version}+${info.buildNumber}';
        // 构建时间取自编译时常量（通过 build script 注入）
        _buildTime = const String.fromEnvironment('BUILD_TIME',
            defaultValue: 'dev');
      });
    }
  }

  Future<void> _saveSettings() async {
    try {
      await _settingsApi.updateSettings(SettingsModel(
        notifications: _notifications,
        tribulationReminder: _tribulationReminder,
        friendRequestNotify: _friendRequestNotify,
        marketingPush: _marketingPush,
      ));
      if (mounted) {
        AppSnackbar.success(context, t('settings.save_success'));
      }
    } catch (e) {
      if (mounted) {
        AppSnackbar.error(context, '${t('settings.save_failed')}: $e');
      }
    }
  }

  Future<void> _setLanguage(AppLocale locale) async {
    await Translations.setLocale(locale);
    if (mounted) setState(() {});
  }

  void _showLanguagePicker() {
    showDialog<void>(
      context: context,
      builder: (ctx) => SimpleDialog(
        title: Text(t('settings.language')),
        children: AppLocale.values
            .map((l) => RadioListTile<AppLocale>(
                  title: Text(l.displayName),
                  value: l,
                  groupValue: Translations.current,
                  onChanged: (v) {
                    if (v != null) _setLanguage(v);
                    Navigator.pop(ctx);
                  },
                ))
            .toList(),
      ),
    );
  }

  void _showThemePicker() {
    final cubit = context.read<ThemeCubit>();
    showDialog<void>(
      context: context,
      builder: (ctx) => SimpleDialog(
        title: Text(t('settings.theme')),
        children: [
          RadioListTile<ThemeMode>(
            title: Text(t('settings.theme_system')),
            value: ThemeMode.system,
            groupValue: cubit.state,
            onChanged: (v) {
              if (v != null) cubit.setMode(v);
              Navigator.pop(ctx);
            },
          ),
          RadioListTile<ThemeMode>(
            title: Text(t('settings.theme_light')),
            value: ThemeMode.light,
            groupValue: cubit.state,
            onChanged: (v) {
              if (v != null) cubit.setMode(v);
              Navigator.pop(ctx);
            },
          ),
          RadioListTile<ThemeMode>(
            title: Text(t('settings.theme_dark')),
            value: ThemeMode.dark,
            groupValue: cubit.state,
            onChanged: (v) {
              if (v != null) cubit.setMode(v);
              Navigator.pop(ctx);
            },
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(t('settings.title')),
        actions: [
          TextButton(
            onPressed: _saveSettings,
            child: Text(t('common.save')),
          ),
        ],
      ),
      body: _isLoading
          ? const LoadingView.spinner()
          : ListView(
              children: [
                _buildSection(t('settings.notification'), [
                  SwitchListTile(
                    title: Text(t('settings.receive_notification')),
                    subtitle: Text(t('settings.receive_notification_sub')),
                    value: _notifications,
                    onChanged: (v) => setState(() => _notifications = v),
                  ),
                  SwitchListTile(
                    title: Text(t('settings.tribulation_reminder')),
                    subtitle: Text(t('settings.tribulation_reminder_sub')),
                    value: _tribulationReminder,
                    onChanged: (v) => setState(() => _tribulationReminder = v),
                  ),
                  SwitchListTile(
                    title: Text(t('settings.friend_request_notify')),
                    subtitle: Text(t('settings.friend_request_notify_sub')),
                    value: _friendRequestNotify,
                    onChanged: (v) => setState(() => _friendRequestNotify = v),
                  ),
                  SwitchListTile(
                    title: Text(t('settings.marketing_push')),
                    subtitle: Text(t('settings.marketing_push_sub')),
                    value: _marketingPush,
                    onChanged: (v) => setState(() => _marketingPush = v),
                  ),
                ]),
                _buildSection(t('settings.general'), [
                  // Plan 4 T3.7 — 使用新版视觉图标
                  ValueListenableBuilder<bool>(
                    valueListenable: VisualPreferences.useVisualIcons,
                    builder: (context, useVisual, _) {
                      return SwitchListTile(
                        title: const Text('使用新版视觉图标'),
                        subtitle: const Text(
                          '关闭后回退到 emoji / Material 图标',
                          style: TextStyle(fontSize: 12),
                        ),
                        value: useVisual,
                        onChanged: (v) => VisualPreferences.setUseVisualIcons(v),
                      );
                    },
                  ),
                  ListTile(
                    title: Text(t('settings.language')),
                    subtitle: Text(Translations.current.displayName),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: _showLanguagePicker,
                  ),
                  BlocBuilder<ThemeCubit, ThemeMode>(
                    builder: (context, mode) {
                      final label = mode == ThemeMode.light
                          ? t('settings.theme_light')
                          : mode == ThemeMode.dark
                              ? t('settings.theme_dark')
                              : t('settings.theme_system');
                      return ListTile(
                        title: Text(t('settings.theme')),
                        subtitle: Text(label),
                        trailing: const Icon(Icons.chevron_right),
                        onTap: _showThemePicker,
                      );
                    },
                  ),
                  ListTile(
                    title: Text(t('settings.clear_cache')),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: _clearCache,
                  ),
                ]),
                _buildSection(t('settings.account'), [
                  ListTile(
                    title: Text(t('settings.change_password')),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: _showChangePasswordDialog,
                  ),
                  ListTile(
                    title: Text(t('settings.delete_account'),
                        style: const TextStyle(color: Colors.red)),
                    trailing: const Icon(Icons.chevron_right, color: Colors.red),
                    onTap: _showDeleteAccountDialog,
                  ),
                ]),
                _buildSection(t('gdpr.title'), [
                  ListTile(
                    leading: const Icon(Icons.shield_outlined, color: Colors.blue),
                    title: Text(t('gdpr.title')),
                    subtitle: Text(
                      t('gdpr.info_text'),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(color: Colors.grey.shade600, fontSize: 12),
                    ),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => Navigator.push(
                      context,
                      MaterialPageRoute(builder: (_) => const DataRightsPage()),
                    ),
                  ),
                ]),
                _buildSection(t('help.title'), [
                  ListTile(
                    leading: const Icon(Icons.help_outline),
                    title: Text(t('help.faq')),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => Navigator.push(
                      context,
                      MaterialPageRoute(builder: (_) => const HelpPage()),
                    ),
                  ),
                ]),
                _buildSection(t('settings.about'), [
                  ListTile(
                    title: Text(t('settings.version')),
                    subtitle: Text(_version.isEmpty ? '-' : _version),
                  ),
                  ListTile(
                    title: Text(t('settings.build_time')),
                    subtitle: Text(_buildTime),
                  ),
                  ListTile(
                    title: Text(t('settings.flavor')),
                    subtitle: Text(const String.fromEnvironment('FLAVOR',
                        defaultValue: 'dev')),
                  ),
                  ListTile(
                    title: Text(t('settings.user_agreement')),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) => LegalPage(
                          title: t('settings.user_agreement'),
                          assetPath: 'assets/legal/user_agreement.txt',
                        ),
                      ),
                    ),
                  ),
                  ListTile(
                    title: Text(t('settings.privacy_policy')),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) => LegalPage(
                          title: t('settings.privacy_policy'),
                          assetPath: 'assets/legal/privacy_policy.txt',
                        ),
                      ),
                    ),
                  ),
                  // T2.5: dev-only 字体大小调试入口（QA 用，release build 隐藏）
                  if (kDebugMode)
                    ListTile(
                      leading: const Icon(Icons.text_fields, color: Colors.orange),
                      title: const Text('字体大小调试 (Dev)'),
                      subtitle: BlocBuilder<TextScaleCubit, double>(
                        builder: (context, scale) {
                          return Text(
                            '当前: ${scale.toStringAsFixed(1)}x · 1.0/1.3/1.5/1.8/2.0',
                            style: TextStyle(
                              color: Colors.grey.shade600,
                              fontSize: 12,
                            ),
                          );
                        },
                      ),
                      trailing: const Icon(Icons.chevron_right),
                      onTap: () => _showTextScaleDialog(context),
                    ),
                ]),
                const SizedBox(height: 20),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  child: OutlinedButton(
                    onPressed: _logout,
                    style: OutlinedButton.styleFrom(
                      foregroundColor: Colors.red,
                      side: const BorderSide(color: Colors.red),
                    ),
                    child: Text(t('settings.logout_button')),
                  ),
                ),
                const SizedBox(height: 40),
              ],
            ),
    );
  }

  Widget _buildSection(String title, List<Widget> children) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
          child: Semantics(
            header: true,
            child: Text(
              title,
              style: TextStyle(
                color: Theme.of(context).primaryColor,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ),
        ...children,
        const Divider(),
      ],
    );
  }

  /// 清除缓存
  Future<void> _clearCache() async {
    final confirm = await AppDialog.confirm(
      context,
      title: t('settings.clear_cache'),
      message: t('settings.clear_cache_confirm'),
      confirmLabel: t('common.confirm'),
      cancelLabel: t('common.cancel'),
    );

    if (confirm != true) return;

    try {
      // 重新加载游戏配置等轻量级数据；本地数据由各方 BLoC 自然管理
      await getIt<GameConfigService>().load();

      if (mounted) {
        AppSnackbar.success(context, t('settings.cache_cleared'));
      }
    } catch (e) {
      if (mounted) {
        AppSnackbar.error(context, '${t('settings.clear_failed')}: $e');
      }
    }
  }

  /// 修改密码
  void _showChangePasswordDialog() {
    final oldPwController = TextEditingController();
    final newPwController = TextEditingController();
    final confirmPwController = TextEditingController();

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(t('settings.change_password')),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: oldPwController,
              obscureText: true,
              decoration: InputDecoration(
                labelText: t('auth.current_password'),
                prefixIcon: const Icon(Icons.lock_outline),
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: newPwController,
              obscureText: true,
              decoration: InputDecoration(
                labelText: t('auth.new_password'),
                prefixIcon: const Icon(Icons.lock),
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: confirmPwController,
              obscureText: true,
              decoration: InputDecoration(
                labelText: t('auth.confirm_new_password'),
                prefixIcon: const Icon(Icons.lock),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: Text(t('common.cancel')),
          ),
          ElevatedButton(
            onPressed: () async {
              final oldPw = oldPwController.text.trim();
              final newPw = newPwController.text.trim();
              final confirmPw = confirmPwController.text.trim();

              if (oldPw.isEmpty || newPw.isEmpty) {
                AppSnackbar.warning(context, t('settings.please_fill_complete'));
                return;
              }
              if (newPw != confirmPw) {
                AppSnackbar.warning(context, t('settings.passwords_not_match'));
                return;
              }
              if (newPw.length < 6) {
                AppSnackbar.warning(context, t('auth.password_min_6'));
                return;
              }

              Navigator.pop(ctx);
              await _changePassword(oldPw, newPw);
            },
            child: Text(t('settings.confirm_change')),
          ),
        ],
      ),
    );
  }

  Future<void> _changePassword(String oldPassword, String newPassword) async {
    try {
      await getIt<ApiClient>().put('/auth/password', data: {
        'old_password': oldPassword,
        'new_password': newPassword,
      });
      if (mounted) {
        AppSnackbar.success(context, t('auth.password_changed'));
      }
    } catch (e) {
      if (mounted) {
        AppSnackbar.error(context, '${t('auth.password_change_failed')}: $e');
      }
    }
  }

  /// 注销账户
  void _showDeleteAccountDialog() {
    final controller = TextEditingController();
    final isConfirmed = ValueNotifier<bool>(false);

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          title: Text(t('auth.delete_account_title')),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(t('auth.delete_account_warning')),
              const SizedBox(height: 16),
              Text(t('auth.type_to_confirm_delete')),
              const SizedBox(height: 8),
              TextField(
                controller: controller,
                decoration: InputDecoration(
                  hintText: t('auth.confirm_delete'),
                  border: const OutlineInputBorder(),
                ),
                onChanged: (value) {
                  setDialogState(() {
                    isConfirmed.value = value == t('auth.confirm_delete');
                  });
                },
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: Text(t('common.cancel')),
            ),
            ValueListenableBuilder<bool>(
              valueListenable: isConfirmed,
              builder: (context, confirmed, _) => ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: confirmed ? Colors.red : Colors.grey,
                ),
                onPressed: confirmed
                    ? () {
                        Navigator.pop(ctx);
                        _deleteAccount();
                      }
                    : null,
                child: Text(t('auth.confirm_delete'),
                    style: const TextStyle(color: Colors.white)),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _deleteAccount() async {
    try {
      await getIt<ApiClient>().delete('/auth/me');
      if (mounted) {
        AppSnackbar.success(context, t('auth.account_deleted'));
        context.read<AuthBloc>().add(const Logout());
      }
    } catch (e) {
      if (mounted) {
        AppSnackbar.error(context, '${t('common.operate_failed')}: $e');
      }
    }
  }

  void _logout() {
    final authBloc = context.read<AuthBloc>();
    AppDialog.confirm(
      context,
      title: t('auth.logout'),
      message: t('auth.logout_confirm'),
      confirmLabel: t('settings.logout_confirm_text'),
      cancelLabel: t('common.cancel'),
      isDestructive: true,
    ).then((ok) {
      if (ok == true) authBloc.add(const Logout());
    });
  }

  /// T2.5 大字体调试弹窗（仅 dev/QA build 显示）
  void _showTextScaleDialog(BuildContext context) {
    final cubit = context.read<TextScaleCubit>();
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('字体大小调试'),
        content: BlocBuilder<TextScaleCubit, double>(
          bloc: cubit,
          builder: (context, current) {
            return SizedBox(
              width: 360,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '当前缩放: ${current.toStringAsFixed(1)}x',
                    style: const TextStyle(fontWeight: FontWeight.w600),
                  ),
                  const SizedBox(height: 8),
                  const Text(
                    '这是开发 / QA 工具，用于验证 200% 大字体下 UI 不溢出。\n'
                    '生产构建不会显示此入口。',
                    style: TextStyle(fontSize: 12),
                  ),
                  const SizedBox(height: 16),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: TextScaleCubit.preset
                        .map((s) => ChoiceChip(
                              label: Text('${s.toStringAsFixed(1)}x'),
                              selected: (s - current).abs() < 0.01,
                              onSelected: (_) {
                                cubit.set(s);
                                Navigator.of(ctx).pop();
                              },
                            ))
                        .toList(),
                  ),
                ],
              ),
            );
          },
        ),
        actions: [
          TextButton(
            onPressed: () {
              cubit.reset();
              Navigator.of(ctx).pop();
            },
            child: const Text('重置为默认'),
          ),
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('关闭'),
          ),
        ],
      ),
    );
  }
}
