import 'package:flutter/material.dart';
import 'package:get_it/get_it.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:package_info_plus/package_info_plus.dart';

import '../../../../core/network/api_client.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../auth/presentation/bloc/auth_event.dart';
import '../../data/models/settings_model.dart';
import '../../data/services/settings_api_service.dart';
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
  String _language = 'zh_CN';
  String _version = '';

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
          _language = settings.language;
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
      setState(() => _version = '${info.version}+${info.buildNumber}');
    }
  }

  Future<void> _saveSettings() async {
    try {
      await _settingsApi.updateSettings(SettingsModel(
        notifications: _notifications,
        tribulationReminder: _tribulationReminder,
        friendRequestNotify: _friendRequestNotify,
        language: _language,
      ));
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('设置已保存')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('保存失败: $e')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('设置'),
        actions: [
          TextButton(
            onPressed: _saveSettings,
            child: const Text('保存'),
          ),
        ],
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              children: [
                _buildSection('通知设置', [
                  SwitchListTile(
                    title: const Text('接收通知'),
                    subtitle: const Text('接收系统推送和消息'),
                    value: _notifications,
                    onChanged: (v) => setState(() => _notifications = v),
                  ),
                  SwitchListTile(
                    title: const Text('天劫提醒'),
                    subtitle: const Text('天劫降临时推送提醒'),
                    value: _tribulationReminder,
                    onChanged: (v) => setState(() => _tribulationReminder = v),
                  ),
                  SwitchListTile(
                    title: const Text('好友请求通知'),
                    subtitle: const Text('收到好友请求时推送'),
                    value: _friendRequestNotify,
                    onChanged: (v) => setState(() => _friendRequestNotify = v),
                  ),
                ]),
                _buildSection('通用', [
                  ListTile(
                    title: const Text('语言'),
                    subtitle: Text('${_language.startsWith('zh') ? '中文' : 'English'}（多语言支持即将上线）'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('多语言支持即将上线，敬请期待')),
                      );
                    },
                  ),
                  ListTile(
                    title: const Text('清除缓存'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: _clearCache,
                  ),
                ]),
                _buildSection('账户', [
                  ListTile(
                    title: const Text('修改密码'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: _showChangePasswordDialog,
                  ),
                  ListTile(
                    title: const Text('注销账户',
                        style: TextStyle(color: Colors.red)),
                    trailing:
                        const Icon(Icons.chevron_right, color: Colors.red),
                    onTap: _showDeleteAccountDialog,
                  ),
                ]),
                _buildSection('关于', [
                  ListTile(
                    title: const Text('版本'),
                    subtitle: Text(_version.isEmpty ? '1.0.0' : _version),
                  ),
                  ListTile(
                    title: const Text('用户协议'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) => const LegalPage(
                          title: '用户协议',
                          assetPath: 'assets/legal/user_agreement.txt',
                        ),
                      ),
                    ),
                  ),
                  ListTile(
                    title: const Text('隐私政策'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) => const LegalPage(
                          title: '隐私政策',
                          assetPath: 'assets/legal/privacy_policy.txt',
                        ),
                      ),
                    ),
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
                    child: const Text('退出登录'),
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
          child: Text(
            title,
            style: TextStyle(
              color: Theme.of(context).primaryColor,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
        ...children,
        const Divider(),
      ],
    );
  }

  /// 清除缓存 — 实际清除 SharedPreferences 中的非关键数据
  Future<void> _clearCache() async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('清除缓存'),
        content: const Text('将清除本地缓存数据（不影响登录状态），确定吗？'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('取消'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('确定'),
          ),
        ],
      ),
    );

    if (confirm != true) return;

    try {
      final prefs = await SharedPreferences.getInstance();
      // 清除 SharedPreferences 中的非关键数据（登录凭证在 SecureStorage，不受影响）
      const keepKeys = {'onboarding_completed'};
      final allKeys = prefs.getKeys().toSet();
      final removeKeys = allKeys.difference(keepKeys);
      for (final key in removeKeys) {
        await prefs.remove(key);
      }

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('缓存已清除')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('清除失败: $e')),
        );
      }
    }
  }

  /// 修改密码 — 弹窗输入旧密码和新密码
  void _showChangePasswordDialog() {
    final oldPwController = TextEditingController();
    final newPwController = TextEditingController();
    final confirmPwController = TextEditingController();

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('修改密码'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: oldPwController,
              obscureText: true,
              decoration: const InputDecoration(
                labelText: '当前密码',
                prefixIcon: Icon(Icons.lock_outline),
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: newPwController,
              obscureText: true,
              decoration: const InputDecoration(
                labelText: '新密码',
                prefixIcon: Icon(Icons.lock),
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: confirmPwController,
              obscureText: true,
              decoration: const InputDecoration(
                labelText: '确认新密码',
                prefixIcon: Icon(Icons.lock),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('取消'),
          ),
          ElevatedButton(
            onPressed: () async {
              final oldPw = oldPwController.text.trim();
              final newPw = newPwController.text.trim();
              final confirmPw = confirmPwController.text.trim();

              if (oldPw.isEmpty || newPw.isEmpty) {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('请填写完整')),
                );
                return;
              }
              if (newPw != confirmPw) {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('两次输入的新密码不一致')),
                );
                return;
              }
              if (newPw.length < 6) {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('新密码至少6位')),
                );
                return;
              }

              Navigator.pop(ctx);
              await _changePassword(oldPw, newPw);
            },
            child: const Text('确认修改'),
          ),
        ],
      ),
    );
  }

  Future<void> _changePassword(String oldPassword, String newPassword) async {
    try {
      await GetIt.I<ApiClient>().put('/auth/password', data: {
        'old_password': oldPassword,
        'new_password': newPassword,
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('密码修改成功')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('修改失败: $e')),
        );
      }
    }
  }

  /// 注销账户
  void _showDeleteAccountDialog() {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('注销账户'),
        content: const Text(
          '注销后将永久删除您的所有数据，包括：\n'
          '• 修炼进度和境界\n'
          '• 真气和铜钱余额\n'
          '• 好友关系和聊天记录\n'
          '• 成就和任务进度\n\n'
          '此操作不可恢复，确定要注销吗？',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('取消'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            onPressed: () {
              Navigator.pop(ctx);
              _deleteAccount();
            },
            child: const Text('确认注销', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );
  }

  Future<void> _deleteAccount() async {
    try {
      await GetIt.I<ApiClient>().delete('/auth/me');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('账号已注销')),
        );
        context.read<AuthBloc>().add(Logout());
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('注销失败: $e')),
        );
      }
    }
  }

  void _logout() {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('退出登录'),
        content: const Text('确定要退出登录吗？'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('取消'),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(ctx);
              context.read<AuthBloc>().add(Logout());
            },
            child: const Text('退出'),
          ),
        ],
      ),
    );
  }
}
