import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

/// Reusable loading indicators consistent with app theme.
enum LoadingStyle { spinner, linear, skeleton }

class LoadingView extends StatelessWidget {
  final LoadingStyle style;
  final String? message;
  final double? linearHeight;
  final int skeletonItemCount;

  const LoadingView({
    super.key,
    this.style = LoadingStyle.spinner,
    this.message,
    this.linearHeight,
    this.skeletonItemCount = 5,
  });

  const LoadingView.spinner({super.key, this.message})
    : style = LoadingStyle.spinner,
      linearHeight = null,
      skeletonItemCount = 5;

  const LoadingView.linear({super.key, this.linearHeight})
    : style = LoadingStyle.linear,
      message = null,
      skeletonItemCount = 5;

  const LoadingView.skeleton({super.key, this.skeletonItemCount = 5})
    : style = LoadingStyle.skeleton,
      message = null,
      linearHeight = null;

  @override
  Widget build(BuildContext context) {
    switch (style) {
      case LoadingStyle.spinner:
        return Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const CircularProgressIndicator(color: AppTheme.primaryColor),
              if (message != null) ...[
                const SizedBox(height: 16),
                Text(message!, style: TextStyle(color: Colors.grey[600], fontSize: 14)),
              ],
            ],
          ),
        );
      case LoadingStyle.linear:
        return LinearProgressIndicator(
          backgroundColor: Colors.grey[200],
          valueColor: const AlwaysStoppedAnimation(AppTheme.primaryColor),
          minHeight: linearHeight ?? 4,
        );
      case LoadingStyle.skeleton:
        return ListView.separated(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          padding: const EdgeInsets.all(16),
          itemCount: skeletonItemCount,
          separatorBuilder: (_, __) => const SizedBox(height: 12),
          itemBuilder: (context, index) => _SkeletonCard(),
        );
    }
  }
}

class _SkeletonCard extends StatefulWidget {
  @override
  State<_SkeletonCard> createState() => _SkeletonCardState();
}

class _SkeletonCardState extends State<_SkeletonCard>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _animation;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1500),
    )..repeat();
    _animation = Tween<double>(begin: -1.0, end: 2.0).animate(
      CurvedAnimation(parent: _controller, curve: Curves.easeInOutSine),
    );
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: AnimatedBuilder(
          animation: _animation,
          builder: (context, child) {
            return ShaderMask(
              shaderCallback: (bounds) => LinearGradient(
                colors: [Colors.grey[300]!, Colors.grey[100]!, Colors.grey[300]!],
                stops: [
                  _animation.value.clamp(0.0, 1.0),
                  (_animation.value + 0.3).clamp(0.0, 1.0),
                  (_animation.value + 0.6).clamp(0.0, 1.0),
                ],
              ).createShader(bounds),
              blendMode: BlendMode.srcOver,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(height: 16, width: 180, decoration: _box),
                  const SizedBox(height: 12),
                  Container(height: 12, width: double.infinity, decoration: _box),
                  const SizedBox(height: 8),
                  Container(height: 12, width: 120, decoration: _box),
                ],
              ),
            );
          },
        ),
      ),
    );
  }

  BoxDecoration get _box => BoxDecoration(
    color: Colors.grey[300],
    borderRadius: BorderRadius.circular(4),
  );
}