import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../bloc/auth_bloc.dart';
import '../bloc/auth_event.dart';
import '../bloc/auth_state.dart';
import '../widgets/auth_widgets.dart';

/// 注册页面
class RegisterPage extends StatefulWidget {
  const RegisterPage({super.key});

  @override
  State<RegisterPage> createState() => _RegisterPageState();
}

class _RegisterPageState extends State<RegisterPage> {
  final _formKey = GlobalKey<FormState>();
  final _phoneController = TextEditingController();
  final _passwordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();
  final _codeController = TextEditingController();
  final _nicknameController = TextEditingController();

  final GlobalKey<SmsCodeButtonState> _smsButtonKey = GlobalKey();

  @override
  void dispose() {
    _phoneController.dispose();
    _passwordController.dispose();
    _confirmPasswordController.dispose();
    _codeController.dispose();
    _nicknameController.dispose();
    super.dispose();
  }

  void _handleSendSms() {
    final phone = _phoneController.text.trim();
    if (!_isValidPhone(phone)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('请输入正确的手机号')),
      );
      return;
    }
    context.read<AuthBloc>().add(SendSmsCode(phone));
  }

  void _handleRegister() {
    if (_formKey.currentState?.validate() ?? false) {
      context.read<AuthBloc>().add(Register(
            phone: _phoneController.text.trim(),
            password: _passwordController.text,
            code: _codeController.text.trim(),
            nickname: _nicknameController.text.trim(),
          ));
    }
  }

  bool _isValidPhone(String phone) {
    return RegExp(r'^1[3-9]\d{9}$').hasMatch(phone);
  }

  @override
  Widget build(BuildContext context) {
    return BlocListener<AuthBloc, AuthState>(
      listener: _handleStateChange,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('注册账号'),
          centerTitle: true,
        ),
        body: SafeArea(
          child: BlocBuilder<AuthBloc, AuthState>(
            builder: (context, state) {
              final isLoading = state is RegisterInProgress;
              final isSendingSms = state is SmsCodeSending;

              return SingleChildScrollView(
                padding: const EdgeInsets.all(24),
                child: Form(
                  key: _formKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const SizedBox(height: 24),
                      _buildPhoneField(isSendingSms),
                      const SizedBox(height: 16),
                      _buildCodeField(),
                      const SizedBox(height: 16),
                      _buildPasswordField(),
                      const SizedBox(height: 16),
                      _buildConfirmPasswordField(),
                      const SizedBox(height: 16),
                      _buildNicknameField(),
                      const SizedBox(height: 32),
                      _buildRegisterButton(isLoading),
                      const SizedBox(height: 16),
                      _buildAgreementText(),
                      if (state is AuthFailureState) ...[
                        const SizedBox(height: 24),
                        _buildErrorMessage(state.message),
                      ],
                    ],
                  ),
                ),
              );
            },
          ),
        ),
      ),
    );
  }

  Widget _buildPhoneField(bool isSendingSms) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: XiuxianTextField(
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
              if (!_isValidPhone(value)) {
                return '请输入正确的手机号';
              }
              return null;
            },
          ),
        ),
        const SizedBox(width: 12),
        SmsCodeButton(
          key: _smsButtonKey,
          onPressed: _handleSendSms,
          isLoading: isSendingSms,
        ),
      ],
    );
  }

  Widget _buildCodeField() {
    return XiuxianTextField(
      controller: _codeController,
      labelText: '验证码',
      hintText: '请输入6位验证码',
      prefixIcon: Icons.verified_user_outlined,
      keyboardType: TextInputType.number,
      maxLength: 6,
      textInputAction: TextInputAction.next,
      validator: (value) {
        if (value == null || value.isEmpty) {
          return '请输入验证码';
        }
        if (value.length != 6) {
          return '请输入6位验证码';
        }
        return null;
      },
    );
  }

  Widget _buildPasswordField() {
    return XiuxianTextField(
      controller: _passwordController,
      labelText: '密码',
      hintText: '请输入密码（至少6位）',
      prefixIcon: Icons.lock_outline,
      obscureText: true,
      textInputAction: TextInputAction.next,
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

  Widget _buildConfirmPasswordField() {
    return XiuxianTextField(
      controller: _confirmPasswordController,
      labelText: '确认密码',
      hintText: '请再次输入密码',
      prefixIcon: Icons.lock_outline,
      obscureText: true,
      textInputAction: TextInputAction.next,
      validator: (value) {
        if (value == null || value.isEmpty) {
          return '请再次输入密码';
        }
        if (value != _passwordController.text) {
          return '两次输入的密码不一致';
        }
        return null;
      },
    );
  }

  Widget _buildNicknameField() {
    return XiuxianTextField(
      controller: _nicknameController,
      labelText: '昵称（选填）',
      hintText: '请输入昵称',
      prefixIcon: Icons.person_outline,
      maxLength: 20,
      textInputAction: TextInputAction.done,
      onSubmitted: (_) => _handleRegister(),
    );
  }

  Widget _buildRegisterButton(bool isLoading) {
    return XiuxianPrimaryButton(
      text: '注册',
      isLoading: isLoading,
      onPressed: _handleRegister,
    );
  }

  Widget _buildAgreementText() {
    return Text.rich(
      TextSpan(
        style: TextStyle(fontSize: 12, color: Colors.grey.shade600),
        children: [
          const TextSpan(text: '注册即表示同意'),
          TextSpan(
            text: '《用户协议》',
            style: TextStyle(color: Theme.of(context).primaryColor),
          ),
          const TextSpan(text: '和'),
          TextSpan(
            text: '《隐私政策》',
            style: TextStyle(color: Theme.of(context).primaryColor),
          ),
        ],
      ),
      textAlign: TextAlign.center,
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

  void _handleStateChange(BuildContext context, AuthState state) {
    if (state is SmsCodeSent) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('验证码已发送')),
      );
    }

    if (state is RegisterSuccess) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('注册成功')),
      );
      // 注册成功后自动导航到首页
      // 由 main.dart 中的 BlocBuilder 处理
    }
  }
}
