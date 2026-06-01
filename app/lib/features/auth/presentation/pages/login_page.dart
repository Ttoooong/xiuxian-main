import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../core/di/injection.dart';
import '../../../../core/storage/secure_storage.dart';
import '../../../../core/network/api_client.dart';
import '../../data/models/user_model.dart';
import '../../data/repositories/auth_repository_impl.dart';
import '../bloc/auth_bloc.dart';
import '../bloc/auth_event.dart';
import '../bloc/auth_state.dart';
import '../widgets/auth_widgets.dart';
import 'register_page.dart';

/// 登录页面
class LoginPage extends StatefulWidget {
  const LoginPage({super.key});

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  final _formKey = GlobalKey<FormState>();
  final _phoneController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _rememberPassword = false;

  @override
  void initState() {
    super.initState();
    _loadSavedCredentials();
  }

  static const _savedPhoneKey = 'saved_phone';
  static const _savedPasswordKey = 'saved_password';

  Future<void> _loadSavedCredentials() async {
    final storage = SecureStorage.instance;
    final savedPhone = await storage.read(_savedPhoneKey);
    final savedPassword = await storage.read(_savedPasswordKey);
    if (savedPhone != null && savedPassword != null) {
      _phoneController.text = savedPhone;
      _passwordController.text = savedPassword;
      if (mounted) setState(() => _rememberPassword = true);
    }
  }

  Future<void> _saveCredentials() async {
    final storage = SecureStorage.instance;
    if (_rememberPassword) {
      await storage.write(_savedPhoneKey, _phoneController.text.trim());
      await storage.write(_savedPasswordKey, _passwordController.text);
    } else {
      await storage.delete(_savedPhoneKey);
      await storage.delete(_savedPasswordKey);
    }
  }

  @override
  void dispose() {
    _phoneController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  void _handleLogin() {
    if (_formKey.currentState?.validate() ?? false) {
      context.read<AuthBloc>().add(Login(
            phone: _phoneController.text.trim(),
            password: _passwordController.text,
          ));
    }
  }

  void _navigateToRegister() {
    Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const RegisterPage()),
    );
  }

  @override
  Widget build(BuildContext context) {
    return BlocListener<AuthBloc, AuthState>(
      listener: _handleStateChange,
      child: Scaffold(
        body: SafeArea(
          child: BlocBuilder<AuthBloc, AuthState>(
            builder: (context, state) {
              return _buildBody(context, state);
            },
          ),
        ),
      ),
    );
  }

  Widget _buildBody(BuildContext context, AuthState state) {
    final isLoading = state is LoginInProgress;

    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Form(
        key: _formKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const SizedBox(height: 60),
            _buildHeader(),
            const SizedBox(height: 48),
            _buildPhoneField(),
            const SizedBox(height: 16),
            _buildPasswordField(),
            const SizedBox(height: 16),
            _buildRememberRow(),
            const SizedBox(height: 32),
            _buildLoginButton(isLoading),
            const SizedBox(height: 16),
            _buildRegisterLink(),
            if (state is AuthFailureState) ...[
              const SizedBox(height: 24),
              _buildErrorMessage(state.message),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildHeader() {
    return Column(
      children: [
        // Logo
        Container(
          width: 80,
          height: 80,
          decoration: BoxDecoration(
            color: Theme.of(context).primaryColor.withOpacity(0.1),
            borderRadius: BorderRadius.circular(20),
          ),
          child: Icon(
            Icons.self_improvement,
            size: 48,
            color: Theme.of(context).primaryColor,
          ),
        ),
        const SizedBox(height: 24),
        Text(
          '修仙养生录',
          style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                fontWeight: FontWeight.bold,
                color: Theme.of(context).primaryColor,
              ),
        ),
        const SizedBox(height: 8),
        Text(
          '步数化真气，修行成仙道',
          style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                color: Colors.grey.shade600,
              ),
        ),
      ],
    );
  }

  Widget _buildPhoneField() {
    return XiuxianTextField(
      controller: _phoneController,
      labelText: '手机号',
      hintText: '请输入手机号',
      prefixIcon: Icons.phone_android,
      keyboardType: TextInputType.phone,
      maxLength: 11,
      textInputAction: TextInputAction.next,
      validator: (value) {
        if (value == null || value.isEmpty) {
          return '请输入手机号';
        }
        if (!RegExp(r'^1[3-9]\d{9}$').hasMatch(value)) {
          return '请输入正确的手机号';
        }
        return null;
      },
    );
  }

  Widget _buildPasswordField() {
    return XiuxianTextField(
      controller: _passwordController,
      labelText: '密码',
      hintText: '请输入密码',
      prefixIcon: Icons.lock_outline,
      obscureText: true,
      textInputAction: TextInputAction.done,
      onSubmitted: (_) => _handleLogin(),
      validator: (value) {
        if (value == null || value.isEmpty) {
          return '请输入密码';
        }
        if (value.length < 6) {
          return '密码长度至少6位';
        }
        return null;
      },
    );
  }

  Widget _buildRememberRow() {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Row(
          children: [
            Checkbox(
              value: _rememberPassword,
              onChanged: (value) {
                setState(() {
                  _rememberPassword = value ?? false;
                });
              },
            ),
            const Text('记住密码'),
          ],
        ),
        XiuxianTextButton(
          text: '忘记密码？',
          onPressed: _showResetPasswordDialog,
        ),
      ],
    );
  }

  Widget _buildLoginButton(bool isLoading) {
    return XiuxianPrimaryButton(
      text: '登录',
      isLoading: isLoading,
      onPressed: _handleLogin,
    );
  }

  Widget _buildRegisterLink() {
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        const Text('还没有账号？'),
        XiuxianTextButton(
          text: '立即注册',
          onPressed: _navigateToRegister,
        ),
      ],
    );
  }

  Widget _buildErrorMessage(String message) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.red.shade50,
        borderRadius: BorderRadius.circular(8),
      ),
      child: Row(
        children: [
          Icon(Icons.error_outline, color: Colors.red.shade700, size: 20),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              message,
              style: TextStyle(color: Colors.red.shade700, fontSize: 14),
            ),
          ),
        ],
      ),
    );
  }

  void _showResetPasswordDialog() {
    final phoneController = TextEditingController();
    final codeController = TextEditingController();
    final newPwController = TextEditingController();
    final confirmPwController = TextEditingController();
    bool isSending = false;
    int countdown = 0;

    showDialog(
      context: context,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (ctx, setDialogState) {
            return AlertDialog(
              title: const Text('重置密码'),
              content: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    TextField(
                      controller: phoneController,
                      keyboardType: TextInputType.phone,
                      maxLength: 11,
                      decoration: const InputDecoration(
                        labelText: '注册手机号',
                        prefixIcon: Icon(Icons.phone_android),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: codeController,
                            keyboardType: TextInputType.number,
                            maxLength: 6,
                            decoration: const InputDecoration(
                              labelText: '验证码',
                              prefixIcon: Icon(Icons.sms),
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        ElevatedButton(
                          onPressed: isSending || countdown > 0
                              ? null
                              : () async {
                                  final phone = phoneController.text.trim();
                                  if (!RegExp(r'^1[3-9]\d{9}$').hasMatch(phone)) {
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      const SnackBar(content: Text('请输入正确的手机号')),
                                    );
                                    return;
                                  }
                                  setDialogState(() => isSending = true);
                                  try {
                                    final resp = await getIt<ApiClient>().post(
                                      '/auth/sms/send',
                                      data: {'phone': phone},
                                    );
                                    if (resp.data['code'] == 0) {
                                      setDialogState(() {
                                        countdown = 60;
                                        isSending = false;
                                      });
                                      // 倒计时
                                      for (int i = 59; i >= 0; i--) {
                                        await Future.delayed(const Duration(seconds: 1));
                                        if (!ctx.mounted) break;
                                        setDialogState(() => countdown = i);
                                      }
                                    } else {
                                      setDialogState(() => isSending = false);
                                      if (context.mounted) {
                                        ScaffoldMessenger.of(context).showSnackBar(
                                          SnackBar(content: Text(resp.data['message'] ?? '发送失败')),
                                        );
                                      }
                                    }
                                  } catch (e) {
                                    setDialogState(() => isSending = false);
                                    if (context.mounted) {
                                      ScaffoldMessenger.of(context).showSnackBar(
                                        SnackBar(content: Text('发送失败: $e')),
                                      );
                                    }
                                  }
                                },
                          child: Text(countdown > 0 ? '${countdown}s' : '获取验证码'),
                        ),
                      ],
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
              ),
              actions: [
                TextButton(
                  onPressed: () => Navigator.pop(ctx),
                  child: const Text('取消'),
                ),
                ElevatedButton(
                  onPressed: () async {
                    final phone = phoneController.text.trim();
                    final code = codeController.text.trim();
                    final newPw = newPwController.text.trim();
                    final confirmPw = confirmPwController.text.trim();

                    if (phone.isEmpty || code.isEmpty || newPw.isEmpty) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('请填写完整')),
                      );
                      return;
                    }
                    if (newPw != confirmPw) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('两次输入的密码不一致')),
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
                    try {
                      final resp = await getIt<ApiClient>().post(
                        '/auth/sms/reset-password',
                        data: {
                          'phone': phone,
                          'code': code,
                          'new_password': newPw,
                        },
                      );
                      if (context.mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text(resp.data['message'] ?? '操作完成'),
                            backgroundColor: resp.data['code'] == 0 ? Colors.green : Colors.red,
                          ),
                        );
                      }
                    } catch (e) {
                      if (context.mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text('重置失败: $e'), backgroundColor: Colors.red),
                        );
                      }
                    }
                  },
                  child: const Text('重置密码'),
                ),
              ],
            );
          },
        );
      },
    );
  }

  void _handleStateChange(BuildContext context, AuthState state) {
    if (state is LoginSuccess) {
      _saveCredentials();
    }
  }
}
