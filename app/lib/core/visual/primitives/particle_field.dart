import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../animation_utils.dart';

/// Discrete visual shape used by a [Particle].
enum ParticleShape { circle, star, sparkle, rune, sword }

/// A single short-lived element in a [ParticleField].
class _Particle {
  _Particle({
    required this.position,
    required this.velocity,
    required this.life,
    required this.size,
    required this.color,
    required this.shape,
    required this.rotation,
    required this.rotationSpeed,
  });

  Offset position;
  Offset velocity;
  double life; // 0..1, 0 = freshly born, 1 = dead
  double size;
  Color color;
  ParticleShape shape;
  double rotation;
  double rotationSpeed;
}

/// How particles are spawned and move.
enum ParticleMode {
  /// All particles emitted from a single point with radial velocities; slows
  /// over time. Use for impact moments (breakthrough burst).
  burst,

  /// Particles emitted from the bottom and drift upward. Use for ambient
  /// haze or success streams.
  stream,

  /// Particles wander within the rect. Use for static decorative layers.
  ambient,
}

/// Reusable particle system.
///
/// Caps concurrency at 200 by default. Any widget that needs more must opt
/// in via [maxParticles] — and should justify the cost in code review.
class ParticleField extends StatefulWidget {
  const ParticleField({
    super.key,
    this.count = 60,
    this.color = Colors.white,
    this.shape = ParticleShape.circle,
    this.mode = ParticleMode.burst,
    this.lifetime = const Duration(milliseconds: 1500),
    this.sizeRange = const Size(2, 6),
    this.maxParticles = 200,
    this.reducedMotionOverride,
  });

  final int count;
  final Color color;
  final ParticleShape shape;
  final ParticleMode mode;
  final Duration lifetime;
  final Size sizeRange;
  final int maxParticles;
  final bool? reducedMotionOverride;

  @override
  State<ParticleField> createState() => _ParticleFieldState();
}

class _ParticleFieldState extends State<ParticleField>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  final List<_Particle> _particles = [];
  final math.Random _rng = math.Random();
  Size? _lastSize;

  @override
  void initState() {
    super.initState();
    _controller = AnimationPool.register(
      this,
      AnimationController(
        vsync: this,
        duration: AnimationUtils.safeDuration(
          context,
          const Duration(seconds: 2),
          userOverride: widget.reducedMotionOverride,
        ),
      ),
    );
    _controller.addListener(_tick);
    _controller.repeat();
  }

  void _tick() {
    if (!mounted) return;
    final dt = 1 / 60.0; // assume ~60fps for simplicity
    final size = _lastSize ?? Size.zero;
    if (size == Size.zero) return;

    for (final p in _particles) {
      p.life += dt / (_controller.duration!.inMilliseconds / 1000);
      p.position = p.position + p.velocity * dt * 60;
      p.velocity = p.velocity * 0.96; // air drag
      p.rotation += p.rotationSpeed;
    }
    _particles.removeWhere((p) => p.life >= 1);

    // Maintain population up to [widget.count].
    while (_particles.length < widget.count) {
      _particles.add(_spawn(size));
    }
    setState(() {});
  }

  _Particle _spawn(Size size) {
    final lifetimeMs = widget.lifetime.inMilliseconds.toDouble();
    final baseSize =
        widget.sizeRange.start +
            _rng.nextDouble() * (widget.sizeRange.end - widget.sizeRange.start);

    Offset position;
    Offset velocity;

    switch (widget.mode) {
      case ParticleMode.burst:
        position = Offset(size.width / 2, size.height / 2);
        final angle = _rng.nextDouble() * 2 * math.pi;
        final speed = 0.6 + _rng.nextDouble() * 1.2;
        velocity = Offset(math.cos(angle) * speed, math.sin(angle) * speed);
        break;
      case ParticleMode.stream:
        position = Offset(_rng.nextDouble() * size.width, size.height + 8);
        velocity = Offset(
          (_rng.nextDouble() - 0.5) * 0.4,
          -(0.6 + _rng.nextDouble() * 0.6),
        );
        break;
      case ParticleMode.ambient:
        position = Offset(
          _rng.nextDouble() * size.width,
          _rng.nextDouble() * size.height,
        );
        velocity = Offset(
          (_rng.nextDouble() - 0.5) * 0.2,
          (_rng.nextDouble() - 0.5) * 0.2,
        );
        break;
    }

    return _Particle(
      position: position,
      velocity: velocity,
      life: 0,
      size: baseSize,
      color: widget.color.withValues(
        alpha: 0.4 + _rng.nextDouble() * 0.6,
      ),
      shape: widget.shape,
      rotation: _rng.nextDouble() * 2 * math.pi,
      rotationSpeed: (_rng.nextDouble() - 0.5) * 0.1,
    );
  }

  @override
  void dispose() {
    _controller.removeListener(_tick);
    AnimationPool.disposeAll(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        _lastSize = constraints.biggest;
        return RepaintBoundary(
          child: CustomPaint(
            painter: _ParticlePainter(
              particles: _particles.take(widget.maxParticles).toList(),
            ),
            size: constraints.biggest,
          ),
        );
      },
    );
  }
}

class _ParticlePainter extends CustomPainter {
  _ParticlePainter({required this.particles});
  final List<_Particle> particles;

  @override
  void paint(Canvas canvas, Size size) {
    for (final p in particles) {
      final fade = (1 - p.life).clamp(0.0, 1.0);
      final paint = Paint()
        ..color = p.color.withValues(alpha: p.color.opacity * fade);
      canvas.save();
      canvas.translate(p.position.dx, p.position.dy);
      canvas.rotate(p.rotation);
      _drawShape(canvas, p.shape, p.size, paint);
      canvas.restore();
    }
  }

  void _drawShape(Canvas canvas, ParticleShape shape, double s, Paint paint) {
    switch (shape) {
      case ParticleShape.circle:
        canvas.drawCircle(Offset.zero, s / 2, paint);
        break;
      case ParticleShape.sparkle:
        final path = Path()
          ..moveTo(0, -s)
          ..lineTo(s * 0.3, -s * 0.3)
          ..lineTo(s, 0)
          ..lineTo(s * 0.3, s * 0.3)
          ..lineTo(0, s)
          ..lineTo(-s * 0.3, s * 0.3)
          ..lineTo(-s, 0)
          ..lineTo(-s * 0.3, -s * 0.3)
          ..close();
        canvas.drawPath(path, paint);
        break;
      case ParticleShape.star:
        final path = Path();
        const points = 5;
        for (var i = 0; i < points * 2; i++) {
          final r = i.isEven ? s / 2 : s / 4;
          final theta = i * math.pi / points - math.pi / 2;
          final x = r * math.cos(theta);
          final y = r * math.sin(theta);
          if (i == 0) {
            path.moveTo(x, y);
          } else {
            path.lineTo(x, y);
          }
        }
        path.close();
        canvas.drawPath(path, paint);
        break;
      case ParticleShape.rune:
        final path = Path()
          ..moveTo(0, -s / 2)
          ..lineTo(s / 2, 0)
          ..lineTo(0, s / 2)
          ..lineTo(-s / 2, 0)
          ..close();
        canvas.drawPath(path, paint);
        break;
      case ParticleShape.sword:
        // Mini flying-sword glyph oriented vertically.
        final path = Path()
          ..moveTo(0, -s / 2)
          ..lineTo(s * 0.2, s * 0.1)
          ..lineTo(s * 0.15, s * 0.4)
          ..lineTo(-s * 0.15, s * 0.4)
          ..lineTo(-s * 0.2, s * 0.1)
          ..close();
        canvas.drawPath(path, paint);
        // Guard stripe
        canvas.drawRect(
          Rect.fromCenter(center: Offset.zero, width: s * 0.5, height: s * 0.06),
          Paint()..color = paint.color,
        );
        break;
    }
  }

  @override
  bool shouldRepaint(covariant _ParticlePainter old) =>
      old.particles.length != particles.length || old.particles != particles;
}
