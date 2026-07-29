import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

/// One step in a coach-mark tour.
class CoachMarkStep {
  /// Anchor key identifying the widget being highlighted.
  final GlobalKey targetKey;
  final String title;
  final String description;
  final TextAlign textAlign;

  /// 'top', 'bottom', or 'auto' (default).
  final String preferredPosition;

  const CoachMarkStep({
    required this.targetKey,
    required this.title,
    required this.description,
    this.textAlign = TextAlign.start,
    this.preferredPosition = 'auto',
  });
}

/// Lightweight coach-mark overlay for first-time feature discovery.
///
/// Usage:
/// ```dart
/// showCoachMarks(
///   context,
///   steps: [
///     CoachMarkStep(targetKey: key1, title: '...', description: '...'),
///     ...
///   ],
/// );
/// ```
Future<void> showCoachMarks(BuildContext context,
    {required List<CoachMarkStep> steps}) async {
  if (steps.isEmpty) return;
  await Navigator.of(context).push(
    PageRouteBuilder(
      opaque: false,
      barrierColor: Colors.transparent,
      pageBuilder: (_, __, ___) => _CoachMarkOverlay(steps: steps),
    ),
  );
}

class _CoachMarkOverlay extends StatefulWidget {
  final List<CoachMarkStep> steps;
  const _CoachMarkOverlay({required this.steps});

  @override
  State<_CoachMarkOverlay> createState() => _CoachMarkOverlayState();
}

class _CoachMarkOverlayState extends State<_CoachMarkOverlay> {
  int _currentIndex = 0;

  void _next() {
    if (_currentIndex < widget.steps.length - 1) {
      setState(() => _currentIndex++);
    } else {
      Navigator.pop(context);
    }
  }

  void _skip() => Navigator.pop(context);

  @override
  Widget build(BuildContext context) {
    final step = widget.steps[_currentIndex];
    final mediaSize = MediaQuery.of(context).size;

    // Locate target widget.
    RenderBox? targetBox;
    try {
      targetBox = step.targetKey.currentContext?.findRenderObject() as RenderBox?;
    } catch (_) {
      targetBox = null;
    }

    final isLast = _currentIndex == widget.steps.length - 1;
    final padding = MediaQuery.of(context).padding;

    if (targetBox == null || !targetBox.attached) {
      // Fallback: center the tooltip if the anchor isn't found.
      return Stack(
        children: [
          _buildScrim(mediaSize),
          Center(
            child: _buildTooltip(
              step: step,
              isLast: isLast,
              bottomY: mediaSize.height / 2,
              topY: mediaSize.height / 2,
            ),
          ),
        ],
      );
    }

    final targetPos = targetBox.localToGlobal(Offset.zero);
    final targetSize = targetBox.size;
    final targetCenterY = targetPos.dy + targetSize.height / 2;

    // Decide tooltip placement.
    final placeBelow = step.preferredPosition == 'bottom' ||
        (step.preferredPosition == 'auto' && targetCenterY < mediaSize.height / 2);

    final tooltipTopY = placeBelow
        ? targetPos.dy + targetSize.height + 16
        : null;
    final tooltipBottomY = placeBelow
        ? null
        : mediaSize.height - targetPos.dy + 16;

    return Stack(
      children: [
        _buildScrim(mediaSize, hole: Rect.fromLTWH(
          targetPos.dx - 4,
          targetPos.dy - 4,
          targetSize.width + 8,
          targetSize.height + 8,
        )),
        AnimatedPositioned(
          duration: const Duration(milliseconds: 250),
          curve: Curves.easeOutCubic,
          left: 24,
          right: 24,
          top: tooltipTopY,
          bottom: tooltipBottomY,
          child: Padding(
            padding: EdgeInsets.only(top: padding.top, bottom: padding.bottom),
            child: _buildTooltip(
              step: step,
              isLast: isLast,
              topY: 0,
              bottomY: 0,
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildScrim(Size mediaSize, {Rect? hole}) {
    return Positioned.fill(
      child: GestureDetector(
        onTap: _next,
        child: CustomPaint(
          painter: _ScrimPainter(hole: hole),
        ),
      ),
    );
  }

  Widget _buildTooltip({
    required CoachMarkStep step,
    required bool isLast,
    required double topY,
    required double bottomY,
  }) {
    final progress = '${_currentIndex + 1}/${widget.steps.length}';
    return Material(
      color: Colors.transparent,
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.15),
              blurRadius: 12,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    step.title,
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w600,
                      color: AppTheme.primaryColor,
                    ),
                    textAlign: step.textAlign,
                  ),
                ),
                Text(
                  progress,
                  style: TextStyle(color: Colors.grey.shade500, fontSize: 12),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              step.description,
              style: TextStyle(color: Colors.grey.shade700, fontSize: 14, height: 1.5),
              textAlign: step.textAlign,
            ),
            const SizedBox(height: 12),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                TextButton(
                  onPressed: _skip,
                  child: Text('跳过', style: TextStyle(color: Colors.grey.shade600)),
                ),
                const SizedBox(width: 8),
                ElevatedButton(
                  onPressed: _next,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.primaryColor,
                    padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
                  ),
                  child: Text(isLast ? '完成' : '下一步'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _ScrimPainter extends CustomPainter {
  final Rect? hole;
  _ScrimPainter({this.hole});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()..color = Colors.black.withValues(alpha: 0.6);
    if (hole == null) {
      canvas.drawRect(Offset.zero & size, paint);
      return;
    }
    final outer = Path()..addRect(Offset.zero & size);
    final inner = Path()
      ..addRRect(RRect.fromRectAndRadius(hole!, const Radius.circular(8)));
    final combined = Path.combine(PathOperation.difference, outer, inner);
    canvas.drawPath(combined, paint);
  }

  @override
  bool shouldRepaint(covariant _ScrimPainter oldDelegate) =>
      oldDelegate.hole != hole;
}

/// A helper for one-off tooltip-style hints (no overlay, no dimming).
class CoachHint extends StatelessWidget {
  final String text;
  final IconData icon;
  const CoachHint({super.key, required this.text, this.icon = Icons.tips_and_updates});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: AppTheme.primaryColor.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppTheme.primaryColor.withValues(alpha: 0.2)),
      ),
      child: Row(
        children: [
          Icon(icon, size: 16, color: AppTheme.primaryColor),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              text,
              style: TextStyle(color: AppTheme.primaryColor, fontSize: 13),
            ),
          ),
        ],
      ),
    );
  }
}