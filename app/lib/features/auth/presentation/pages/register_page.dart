import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../bloc/auth_bloc.dart';
import '../bloc/auth_event.dart';
import '../bloc/auth_state.dart';
import '../widgets/auth_widgets.dart';
import '../../../../core/utils/validators.dart';
import '../../../../core/widgets/app_snackbar.dart';
import '../../../../l10n/translations.dart';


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
    if (!Validators.isValidPhone(phone)) {
      AppSnackbar.warning(context, t('auth.phone_invalid'));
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

  @override
  Widget build(BuildContext context) {
    return BlocListener<AuthBloc, AuthState>(
      listener: _handleStateChange,
      child: Scaffold(
        appBar: AppBar(
          title: Text(t('auth.register')),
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
            labelText: t('auth.phone'),
            hintText: tf('common.field_required', {'field': t('auth.phone')}),
            prefixIcon: Icons.phone_android,
            keyboardType: TextInputType.phone,
            maxLength: 11,
            textInputAction: TextInputAction.next,
            validator: (v) {
              final key = Validators.phone()(v);
              return key == null ? null : t(key);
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
      labelText: t('auth.verification_code'),
      hintText: tf('common.field_required', {'field': t('auth.verification_code')}),
      prefixIcon: Icons.verified_user_outlined,
      keyboardType: TextInputType.number,
      maxLength: 6,
      textInputAction: TextInputAction.next,
      validator: (v) {
        final key = Validators.smsCode()(v);
        return key == null ? null : t(key);
      },
    );
  }

  Widget _buildPasswordField() {
    return XiuxianTextField(
      controller: _passwordController,
      labelText: t('auth.password'),
      hintText: tf('common.field_required', {'field': t('auth.password')}),
      prefixIcon: Icons.lock_outline,
      obscureText: true,
      textInputAction: TextInputAction.next,
      validator: (v) {
        final key = Validators.password()(v);
        return key == null ? null : t(key);
      },
    );
  }

  Widget _buildConfirmPasswordField() {
    return XiuxianTextField(
      controller: _confirmPasswordController,
      labelText: tf('common.confirm_field', {'field': t('auth.password')}),
      hintText: tf('common.field_required', {'field': t('auth.password')}),
      prefixIcon: Icons.lock_outline,
      obscureText: true,
      textInputAction: TextInputAction.next,
      validator: (v) {
        final key = Validators.confirm(other: () => _passwordController.text)(v);
        return key == null ? null : t(key);
      },
    );
  }

  Widget _buildNicknameField() {
    return XiuxianTextField(
      controller: _nicknameController,
      labelText: t('auth.nickname'),
      hintText: tf('common.field_required', {'field': t('auth.nickname')}),
      prefixIcon: Icons.person_outline,
      maxLength: 20,
      textInputAction: TextInputAction.done,
      onSubmitted: (_) => _handleRegister(),
      validator: (v) {
        final key = Validators.nickname()(v);
        return key == null ? null : t(key);
      },
    );
  }

  Widget _buildRegisterButton(bool isLoading) {
    return XiuxianPrimaryButton(
      text: t('auth.register'),
      isLoading: isLoading,
      onPressed: _handleRegister,
    );
  }

  Widget _buildAgreementText() {
    return Text.rich(
      TextSpan(
        style: TextStyle(fontSize: 12, color: Colors.grey.shade600),
        children: [
           TextSpan(text: t('auth.register_agreement')),
          TextSpan(
            text: '《${t('settings.user_agreement')}》',
            style: TextStyle(color: Theme.of(context).primaryColor),
          ),
          const TextSpan(text: '和'),
          TextSpan(
            text: '《${t('settings.privacy_policy')}》',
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
      // 验证码发送成功后启动倒计时（即使 onPressed 路径已经触发也保证一致性）
      _smsButtonKey.currentState?.startCountdown();
      AppSnackbar.success(context, t('auth.send_success'));
    }

    if (state is RegisterSuccess) {
      AppSnackbar.success(context, t('auth.register_success'));
      // AuthBloc 会自动 emit AuthAuthenticated 触发 GoRouter 跳转
      // 兜底：显式导航到首页以防路由未及时响应
      Future.microtask(() {
        if (mounted) {
          try {
            // ignore: use_build_context_synchronously
            GoRouter.of(context).go('/');
          } catch (_) {
            // 若路由不可用则忽略，Bloc 状态会触发 redirect
          }
        }
      });
    }
  }
}
