import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

/// Painter contract for every procedural icon in the visual layer.
///
/// We deliberately keep this as a plain Dart class (not a [CustomPainter]
/// subclass) so that:
///
/// 1. Unit tests can construct and inspect painters without a Flutter binding.
/// 2. The widget layer can wrap a single painter in a [CustomPainter] adapter
///    and pass it to [CustomPaint] — keeping the API stable even if we later
///    swap the rendering for Lottie / Rive.
abstract class CultivationPainter {
  CultivationPainter({
    required this.primaryColor,
    required this.secondaryColor,
    required this.progress,
    required this.level,
    this.brightness = Brightness.light,
  });

  /// Main stroke / fill color. Drives the dominant visual.
  final Color primaryColor;

  /// Background / shadow / accent color.
  final Color secondaryColor;

  /// Continuous animation phase in `[0, 1)`. Always increasing; widgets
  /// typically pass `controller.value` directly.
  final double progress;

  /// In-game level 1..10. Affects complexity (extra rings, extra glyphs).
  final int level;

  /// Brightness of the surface the painter renders onto. Used to lift or dim
  /// colors so WCAG AA contrast holds in dark mode.
  final Brightness brightness;

  /// Adapt [c] for the current [brightness]. In dark mode we brighten
  /// saturated primaries slightly so they don't drown.
  Color lift(Color c) {
    if (brightness == Brightness.light) return c;
    final hsl = HSLColor.fromColor(c);
    final lifted = hsl.withLightness((hsl.lightness + 0.12).clamp(0.0, 1.0));
    return lifted.toColor();
  }

  /// Draw the icon. Subclasses implement this.
  void paint(Canvas canvas, Size size);

  /// CustomPainter adapter: shouldRepaint returns true when any input that
  /// changes visual output differs.
  bool shouldRepaint(CultivationPainter old) {
    return old.primaryColor != primaryColor ||
        old.secondaryColor != secondaryColor ||
        old.progress != progress ||
        old.level != level ||
        old.brightness != brightness;
  }
}

// ---------------------------------------------------------------------------
// SkillIconPainter
// ---------------------------------------------------------------------------

/// Visualizes a cultivation "skill" (功法). Four archetypes map to the
/// existing `skill.category` strings: `attack`, `defense`, `support`, `speed`.
///
/// The complexity of the inner geometry is gated by [level]:
/// * `1..3`   — single ring, plain glyph
/// * `4..7`   — double ring (outer counter-rotates), accent dots
/// * `8..10`  — triple ring, brighter palette, glyph halo
class SkillIconPainter extends CultivationPainter {
  SkillIconPainter({
    required super.primaryColor,
    required super.secondaryColor,
    required super.progress,
    required super.level,
    super.brightness,
    required this.category,
  });

  final String category;

  @override
  void paint(Canvas canvas, Size size) {
    final c = Offset(size.width / 2, size.height / 2);
    final r = math.min(size.width, size.height) / 2;

    // Background plate — a soft gradient circle so the icon reads on
    // any card surface.
    final plate = Paint()
      ..shader = RadialGradient(
        colors: [
          lift(primaryColor).withValues(alpha: 0.22),
          lift(primaryColor).withValues(alpha: 0.0),
        ],
      ).createShader(Rect.fromCircle(center: c, radius: r));
    canvas.drawCircle(c, r, plate);

    final ringCount = level <= 3 ? 1 : (level <= 7 ? 2 : 3);
    final baseStroke = r * 0.06;

    for (var i = 0; i < ringCount; i++) {
      final dir = i.isEven ? 1.0 : -1.0;
      final angle = (progress * 2 * math.pi * dir) + (i * math.pi / 6);
      final ringRadius = r * (0.55 + i * 0.16);
      _drawRing(canvas, c, ringRadius, angle, baseStroke * (1 + i * 0.3));
    }

    switch (category) {
      case 'attack':
        _drawSword(canvas, c, r * 0.42);
        break;
      case 'defense':
        _drawShield(canvas, c, r * 0.42);
        break;
      case 'support':
        _drawLotus(canvas, c, r * 0.42);
        break;
      case 'speed':
        _drawSwirl(canvas, c, r * 0.42);
        break;
      default:
        _drawSword(canvas, c, r * 0.42);
    }

    if (level >= 8) {
      final halo = Paint()
        ..color = lift(primaryColor).withValues(alpha: 0.35)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 6);
      canvas.drawCircle(c, r * 0.2, halo);
    }
  }

  void _drawRing(Canvas canvas, Offset c, double radius, double angle, double stroke) {
    final paint = Paint()
      ..color = lift(primaryColor).withValues(alpha: 0.55)
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.round;

    final dotCount = 6;
    for (var i = 0; i < dotCount; i++) {
      final theta = angle + (i * 2 * math.pi / dotCount);
      final p = Offset(c.dx + radius * math.cos(theta), c.dy + radius * math.sin(theta));
      canvas.drawCircle(p, stroke * 0.9, paint..style = PaintingStyle.fill);
    }
  }

  void _drawSword(Canvas canvas, Offset c, double s) {
    // Blade path — pointed tip + widening shoulders.
    final blade = Path()
      ..moveTo(c.dx, c.dy - s * 1.05)            // tip
      ..lineTo(c.dx + s * 0.18, c.dy + s * 0.2)   // right shoulder
      ..lineTo(c.dx + s * 0.38, c.dy + s * 0.28)  // right ricasso
      ..lineTo(c.dx + s * 0.38, c.dy + s * 0.4)   // right handle-base
      ..lineTo(c.dx - s * 0.38, c.dy + s * 0.4)
      ..lineTo(c.dx - s * 0.38, c.dy + s * 0.28)
      ..lineTo(c.dx - s * 0.18, c.dy + s * 0.2)
      ..close();

    // Blade fill — vertical gradient (light tip → saturated mid → dark heel).
    canvas.drawPath(
      blade,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: <Color>[
            Colors.white.withValues(alpha: 0.95),
            lift(primaryColor),
            lift(primaryColor).withValues(alpha: 0.85),
          ],
        ).createShader(
          Rect.fromCenter(center: c, width: s * 0.8, height: s * 2.2),
        ),
    );
    // Blade edge stroke for crispness.
    canvas.drawPath(
      blade,
      Paint()
        ..color = lift(primaryColor).withValues(alpha: 0.85)
        ..style = PaintingStyle.stroke
        ..strokeWidth = s * 0.04,
    );

    // Blood groove (fuller) — central vertical slit.
    canvas.drawLine(
      Offset(c.dx, c.dy - s * 0.5),
      Offset(c.dx, c.dy + s * 0.15),
      Paint()
        ..color = Colors.white.withValues(alpha: 0.45)
        ..strokeWidth = s * 0.04
        ..strokeCap = StrokeCap.round,
    );
    // Specular highlight — left side of the blade.
    canvas.drawLine(
      Offset(c.dx - s * 0.1, c.dy - s * 0.7),
      Offset(c.dx - s * 0.1, c.dy + s * 0.15),
      Paint()
        ..color = Colors.white.withValues(alpha: 0.75)
        ..strokeWidth = s * 0.04
        ..strokeCap = StrokeCap.round,
    );

    // Cross-guard (横档).
    final guard = Rect.fromCenter(
      center: Offset(c.dx, c.dy + s * 0.4),
      width: s * 0.95,
      height: s * 0.14,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(guard, Radius.circular(s * 0.04)),
      Paint()..color = lift(secondaryColor),
    );

    // Handle wrapping — 4 vertical stripes for grip texture.
    final wrap = Paint()
      ..color = lift(secondaryColor).withValues(alpha: 0.6)
      ..strokeWidth = s * 0.04;
    for (var i = 0; i < 4; i++) {
      final x = c.dx - s * 0.18 + i * s * 0.12;
      canvas.drawLine(
        Offset(x, c.dy + s * 0.45),
        Offset(x, c.dy + s * 0.85),
        wrap,
      );
    }
    // Pommel (剑首圆盘).
    canvas.drawCircle(
      Offset(c.dx, c.dy + s * 0.9),
      s * 0.12,
      Paint()..color = lift(secondaryColor),
    );
    canvas.drawCircle(
      Offset(c.dx, c.dy + s * 0.9),
      s * 0.05,
      Paint()..color = Colors.white.withValues(alpha: 0.85),
    );

    // Glow core rune on the blade (level-gated).
    if (level >= 4) {
      final pulse = (math.sin(progress * 2 * math.pi) + 1) / 2;
      canvas.drawCircle(
        Offset(c.dx, c.dy - s * 0.3),
        s * 0.08 * (1 + pulse * 0.3),
        Paint()
          ..color = lift(secondaryColor).withValues(alpha: 0.5 + pulse * 0.3)
          ..maskFilter = MaskFilter.blur(BlurStyle.normal, s * 0.08),
      );
    }
  }

  void _drawShield(Canvas canvas, Offset c, double s) {
    // Shield silhouette — heater-style.
    final path = Path()
      ..moveTo(c.dx, c.dy - s)
      ..lineTo(c.dx + s * 0.85, c.dy - s * 0.55)
      ..lineTo(c.dx + s * 0.78, c.dy + s * 0.2)
      ..lineTo(c.dx, c.dy + s)
      ..lineTo(c.dx - s * 0.78, c.dy + s * 0.2)
      ..lineTo(c.dx - s * 0.85, c.dy - s * 0.55)
      ..close();
    canvas.drawPath(
      path,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: <Color>[
            lift(primaryColor).withValues(alpha: 0.95),
            lift(primaryColor),
            lift(primaryColor).withValues(alpha: 0.7),
          ],
        ).createShader(
          Rect.fromCenter(center: c, width: s * 1.7, height: s * 2),
        ),
    );
    // Outline.
    canvas.drawPath(
      path,
      Paint()
        ..color = lift(primaryColor).withValues(alpha: 0.85)
        ..style = PaintingStyle.stroke
        ..strokeWidth = s * 0.05,
    );

    // Inner concentric hexagon.
    canvas.save();
    canvas.translate(c.dx, c.dy);
    _drawHexagon(
      canvas,
      s * 0.6,
      Paint()
        ..color = lift(secondaryColor).withValues(alpha: 0.75)
        ..style = PaintingStyle.stroke
        ..strokeWidth = s * 0.05,
    );
    canvas.restore();

    // 6 rivets on the rim (small circles along the perimeter).
    final rivet = Paint()..color = lift(secondaryColor);
    for (var i = 0; i < 6; i++) {
      final theta = i * math.pi / 3 + math.pi / 6;
      final r = s * 0.85;
      canvas.drawCircle(
        Offset(c.dx + r * math.cos(theta), c.dy + r * math.sin(theta) * 0.95),
        s * 0.05,
        rivet,
      );
    }

    // Central cross-star (level-gated).
    if (level >= 4) {
      canvas.save();
      canvas.translate(c.dx, c.dy);
      final star = Path();
      const points = 4;
      for (var i = 0; i < points * 2; i++) {
        final r = i.isEven ? s * 0.22 : s * 0.08;
        final theta = i * math.pi / points - math.pi / 2;
        final x = r * math.cos(theta);
        final y = r * math.sin(theta);
        if (i == 0) {
          star.moveTo(x, y);
        } else {
          star.lineTo(x, y);
        }
      }
      star.close();
      canvas.drawPath(star, Paint()..color = Colors.white.withValues(alpha: 0.9));
      canvas.drawPath(
        star,
        Paint()
          ..color = lift(secondaryColor)
          ..style = PaintingStyle.stroke
          ..strokeWidth = s * 0.02,
      );
      canvas.restore();
    }
  }

  void _drawHexagon(Canvas canvas, double radius, Paint paint) {
    final path = Path();
    for (var i = 0; i < 6; i++) {
      final theta = math.pi / 6 + i * math.pi / 3;
      final x = radius * math.cos(theta);
      final y = radius * math.sin(theta);
      if (i == 0) {
        path.moveTo(x, y);
      } else {
        path.lineTo(x, y);
      }
    }
    path.close();
    canvas.drawPath(path, paint);
  }

  void _drawLotus(Canvas canvas, Offset c, double s) {
    final petalCount = level <= 3 ? 6 : (level <= 7 ? 8 : 12);

    // Outer ring of petals (faint, large).
    final outerPetal = Paint()..color = lift(primaryColor).withValues(alpha: 0.45);
    for (var i = 0; i < petalCount; i++) {
      final theta = i * 2 * math.pi / petalCount + progress * math.pi;
      canvas.save();
      canvas.translate(c.dx, c.dy);
      canvas.rotate(theta);
      canvas.drawOval(
        Rect.fromCenter(
          center: Offset(0, -s * 0.55),
          width: s * 0.28,
          height: s * 0.55,
        ),
        outerPetal,
      );
      canvas.restore();
    }

    // Inner ring of petals (saturated, smaller, counter-rotates).
    final innerPetal = Paint()..color = lift(primaryColor);
    final innerCount = petalCount ~/ 2;
    for (var i = 0; i < innerCount; i++) {
      final theta = i * 2 * math.pi / innerCount - progress * math.pi * 0.7;
      canvas.save();
      canvas.translate(c.dx, c.dy);
      canvas.rotate(theta);
      canvas.drawOval(
        Rect.fromCenter(
          center: Offset(0, -s * 0.35),
          width: s * 0.22,
          height: s * 0.42,
        ),
        innerPetal,
      );
      canvas.restore();
    }

    // Glowing core.
    final pulse = (math.sin(progress * 2 * math.pi) + 1) / 2;
    canvas.drawCircle(
      c,
      s * (0.18 + pulse * 0.04),
      Paint()
        ..color = Colors.white
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, s * 0.06),
    );
    canvas.drawCircle(c, s * 0.12, Paint()..color = Colors.white);
    canvas.drawCircle(c, s * 0.06, Paint()..color = lift(secondaryColor));
  }

  void _drawSwirl(Canvas canvas, Offset c, double s) {
    // Three layers of counter-rotating arcs with progressively tighter
    // radii and varying widths — gives a "wind tunnel" feel.
    final arcCount = level <= 3 ? 2 : (level <= 7 ? 4 : 6);

    // Outermost faint blur layer.
    final blur = Paint()
      ..color = lift(primaryColor).withValues(alpha: 0.25)
      ..style = PaintingStyle.stroke
      ..strokeWidth = s * 0.18
      ..strokeCap = StrokeCap.round
      ..maskFilter = MaskFilter.blur(BlurStyle.normal, s * 0.05);
    for (var i = 0; i < arcCount; i++) {
      final dir = i.isEven ? 1.0 : -1.0;
      final start = progress * 2 * math.pi * dir + i * math.pi / 4;
      canvas.drawArc(
        Rect.fromCircle(center: c, radius: s * (0.5 + i * 0.08)),
        start,
        math.pi * 0.55,
        false,
        blur,
      );
    }

    // Core stroke layer.
    final body = Paint()
      ..color = lift(primaryColor).withValues(alpha: 0.85)
      ..style = PaintingStyle.stroke
      ..strokeWidth = s * 0.08
      ..strokeCap = StrokeCap.round;
    for (var i = 0; i < arcCount; i++) {
      final dir = i.isEven ? 1.0 : -1.0;
      final start = progress * 2 * math.pi * dir + i * math.PI / 4;
      canvas.drawArc(
        Rect.fromCircle(center: c, radius: s * (0.5 + i * 0.08)),
        start,
        math.pi / 3,
        false,
        body,
      );
    }

    // Speed lines — small dashes radiating out from the swirl eye.
    final dash = Paint()
      ..color = Colors.white.withValues(alpha: 0.7)
      ..strokeWidth = s * 0.04
      ..strokeCap = StrokeCap.round;
    for (var i = 0; i < 8; i++) {
      final theta = i * math.pi / 4 + progress * math.pi * 2;
      canvas.drawLine(
        Offset(c.dx + s * 0.7 * math.cos(theta), c.dy + s * 0.7 * math.sin(theta)),
        Offset(c.dx + s * 0.9 * math.cos(theta), c.dy + s * 0.9 * math.sin(theta)),
        dash,
      );
    }

    // Central eye — bright pupil with glow.
    canvas.drawCircle(
      c,
      s * 0.18,
      Paint()
        ..color = lift(primaryColor)
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, s * 0.06),
    );
    canvas.drawCircle(c, s * 0.1, Paint()..color = lift(primaryColor));
    canvas.drawCircle(c, s * 0.04, Paint()..color = Colors.white);
  }
}

// ---------------------------------------------------------------------------
// PillIconPainter
// ---------------------------------------------------------------------------

/// Visualizes a cultivation "pill" (灵丹). Five effect types map to the
/// existing `pill.effectType` strings:
/// * `qi_double`         — golden orb with twin spiral
/// * `exercise_bonus`    — green orb with rising bars
/// * `sleep_bonus`       — indigo orb with crescent + stars
/// * `breakthrough_ease` — purple orb with concentric rings
/// * `tribulation_reduce`— red orb with jagged lightning
class PillIconPainter extends CultivationPainter {
  PillIconPainter({
    required super.primaryColor,
    required super.secondaryColor,
    required super.progress,
    required super.level,
    super.brightness,
    required this.effectType,
  });

  final String effectType;

  @override
  void paint(Canvas canvas, Size size) {
    final c = Offset(size.width / 2, size.height / 2);
    final r = math.min(size.width, size.height) / 2;

    // Outer breathing glow
    final glow = (math.sin(progress * 2 * math.pi) + 1) / 2; // 0..1
    final glowRadius = r * (0.95 + glow * 0.12);
    final glowPaint = Paint()
      ..color = lift(primaryColor).withValues(alpha: 0.18 + glow * 0.12)
      ..maskFilter = MaskFilter.blur(BlurStyle.normal, r * 0.18);
    canvas.drawCircle(c, glowRadius, glowPaint);

    // Main orb
    final orbPaint = Paint()
      ..shader = RadialGradient(
        center: const Alignment(-0.3, -0.3),
        radius: 0.95,
        colors: [
          Colors.white.withValues(alpha: 0.95),
          lift(primaryColor),
          lift(primaryColor).withValues(alpha: 0.85),
        ],
        stops: const [0.0, 0.45, 1.0],
      ).createShader(Rect.fromCircle(center: c, radius: r * 0.7));
    canvas.drawCircle(c, r * 0.7, orbPaint);

    // Inner pattern, rotating with progress
    canvas.save();
    canvas.translate(c.dx, c.dy);
    canvas.rotate(progress * 2 * math.pi);

    final stroke = Paint()
      ..color = Colors.white.withValues(alpha: 0.75)
      ..style = PaintingStyle.stroke
      ..strokeWidth = r * 0.05
      ..strokeCap = StrokeCap.round;

    switch (effectType) {
      case 'qi_double':
        _drawSpiral(canvas, r * 0.45, stroke, turns: 2);
        break;
      case 'exercise_bonus':
        _drawRisingBars(canvas, r * 0.45, stroke);
        break;
      case 'sleep_bonus':
        _drawCrescent(canvas, r * 0.45, stroke);
        break;
      case 'breakthrough_ease':
        _drawConcentric(canvas, r * 0.45, stroke);
        break;
      case 'tribulation_reduce':
        _drawLightning(canvas, r * 0.45, stroke);
        break;
      default:
        _drawSpiral(canvas, r * 0.45, stroke, turns: 1);
    }
    canvas.restore();

    // Specular highlight (always upright, not rotated)
    final highlight = Paint()
      ..color = Colors.white.withValues(alpha: 0.55);
    canvas.drawCircle(c.translate(-r * 0.25, -r * 0.3), r * 0.15, highlight);
  }

  void _drawSpiral(Canvas canvas, double radius, Paint p, {int turns = 2}) {
    final path = Path();
    const steps = 80;
    for (var i = 0; i <= steps; i++) {
      final t = i / steps;
      final angle = t * turns * 2 * math.pi;
      final r = radius * (0.15 + 0.85 * t);
      final x = r * math.cos(angle);
      final y = r * math.sin(angle);
      if (i == 0) {
        path.moveTo(x, y);
      } else {
        path.lineTo(x, y);
      }
    }
    canvas.drawPath(path, p);
  }

  void _drawRisingBars(Canvas canvas, double radius, Paint p) {
    const barCount = 5;
    for (var i = 0; i < barCount; i++) {
      final t = (i + 1) / barCount;
      final h = radius * (0.3 + 0.7 * t);
      final x = -radius + (2 * radius) * t;
      canvas.drawLine(Offset(x, radius * 0.5), Offset(x, radius * 0.5 - h), p);
    }
  }

  void _drawCrescent(Canvas canvas, double radius, Paint p) {
    final outer = Path()
      ..addArc(Rect.fromCircle(center: Offset.zero, radius: radius), math.pi / 4, math.pi);
    final inner = Path()
      ..addArc(
        Rect.fromCircle(center: Offset(radius * 0.25, 0), radius: radius * 0.85),
        math.pi / 4,
        math.pi,
      );
    final crescent = Path.combine(PathOperation.difference, outer, inner);
    canvas.drawPath(crescent, p);

    // Stars
    final star = Paint()..style = PaintingStyle.fill;
    star.color = p.color;
    for (final pos in [
      const Offset(-0.5, -0.5),
      const Offset(-0.7, 0.1),
      const Offset(-0.3, 0.5),
    ]) {
      canvas.drawCircle(pos * radius, radius * 0.06, star);
    }
  }

  void _drawConcentric(Canvas canvas, double radius, Paint p) {
    for (var i = 1; i <= 4; i++) {
      canvas.drawCircle(Offset.zero, radius * (i / 5), p..style = PaintingStyle.stroke);
    }
  }

  void _drawLightning(Canvas canvas, double radius, Paint p) {
    final path = Path()
      ..moveTo(0, -radius)
      ..lineTo(radius * 0.2, -radius * 0.2)
      ..lineTo(-radius * 0.15, radius * 0.1)
      ..lineTo(radius * 0.15, radius * 0.5)
      ..lineTo(-radius * 0.2, radius * 0.85);
    canvas.drawPath(path, p);
  }
}

// ---------------------------------------------------------------------------
// RealmEmblemPainter
// ---------------------------------------------------------------------------

/// 8-tier realm emblem (境界 emblem).
///
/// Each tier has a *distinct* Chinese-cultivation motif drawn procedurally.
/// Tier maps to canonical realms: 1 练气 → 8 大乘. Visual complexity grows
/// with tier, but more importantly every tier is recognizable on its own —
/// even without color, the shape of the central element tells you which
/// realm you're looking at (Plan 4 / T0.4 — extended).
///
/// | Tier | Realm | Motif           | Central element                            |
/// |------|-------|-----------------|--------------------------------------------|
/// | 1    | 练气  | 一粒微尘        | Pulsing dust mote                          |
/// | 2    | 筑基  | 阴阳初判        | Taiji (yin-yang S-curve with eyes)         |
/// | 3    | 金丹  | 八卦凝丹        | Golden orb + 8 trigram lines (bagua)       |
/// | 4    | 元婴  | 莲花生魂        | Lotus petals + soul silhouette             |
/// | 5    | 化神  | 五行化神        | Pentagram + wuxing element colors          |
/// | 6    | 炼虚  | 三花聚顶        | Wuxing star + 3 crown orbs (三花)          |
/// | 7    | 合体  | 六合归一        | Hexagram + pulsing energy core (六合)      |
/// | 8    | 大乘  | 十方圆明        | Buddha-eye + rotating decagonal halo       |
class RealmEmblemPainter extends CultivationPainter {
  RealmEmblemPainter({
    required super.primaryColor,
    required super.secondaryColor,
    required super.progress,
    required super.level,
    super.brightness,
    required this.tier,
  });

  final int tier;

  /// Wuxing (五行) element colors — wood/fire/earth/metal/water.
  /// Chosen for legibility on white card surfaces; brightness is lifted
  /// for dark mode by the [lift] helper.
  static const List<Color> _wuxingColors = <Color>[
    Color(0xFF2E7D32), // wood — green
    Color(0xFFD32F2F), // fire — red
    Color(0xFFFBC02D), // earth — yellow
    Color(0xFF757575), // metal — grey
    Color(0xFF1976D2), // water — blue
  ];

  @override
  void paint(Canvas canvas, Size size) {
    final c = Offset(size.width / 2, size.height / 2);
    final r = math.min(size.width, size.height) / 2;
    final t = tier.clamp(1, 8);

    // 1) Outer halo glow — intensity grows with tier.
    _drawHalo(canvas, c, r, tier: t);

    // 2) Concentric rune rings — count = tier, counter-rotating.
    _drawRuneRings(canvas, c, r, tier: t);

    // 3) Tier 7+ hexagram overlay (drawn ON TOP of rings, sized to extend
    //    beyond the outermost ring so its 6 points read as the tier-7
    //    signature feature).
    if (t >= 7) _drawHexagram(canvas, c, r * 0.92);

    // 4) Tier 8 rotating decagonal halo on top of everything except motif.
    if (t >= 8) _drawDecagonalHalo(canvas, c, r);

    // 5) Tier-specific central motif — the soul of the design.
    switch (t) {
      case 1:
        _drawMotifTier1(canvas, c, r);
        break;
      case 2:
        _drawMotifTier2(canvas, c, r);
        break;
      case 3:
        _drawMotifTier3(canvas, c, r);
        break;
      case 4:
        _drawMotifTier4(canvas, c, r);
        break;
      case 5:
        _drawMotifTier5(canvas, c, r);
        break;
      case 6:
        _drawMotifTier6(canvas, c, r);
        break;
      case 7:
        _drawMotifTier7(canvas, c, r);
        break;
      case 8:
        _drawMotifTier8(canvas, c, r);
        break;
    }

    // 6) Inner pulsing glow — always present, makes the emblem feel alive.
    _drawInnerGlow(canvas, c, r);
  }

  // -------------------------------------------------------------------------
  // Shared structure
  // -------------------------------------------------------------------------

  void _drawHalo(Canvas canvas, Offset c, double r, {required int tier}) {
    final alpha = 0.18 + (tier - 1) * 0.04;
    final blur = r * (0.25 - (tier - 1) * 0.015);
    canvas.drawCircle(
      c,
      r * 0.85,
      Paint()
        ..color = lift(primaryColor).withValues(alpha: alpha)
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, blur),
    );
  }

  void _drawInnerGlow(Canvas canvas, Offset c, double r) {
    final pulse = (math.sin(progress * 2 * math.pi) + 1) / 2;
    canvas.drawCircle(
      c,
      r * 0.18,
      Paint()
        ..color = lift(primaryColor)
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, r * 0.06),
    );
    canvas.drawCircle(
      c,
      r * 0.08,
      Paint()..color = Colors.white.withValues(alpha: 0.85 + 0.15 * pulse),
    );
  }

  void _drawRuneRings(Canvas canvas, Offset c, double r, {required int tier}) {
    final ringCount = tier.clamp(1, 8);
    final stroke = r * 0.04;
    final ringPaint = Paint()
      ..color = lift(primaryColor).withValues(alpha: 0.85)
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke;
    for (var i = 0; i < ringCount; i++) {
      final dir = i.isEven ? 1.0 : -1.0;
      final angle = progress * 2 * math.pi * dir;
      final radius = r * (0.3 + i * 0.085);
      _drawRotatedRuneRing(canvas, c, radius, angle, ringPaint);
    }
  }

  void _drawRotatedRuneRing(Canvas canvas, Offset c, double radius, double angle, Paint p) {
    canvas.drawCircle(c, radius, p);
    const glyphCount = 6;
    final glyph = Paint()..color = p.color;
    for (var i = 0; i < glyphCount; i++) {
      final theta = angle + i * 2 * math.pi / glyphCount;
      final x = c.dx + radius * math.cos(theta);
      final y = c.dy + radius * math.sin(theta);
      _drawRuneGlyph(canvas, Offset(x, y), radius * 0.06, glyph);
    }
  }

  void _drawRuneGlyph(Canvas canvas, Offset c, double s, Paint p) {
    final path = Path()
      ..moveTo(c.dx - s, c.dy)
      ..lineTo(c.dx, c.dy - s)
      ..lineTo(c.dx + s, c.dy)
      ..lineTo(c.dx, c.dy + s)
      ..close();
    canvas.drawPath(path, p);
  }

  // -------------------------------------------------------------------------
  // Tier 1: 一粒微尘 (Qi Refining — grain of dust)
  // -------------------------------------------------------------------------
  // The humblest motif. A single pulsing mote. No rings rotate; the
  // painter literally shows "one breath, one dot, one ring".
  void _drawMotifTier1(Canvas canvas, Offset c, double r) {
    final pulse = (math.sin(progress * 2 * math.pi) + 1) / 2;
    canvas.drawCircle(
      c,
      r * (0.1 + pulse * 0.04),
      Paint()..color = lift(primaryColor),
    );
  }

  // -------------------------------------------------------------------------
  // Tier 2: 阴阳初判 (Foundation — taiji yin/yang)
  // -------------------------------------------------------------------------
  // Classic taiji. Two interlocking half-discs separated by an S-curve,
  // each carrying an "eye" dot of the opposite color. Rotates slowly so
  // the user can see both halves.
  void _drawMotifTier2(Canvas canvas, Offset c, double r) {
    final s = r * 0.28;
    canvas.save();
    canvas.translate(c.dx, c.dy);
    canvas.rotate(progress * 2 * math.pi);

    // Clip everything inside the taiji disc.
    final clipPath = Path()..addOval(Rect.fromCircle(center: Offset.zero, radius: s));
    canvas.clipPath(clipPath);

    // Dark half on the right (yin).
    canvas.drawRect(
      Rect.fromLTWH(0, -s, s, s * 2),
      Paint()..color = lift(primaryColor),
    );
    // Light half on the left (yang).
    canvas.drawRect(
      Rect.fromLTWH(-s, -s, s, s * 2),
      Paint()..color = Colors.white,
    );

    // S-curve halves.
    canvas.drawCircle(
      Offset(0, -s * 0.5),
      s * 0.5,
      Paint()..color = lift(primaryColor),
    );
    canvas.drawCircle(
      Offset(0, s * 0.5),
      s * 0.5,
      Paint()..color = Colors.white,
    );

    canvas.restore();

    // Eyes.
    canvas.drawCircle(
      Offset(c.dx, c.dy - s * 0.5),
      s * 0.12,
      Paint()..color = Colors.white,
    );
    canvas.drawCircle(
      Offset(c.dx, c.dy + s * 0.5),
      s * 0.12,
      Paint()..color = lift(primaryColor),
    );
  }

  // -------------------------------------------------------------------------
  // Tier 3: 八卦凝丹 (Golden Core — bagua trigrams)
  // -------------------------------------------------------------------------
  // The central 金丹 is a radial-gradient orb; around it 8 trigram lines
  // are arranged in the canonical bagua order (乾☰ at N, going CW).
  void _drawMotifTier3(Canvas canvas, Offset c, double r) {
    // Golden core.
    final coreR = r * 0.18;
    canvas.drawCircle(
      c,
      coreR,
      Paint()
        ..shader = RadialGradient(
          center: const Alignment(-0.3, -0.3),
          radius: 0.95,
          colors: <Color>[
            Colors.white.withValues(alpha: 0.95),
            lift(secondaryColor),
            lift(secondaryColor).withValues(alpha: 0.85),
          ],
          stops: const <double>[0.0, 0.45, 1.0],
        ).createShader(Rect.fromCircle(center: c, radius: coreR)),
    );

    // 8 trigrams in canonical bagua order.
    const trigrams = <List<bool>>[
      <bool>[true, true, true],     // 乾 ☰ heaven
      <bool>[false, true, true],    // 兑 ☱ lake
      <bool>[true, false, true],    // 离 ☲ fire
      <bool>[true, true, false],    // 震 ☳ thunder
      <bool>[false, false, true],   // 巽 ☴ wind
      <bool>[true, false, false],   // 坎 ☵ water
      <bool>[false, true, false],   // 艮 ☶ mountain
      <bool>[false, false, false],  // 坤 ☷ earth
    ];

    final trigramRadius = r * 0.32;
    canvas.save();
    canvas.translate(c.dx, c.dy);
    canvas.rotate(progress * math.pi * 0.3);

    for (var i = 0; i < 8; i++) {
      final theta = -math.pi / 2 + i * math.pi / 4;
      final pos = Offset(
        trigramRadius * math.cos(theta),
        trigramRadius * math.sin(theta),
      );
      _drawTrigram(canvas, pos, r * 0.04, trigrams[i]);
    }
    canvas.restore();
  }

  void _drawTrigram(Canvas canvas, Offset c, double s, List<bool> lines) {
    final paint = Paint()
      ..color = lift(primaryColor)
      ..strokeWidth = s * 0.18
      ..strokeCap = StrokeCap.round;
    final totalH = s * 2.4;
    final lineSpacing = totalH / (lines.length - 1);
    for (var i = 0; i < lines.length; i++) {
      final y = c.dy - s * 1.2 + i * lineSpacing;
      if (lines[i]) {
        canvas.drawLine(Offset(c.dx - s, y), Offset(c.dx + s, y), paint);
      } else {
        // Broken line.
        final gap = s * 0.3;
        canvas.drawLine(Offset(c.dx - s, y), Offset(c.dx - gap, y), paint);
        canvas.drawLine(Offset(c.dx + gap, y), Offset(c.dx + s, y), paint);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Tier 4: 莲花生魂 (Nascent Soul — lotus + soul silhouette)
  // -------------------------------------------------------------------------
  // Eight lotus petals around a stylized S-curve soul figure. The petals
  // counter-rotate against the soul, evoking a figure rising from a flower.
  void _drawMotifTier4(Canvas canvas, Offset c, double r) {
    final lotusR = r * 0.28;
    final petalPaint = Paint()
      ..color = lift(primaryColor).withValues(alpha: 0.85);
    const petalCount = 8;
    for (var i = 0; i < petalCount; i++) {
      final theta = i * 2 * math.pi / petalCount + progress * math.pi * 0.4;
      canvas.save();
      canvas.translate(c.dx, c.dy);
      canvas.rotate(theta);
      canvas.drawOval(
        Rect.fromCenter(
          center: Offset(lotusR * 0.7, 0),
          width: lotusR * 0.5,
          height: lotusR * 1.1,
        ),
        petalPaint,
      );
      canvas.restore();
    }
    _drawSoulFigure(canvas, c, r * 0.18);
  }

  void _drawSoulFigure(Canvas canvas, Offset c, double s) {
    final stroke = Paint()
      ..color = Colors.white.withValues(alpha: 0.95)
      ..style = PaintingStyle.stroke
      ..strokeWidth = s * 0.2
      ..strokeCap = StrokeJoin.round
      ..strokeCap = StrokeCap.round;
    final path = Path()
      ..moveTo(c.dx, c.dy + s * 0.8)
      ..quadraticBezierTo(c.dx - s * 0.6, c.dy + s * 0.2, c.dx, c.dy)
      ..quadraticBezierTo(c.dx + s * 0.6, c.dy - s * 0.2, c.dx, c.dy - s * 0.8);
    canvas.drawPath(path, stroke);
    canvas.drawCircle(
      Offset(c.dx, c.dy - s * 0.95),
      s * 0.22,
      Paint()..color = Colors.white,
    );
  }

  // -------------------------------------------------------------------------
  // Tier 5: 五行化神 (Spirit Transformation — wuxing pentagram)
  // -------------------------------------------------------------------------
  // A 5-pointed star traced in primary color with 5 element dots at the
  // points. Counter-clockwise arcs connect the points in the canonical
  // wuxing generation cycle (木→火→土→金→水).
  void _drawMotifTier5(Canvas canvas, Offset c, double r) {
    final starR = r * 0.28;
    final starPaint = Paint()
      ..color = lift(primaryColor)
      ..style = PaintingStyle.stroke
      ..strokeWidth = r * 0.025
      ..strokeJoin = StrokeJoin.round
      ..strokeCap = StrokeCap.round;

    // Star outline (5 points, drawn with 36° angular steps).
    final starPath = Path();
    for (var i = 0; i < 5; i++) {
      final theta = -math.pi / 2 + i * 2 * math.pi * 2 / 5;
      final x = c.dx + starR * math.cos(theta);
      final y = c.dy + starR * math.sin(theta);
      if (i == 0) {
        starPath.moveTo(x, y);
      } else {
        starPath.lineTo(x, y);
      }
    }
    starPath.close();
    canvas.drawPath(starPath, starPaint);

    // Element dots.
    for (var i = 0; i < 5; i++) {
      final theta = -math.pi / 2 + i * 2 * math.pi * 2 / 5;
      final x = c.dx + starR * math.cos(theta);
      final y = c.dy + starR * math.sin(theta);
      canvas.drawCircle(
        Offset(x, y),
        r * 0.04,
        Paint()..color = _wuxingColors[i],
      );
    }

    // Wuxing cycle arcs.
    final cyclePaint = Paint()
      ..color = lift(primaryColor).withValues(alpha: 0.45)
      ..style = PaintingStyle.stroke
      ..strokeWidth = r * 0.012
      ..strokeCap = StrokeCap.round;
    final arcR = starR * 0.85;
    final arcRect = Rect.fromCircle(center: c, radius: arcR);
    for (var i = 0; i < 5; i++) {
      final t1 = -math.pi / 2 + i * 2 * math.pi * 2 / 5;
      final t2 = -math.pi / 2 + ((i + 1) % 5) * 2 * math.pi * 2 / 5;
      canvas.drawArc(
        arcRect,
        t1 + math.pi / 10,
        (t2 - t1) - math.pi / 5,
        false,
        cyclePaint,
      );
    }

    // Central diamond rune.
    final diamondR = r * 0.06;
    final diamondPath = Path()
      ..moveTo(c.dx, c.dy - diamondR)
      ..lineTo(c.dx + diamondR, c.dy)
      ..lineTo(c.dx, c.dy + diamondR)
      ..lineTo(c.dx - diamondR, c.dy)
      ..close();
    canvas.drawPath(diamondPath, Paint()..color = Colors.white);
  }

  // -------------------------------------------------------------------------
  // Tier 6: 三花聚顶 (Void Refinement — three flowers at the crown)
  // -------------------------------------------------------------------------
  // Inherits the wuxing star from tier 5 at slightly reduced scale, then
  // adds three glowing orbs above the center (the "三花"). Tethers connect
  // the flowers to the center to suggest energy being gathered.
  void _drawMotifTier6(Canvas canvas, Offset c, double r) {
    canvas.save();
    canvas.translate(c.dx, c.dy);
    canvas.scale(0.95);
    canvas.translate(-c.dx, -c.dy);
    _drawMotifTier5(canvas, c, r);
    canvas.restore();

    final flowerR = r * 0.05;
    final flowerPaint = Paint()..color = lift(secondaryColor);
    final flowerGlow = Paint()
      ..color = lift(secondaryColor).withValues(alpha: 0.4)
      ..maskFilter = MaskFilter.blur(BlurStyle.normal, r * 0.04);
    final pulse = (math.sin(progress * 2 * math.pi) + 1) / 2;

    final positions = <Offset>[
      Offset(c.dx - r * 0.18, c.dy - r * 0.36),
      Offset(c.dx, c.dy - r * 0.42),
      Offset(c.dx + r * 0.18, c.dy - r * 0.36),
    ];
    for (final p in positions) {
      canvas.drawCircle(p, flowerR * (1.4 + pulse * 0.3), flowerGlow);
      canvas.drawCircle(p, flowerR, flowerPaint);
      canvas.drawCircle(p, flowerR * 0.4, Paint()..color = Colors.white);
    }

    // Connecting lines.
    final linePaint = Paint()
      ..color = lift(primaryColor).withValues(alpha: 0.3)
      ..strokeWidth = r * 0.008;
    for (final p in positions) {
      canvas.drawLine(p, c, linePaint);
    }
  }

  // -------------------------------------------------------------------------
  // Tier 7: 六合归一 (Unity — six directions, hexagram)
  // -------------------------------------------------------------------------
  // A pulsing energy core sits at the center; the wuxing star fades in
  // behind it at reduced scale. The hexagram (六芒星, two overlapping
  // triangles) is drawn in the main paint() flow on top of the rune
  // rings, so the motif reads as: hexagram frame → pulsing core → wuxing
  // star inside.
  void _drawMotifTier7(Canvas canvas, Offset c, double r) {
    // Wuxing star at reduced scale.
    canvas.save();
    canvas.translate(c.dx, c.dy);
    canvas.scale(0.75);
    canvas.translate(-c.dx, -c.dy);
    _drawMotifTier5(canvas, c, r);
    canvas.restore();

    // Pulsing core.
    final pulse = (math.sin(progress * 2 * math.pi) + 1) / 2;
    final coreR = r * (0.16 + pulse * 0.04);
    canvas.drawCircle(
      c,
      coreR,
      Paint()
        ..color = Colors.white.withValues(alpha: 0.7 + pulse * 0.3)
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, r * 0.06),
    );
    canvas.drawCircle(c, coreR * 0.5, Paint()..color = lift(primaryColor));
  }

  void _drawHexagram(Canvas canvas, Offset c, double r) {
    canvas.save();
    canvas.translate(c.dx, c.dy);
    canvas.rotate(progress * math.pi * 0.5);

    final hexR = r;
    final paint = Paint()
      ..color = lift(primaryColor).withValues(alpha: 0.55)
      ..style = PaintingStyle.stroke
      ..strokeWidth = r * 0.045
      ..strokeJoin = StrokeJoin.round;

    _drawTriangle(canvas, hexR, 0, paint);
    _drawTriangle(canvas, hexR, math.pi, paint);

    canvas.restore();
  }

  void _drawTriangle(Canvas canvas, double r, double rotation, Paint paint) {
    final path = Path();
    for (var i = 0; i < 3; i++) {
      final theta = rotation + i * 2 * math.pi / 3 - math.pi / 2;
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
  }

  // -------------------------------------------------------------------------
  // Tier 8: 十方圆明 (Mahayana — ten directions enlightenment)
  // -------------------------------------------------------------------------
  // The most elaborate motif: a "Buddha eye" (vertical lens shape) sits at
  // the center with an iris and pupil. A rotating decagonal (十方) halo
  // frames the entire emblem.
  void _drawMotifTier8(Canvas canvas, Offset c, double r) {
    final eyeW = r * 0.36;
    final eyeH = r * 0.24;

    canvas.save();
    canvas.translate(c.dx, c.dy);

    // Eye outline (vertical lens shape).
    final eyePath = Path()
      ..moveTo(0, -eyeH)
      ..quadraticBezierTo(eyeW * 0.6, 0, 0, eyeH)
      ..quadraticBezierTo(-eyeW * 0.6, 0, 0, -eyeH)
      ..close();
    canvas.drawPath(
      eyePath,
      Paint()
        ..color = Colors.white.withValues(alpha: 0.95)
        ..style = PaintingStyle.stroke
        ..strokeWidth = r * 0.025
        ..strokeJoin = StrokeJoin.round,
    );

    // Iris.
    final irisR = r * 0.1;
    canvas.drawCircle(Offset.zero, irisR, Paint()..color = lift(primaryColor));
    // Pupil.
    canvas.drawCircle(
      Offset.zero,
      irisR * 0.5,
      Paint()..color = Colors.black.withValues(alpha: 0.8),
    );

    canvas.restore();

    // Soft pulsing glow.
    final pulse = (math.sin(progress * 2 * math.pi) + 1) / 2;
    canvas.drawCircle(
      c,
      r * (0.32 + pulse * 0.04),
      Paint()
        ..color = lift(primaryColor).withValues(alpha: 0.25 + pulse * 0.2)
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, r * 0.08),
    );
  }

  void _drawDecagonalHalo(Canvas canvas, Offset c, double r) {
    canvas.save();
    canvas.translate(c.dx, c.dy);
    canvas.rotate(-progress * 2 * math.pi);

    final haloR = r * 0.95;
    final path = Path();
    const sides = 10;
    for (var i = 0; i <= sides; i++) {
      final theta = i * 2 * math.pi / sides - math.pi / 2;
      final x = haloR * math.cos(theta);
      final y = haloR * math.sin(theta);
      if (i == 0) {
        path.moveTo(x, y);
      } else {
        path.lineTo(x, y);
      }
    }
    canvas.drawPath(
      path,
      Paint()
        ..color = lift(primaryColor).withValues(alpha: 0.5)
        ..style = PaintingStyle.stroke
        ..strokeWidth = r * 0.02
        ..strokeJoin = StrokeJoin.round,
    );

    canvas.restore();
  }
}

// ---------------------------------------------------------------------------
// PainterAdapter — bridges CultivationPainter to CustomPainter.
// ---------------------------------------------------------------------------

/// Thin [CustomPainter] wrapper around any [CultivationPainter] so it can be
/// plugged into a [CustomPaint] widget.
class PainterAdapter extends CustomPainter {
  PainterAdapter(this.painter);
  final CultivationPainter painter;

  @override
  void paint(Canvas canvas, Size size) => painter.paint(canvas, size);

  @override
  bool shouldRepaint(covariant PainterAdapter old) =>
      old.painter.shouldRepaint(painter);
}

// ---------------------------------------------------------------------------
// CoinPainter — currency icon (铜钱 / 灵石)
// ---------------------------------------------------------------------------

/// Currency glyph. Two visual modes:
///   * `coin`        — square-holed bronze coin (方孔铜钱), tan + dark brown
///   * `spiritStone` — translucent gem (灵石), cyan + violet with inner glow
///
/// Subtypes differ only in palette + silhouette. Both use a soft outer
/// halo + central motif that rotates with [progress].
class CoinPainter extends CultivationPainter {
  CoinPainter({
    required super.primaryColor,
    required super.secondaryColor,
    required super.progress,
    required super.level,
    super.brightness,
    required this.subType,
  });

  /// `coin` (default) | `spiritStone`.
  final String subType;

  @override
  void paint(Canvas canvas, Size size) {
    final c = Offset(size.width / 2, size.height / 2);
    final r = math.min(size.width, size.height) / 2;

    // Outer breathing halo.
    final pulse = (math.sin(progress * 2 * math.pi) + 1) / 2;
    canvas.drawCircle(
      c,
      r * (0.92 + pulse * 0.08),
      Paint()
        ..color = lift(primaryColor).withValues(alpha: 0.18 + pulse * 0.1)
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, r * 0.16),
    );

    if (subType == 'spiritStone') {
      _drawSpiritStone(canvas, c, r);
    } else {
      _drawCoin(canvas, c, r);
    }
  }

  void _drawCoin(Canvas canvas, Offset c, double r) {
    final bodyR = r * 0.72;
    // Coin body — outer ring.
    canvas.drawCircle(
      c,
      bodyR,
      Paint()
        ..color = lift(primaryColor)
        ..style = PaintingStyle.fill,
    );
    // Inner ring (darker for depth).
    canvas.drawCircle(
      c,
      bodyR * 0.92,
      Paint()
        ..color = lift(secondaryColor).withValues(alpha: 0.55)
        ..style = PaintingStyle.fill,
    );
    // Square hole at center (方孔).
    final hole = r * 0.16;
    canvas.drawRect(
      Rect.fromCenter(center: c, width: hole, height: hole),
      Paint()..color = Colors.white.withValues(alpha: 0.95),
    );
    // Specular highlight on upper-left.
    canvas.drawCircle(
      Offset(c.dx - r * 0.25, c.dy - r * 0.3),
      r * 0.18,
      Paint()
        ..color = Colors.white.withValues(alpha: 0.35)
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, r * 0.06),
    );
    // Edge notch (4 directions) — outer detail.
    final notch = Paint()..color = lift(secondaryColor).withValues(alpha: 0.7);
    for (var i = 0; i < 4; i++) {
      final theta = i * math.pi / 2;
      canvas.drawCircle(
        Offset(c.dx + bodyR * 0.78 * math.cos(theta),
            c.dy + bodyR * 0.78 * math.sin(theta)),
        r * 0.06,
        notch,
      );
    }
  }

  void _drawSpiritStone(Canvas canvas, Offset c, double r) {
    // Faceted gem — rotated octagon for crystal feel.
    canvas.save();
    canvas.translate(c.dx, c.dy);
    canvas.rotate(progress * 2 * math.pi * 0.3);

    final gem = Path();
    const sides = 8;
    final gemR = r * 0.7;
    for (var i = 0; i <= sides; i++) {
      final theta = i * 2 * math.pi / sides - math.pi / 2;
      final x = gemR * math.cos(theta);
      final y = gemR * math.sin(theta);
      if (i == 0) {
        gem.moveTo(x, y);
      } else {
        gem.lineTo(x, y);
      }
    }
    gem.close();
    // Main gem fill with radial gradient.
    canvas.drawPath(
      gem,
      Paint()
        ..shader = RadialGradient(
          center: const Alignment(-0.3, -0.3),
          radius: 0.95,
          colors: <Color>[
            Colors.white.withValues(alpha: 0.95),
            lift(primaryColor),
            lift(secondaryColor),
          ],
          stops: const <double>[0.0, 0.4, 1.0],
        ).createShader(Rect.fromCircle(center: Offset.zero, radius: gemR)),
    );

    // Facet lines — splits the gem into 8 triangular planes.
    final facet = Paint()
      ..color = Colors.white.withValues(alpha: 0.4)
      ..strokeWidth = r * 0.025;
    for (var i = 0; i < sides; i++) {
      final theta = i * 2 * math.pi / sides - math.pi / 2;
      canvas.drawLine(Offset.zero, Offset(gemR * math.cos(theta), gemR * math.sin(theta)), facet);
    }

    canvas.restore();

    // Inner sparkle dot (rotates opposite).
    canvas.drawCircle(
      Offset(c.dx + r * 0.18 * math.cos(-progress * 2 * math.pi),
          c.dy + r * 0.18 * math.sin(-progress * 2 * math.pi)),
      r * 0.1,
      Paint()..color = Colors.white.withValues(alpha: 0.85),
    );
  }
}

// ---------------------------------------------------------------------------
// SectBadgePainter — sect emblems (宗门 emblem)
// ---------------------------------------------------------------------------

/// Sect emblem (宗门徽章). Five design archetypes keyed by [archetype]:
///
///   * `mountain`  — layered mountain peaks (宗门 — 仙山)
///   * `pagoda`    — multi-tier pagoda silhouette (佛宗)
///   * `sword`     — crossed swords with rising flame (剑宗)
///   * `scroll`    — unfurled scroll with seal (符宗)
///   * `cauldron`  — three-legged ding cauldron (丹宗)
///
/// Each design is distinct on shape alone so users can recognize their own
/// sect at a glance, even in monochrome.
class SectBadgePainter extends CultivationPainter {
  SectBadgePainter({
    required super.primaryColor,
    required super.secondaryColor,
    required super.progress,
    required super.level,
    super.brightness,
    required this.archetype,
  });

  final String archetype;

  @override
  void paint(Canvas canvas, Size size) {
    final c = Offset(size.width / 2, size.height / 2);
    final r = math.min(size.width, size.height) / 2;

    // Outer ring (static).
    canvas.drawCircle(
      c,
      r * 0.92,
      Paint()
        ..color = lift(primaryColor)
        ..style = PaintingStyle.stroke
        ..strokeWidth = r * 0.04,
    );
    // Inner ring (counter-rotates via progress).
    canvas.save();
    canvas.translate(c.dx, c.dy);
    canvas.rotate(progress * 2 * math.pi);
    final innerRing = Path();
    innerRing.addOval(Rect.fromCircle(center: Offset.zero, radius: r * 0.78));
    innerRing.addOval(Rect.fromCircle(center: Offset.zero, radius: r * 0.74));
    canvas.drawPath(
      innerRing,
      Paint()
        ..color = lift(primaryColor).withValues(alpha: 0.55)
        ..style = PaintingStyle.stroke
        ..strokeWidth = r * 0.02,
    );
    canvas.restore();

    // 8 cardinal tick marks on outer ring.
    final tick = Paint()
      ..color = lift(primaryColor).withValues(alpha: 0.6)
      ..strokeWidth = r * 0.025
      ..strokeCap = StrokeCap.round;
    for (var i = 0; i < 8; i++) {
      final theta = i * math.pi / 4;
      canvas.drawLine(
        Offset(c.dx + r * 0.78 * math.cos(theta), c.dy + r * 0.78 * math.sin(theta)),
        Offset(c.dx + r * 0.88 * math.cos(theta), c.dy + r * 0.88 * math.sin(theta)),
        tick,
      );
    }

    // Archetype-specific center motif.
    final motifR = r * 0.62;
    canvas.save();
    canvas.translate(c.dx, c.dy);
    switch (archetype) {
      case 'pagoda':
        _drawPagoda(canvas, motifR);
        break;
      case 'sword':
        _drawCrossedSwords(canvas, motifR);
        break;
      case 'scroll':
        _drawScroll(canvas, motifR);
        break;
      case 'cauldron':
        _drawCauldron(canvas, motifR);
        break;
      case 'mountain':
      default:
        _drawMountains(canvas, motifR);
    }
    canvas.restore();
  }

  void _drawMountains(Canvas canvas, double r) {
    // Back mountain (lighter).
    final back = Path()
      ..moveTo(-r, r * 0.6)
      ..lineTo(-r * 0.3, -r * 0.4)
      ..lineTo(r * 0.2, r * 0.4)
      ..lineTo(r, r * 0.6)
      ..close();
    canvas.drawPath(
      back,
      Paint()..color = lift(secondaryColor).withValues(alpha: 0.7),
    );
    // Front mountain (darker, taller).
    final front = Path()
      ..moveTo(-r * 0.55, r * 0.65)
      ..lineTo(r * 0.05, -r * 0.85)
      ..lineTo(r * 0.55, r * 0.65)
      ..close();
    canvas.drawPath(front, Paint()..color = lift(primaryColor));
    // Snow cap on front mountain.
    final cap = Path()
      ..moveTo(r * 0.05, -r * 0.85)
      ..lineTo(-r * 0.1, -r * 0.55)
      ..lineTo(r * 0.2, -r * 0.55)
      ..close();
    canvas.drawPath(cap, Paint()..color = Colors.white.withValues(alpha: 0.85));
  }

  void _drawPagoda(Canvas canvas, double r) {
    // 5-tier pagoda, each tier smaller as it rises.
    final tiers = 5;
    for (var i = 0; i < tiers; i++) {
      final t = i / (tiers - 1);
      final tierR = r * (0.5 - t * 0.32);
      final tierH = r * 0.18;
      final y = r * 0.7 - i * r * 0.32;
      // Tier body (trapezoid-ish via rect).
      canvas.drawRect(
        Rect.fromCenter(center: Offset(0, y), width: tierR * 2, height: tierH),
        Paint()..color = lift(primaryColor),
      );
      // Roof above (wider triangle).
      final roof = Path()
        ..moveTo(-tierR * 1.2, y - tierH * 0.5)
        ..lineTo(0, y - tierH * 1.2)
        ..lineTo(tierR * 1.2, y - tierH * 0.5)
        ..close();
      canvas.drawPath(roof, Paint()..color = lift(secondaryColor));
    }
    // Spire at top.
    canvas.drawLine(
      Offset(0, -r * 0.9),
      Offset(0, -r * 0.55),
      Paint()
        ..color = lift(primaryColor)
        ..strokeWidth = r * 0.04
        ..strokeCap = StrokeCap.round,
    );
    canvas.drawCircle(Offset(0, -r * 0.92), r * 0.04, Paint()..color = lift(secondaryColor));
  }

  void _drawCrossedSwords(Canvas canvas, double r) {
    final swordPaint = Paint()..color = lift(primaryColor);
    void sword(double angle) {
      canvas.save();
      canvas.rotate(angle);
      // Blade.
      canvas.drawRect(
        Rect.fromLTWH(-r * 0.05, -r * 0.85, r * 0.1, r * 1.1),
        swordPaint,
      );
      // Guard.
      canvas.drawRect(
        Rect.fromCenter(center: Offset(0, r * 0.25), width: r * 0.55, height: r * 0.06),
        Paint()..color = lift(secondaryColor),
      );
      // Handle.
      canvas.drawRect(
        Rect.fromCenter(center: Offset(0, r * 0.55), width: r * 0.12, height: r * 0.4),
        Paint()..color = lift(secondaryColor),
      );
      canvas.restore();
    }
    sword(math.pi / 6);
    sword(-math.pi / 6);

    // Rising flame between sword tips.
    final flame = Path()
      ..moveTo(0, -r * 0.85)
      ..quadraticBezierTo(r * 0.3, -r * 0.4, r * 0.15, -r * 0.1)
      ..quadraticBezierTo(r * 0.05, r * 0.05, 0, r * 0.05)
      ..quadraticBezierTo(-r * 0.05, r * 0.05, -r * 0.15, -r * 0.1)
      ..quadraticBezierTo(-r * 0.3, -r * 0.4, 0, -r * 0.85)
      ..close();
    canvas.drawPath(
      flame,
      Paint()
        ..color = Colors.orange.withValues(alpha: 0.85)
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, r * 0.04),
    );
  }

  void _drawScroll(Canvas canvas, double r) {
    // Scroll body (rounded rect).
    final body = Rect.fromCenter(center: Offset.zero, width: r * 1.2, height: r * 1.4);
    canvas.drawRRect(
      RRect.fromRectAndRadius(body, Radius.circular(r * 0.1)),
      Paint()..color = lift(primaryColor).withValues(alpha: 0.9),
    );
    // Roll ends (top + bottom).
    canvas.drawRect(
      Rect.fromCenter(center: Offset(0, -r * 0.75), width: r * 1.4, height: r * 0.2),
      Paint()..color = lift(secondaryColor),
    );
    canvas.drawRect(
      Rect.fromCenter(center: Offset(0, r * 0.75), width: r * 1.4, height: r * 0.2),
      Paint()..color = lift(secondaryColor),
    );
    // Inscription lines (3 horizontal).
    final line = Paint()
      ..color = lift(secondaryColor).withValues(alpha: 0.6)
      ..strokeWidth = r * 0.04
      ..strokeCap = StrokeCap.round;
    for (var i = -1; i <= 1; i++) {
      canvas.drawLine(
        Offset(-r * 0.4, i * r * 0.25),
        Offset(r * 0.4, i * r * 0.25),
        line,
      );
    }
    // Red seal square in lower-right corner.
    final sealSize = r * 0.22;
    canvas.drawRect(
      Rect.fromCenter(center: Offset(r * 0.32, r * 0.32), width: sealSize, height: sealSize),
      Paint()..color = Colors.redAccent,
    );
    canvas.drawRect(
      Rect.fromCenter(center: Offset(r * 0.32, r * 0.32), width: sealSize * 0.5, height: sealSize * 0.5),
      Paint()..color = Colors.white,
    );
  }

  void _drawCauldron(Canvas canvas, double r) {
    // Cauldron body (trapezoid).
    final body = Path()
      ..moveTo(-r * 0.7, r * 0.05)
      ..lineTo(-r * 0.55, r * 0.55)
      ..lineTo(r * 0.55, r * 0.55)
      ..lineTo(r * 0.7, r * 0.05)
      ..close();
    canvas.drawPath(body, Paint()..color = lift(primaryColor));
    // Rim (top oval).
    canvas.drawOval(
      Rect.fromCenter(center: Offset(0, r * 0.05), width: r * 1.4, height: r * 0.3),
      Paint()..color = lift(secondaryColor),
    );
    // Three legs.
    final legPaint = Paint()..color = lift(secondaryColor);
    canvas.drawRect(
      Rect.fromCenter(center: Offset(-r * 0.4, r * 0.75), width: r * 0.1, height: r * 0.4),
      legPaint,
    );
    canvas.drawRect(
      Rect.fromCenter(center: Offset(0, r * 0.8), width: r * 0.1, height: r * 0.5),
      legPaint,
    );
    canvas.drawRect(
      Rect.fromCenter(center: Offset(r * 0.4, r * 0.75), width: r * 0.1, height: r * 0.4),
      legPaint,
    );
    // Steam wisps rising.
    final steam = Paint()
      ..color = Colors.white.withValues(alpha: 0.7)
      ..style = PaintingStyle.stroke
      ..strokeWidth = r * 0.04
      ..strokeCap = StrokeCap.round;
    for (var i = -1; i <= 1; i++) {
      final x = i * r * 0.35;
      final path = Path()
        ..moveTo(x, -r * 0.2)
        ..quadraticBezierTo(x + r * 0.15, -r * 0.5, x - r * 0.1, -r * 0.85);
      canvas.drawPath(path, steam);
    }
  }
}

// ---------------------------------------------------------------------------
// EffectRingPainter — generic concentric expanding ring burst
// ---------------------------------------------------------------------------

/// Concentric rings bursting outward from a single point. Used by
/// `LevelUpOverlay` and as a general "something happened" highlight. The
/// painter is driven entirely by [progress] in [0..1] and reaches its
/// final state (faded out) at progress = 1.
class EffectRingPainter extends CultivationPainter {
  EffectRingPainter({
    required super.primaryColor,
    required super.secondaryColor,
    required super.progress,
    required super.level,
    super.brightness,
    this.ringCount = 4,
    this.maxRadiusFraction = 0.95,
  });

  final int ringCount;
  final double maxRadiusFraction;

  @override
  void paint(Canvas canvas, Size size) {
    final c = Offset(size.width / 2, size.height / 2);
    final maxR = math.min(size.width, size.height) / 2 * maxRadiusFraction;

    for (var i = 0; i < ringCount; i++) {
      // Stagger rings slightly so they spread instead of moving together.
      final ringProgress = (progress - i * 0.08).clamp(0.0, 1.0);
      if (ringProgress <= 0) continue;
      final radius = maxR * Curves.easeOutCubic.transform(ringProgress);
      final alpha = (1 - ringProgress).clamp(0.0, 1.0);
      canvas.drawCircle(
        c,
        radius,
        Paint()
          ..color = lift(i.isEven ? primaryColor : secondaryColor)
              .withValues(alpha: 0.85 * alpha)
          ..style = PaintingStyle.stroke
          ..strokeWidth = (2 + i * 0.8) * (1 - ringProgress * 0.4)
          ..strokeCap = StrokeCap.round,
      );
    }
  }
}

// ---------------------------------------------------------------------------
// Palette helpers — map domain strings to color triples.
// ---------------------------------------------------------------------------

/// Returns `(primary, secondary)` for a given skill category, drawing from
/// the project's [AppTheme] palette.
({Color primary, Color secondary}) skillPalette(String category) {
  switch (category) {
    case 'attack':
      return (primary: AppTheme.realmColor, secondary: Colors.redAccent);
    case 'defense':
      return (primary: Colors.blue, secondary: Colors.lightBlueAccent);
    case 'support':
      return (primary: Colors.green, secondary: Colors.lightGreenAccent);
    case 'speed':
      return (primary: Colors.orange, secondary: Colors.amberAccent);
    default:
      return (primary: AppTheme.primaryColor, secondary: Colors.blueGrey);
  }
}

/// Returns `(primary, secondary)` for a given pill effect type.
({Color primary, Color secondary}) pillPalette(String effectType) {
  switch (effectType) {
    case 'qi_double':
      return (primary: AppTheme.trueQiColor, secondary: Colors.amber);
    case 'exercise_bonus':
      return (primary: AppTheme.stepsColor, secondary: Colors.lightGreen);
    case 'sleep_bonus':
      return (primary: Colors.indigo, secondary: Colors.deepPurpleAccent);
    case 'breakthrough_ease':
      return (primary: AppTheme.realmColor, secondary: Colors.purpleAccent);
    case 'tribulation_reduce':
      return (primary: Colors.red, secondary: Colors.deepOrange);
    default:
      return (primary: AppTheme.primaryColor, secondary: Colors.blueGrey);
  }
}

// ---------------------------------------------------------------------------
// ItemIconPainter
// ---------------------------------------------------------------------------

/// Visualizes a cultivation "item" (物品). Three top-level [itemType] buckets
/// map to existing domain strings:
///   - `artifact` (法器) — sub-types: `sword` / `seal` / `mirror` / `ring`
///   - `herb`     (灵草) — single leaf+stem shape
///   - `pet`      (灵宠) — three growth stages: `0`=egg / `1`=young / `2`=adult
///
/// Complexity scales with [level] (1..10): Lv ≥ 5 adds a soft halo, Lv ≥ 8
/// adds an outer rune ring.
class ItemIconPainter extends CultivationPainter {
  ItemIconPainter({
    required super.primaryColor,
    required super.secondaryColor,
    required super.progress,
    required super.level,
    super.brightness,
    required this.itemType,
    this.subType = '',
    this.stage = 0,
  });

  final String itemType;
  final String subType;
  final int stage;

  @override
  void paint(Canvas canvas, Size size) {
    final c = Offset(size.width / 2, size.height / 2);
    final r = math.min(size.width, size.height) / 2;

    // Plate (so the icon reads on any card surface).
    final plate = Paint()
      ..shader = RadialGradient(
        colors: [
          lift(primaryColor).withValues(alpha: 0.22),
          lift(primaryColor).withValues(alpha: 0.0),
        ],
      ).createShader(Rect.fromCircle(center: c, radius: r));
    canvas.drawCircle(c, r, plate);

    if (level >= 5) {
      final halo = Paint()
        ..color = lift(primaryColor).withValues(alpha: 0.35)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 6);
      canvas.drawCircle(c, r * 0.95, halo);
    }

    switch (itemType) {
      case 'artifact':
        _drawArtifact(canvas, c, r * 0.42, subType);
        break;
      case 'herb':
        _drawHerb(canvas, c, r * 0.42);
        break;
      case 'pet':
        _drawPet(canvas, c, r * 0.42, stage.clamp(0, 2));
        break;
      default:
        _drawHerb(canvas, c, r * 0.42);
    }

    if (level >= 8) {
      _drawRuneRing(canvas, c, r * 0.7, primaryColor);
    }
  }

  // --- artifact sub-types --------------------------------------------------

  void _drawArtifact(Canvas canvas, Offset c, double s, String sub) {
    switch (sub) {
      case 'sword':
        _drawArtifactSword(canvas, c, s);
        break;
      case 'seal':
        _drawArtifactSeal(canvas, c, s);
        break;
      case 'mirror':
        _drawArtifactMirror(canvas, c, s);
        break;
      case 'ring':
        _drawArtifactRing(canvas, c, s);
        break;
      default:
        _drawArtifactSword(canvas, c, s);
    }
  }

  void _drawArtifactSword(Canvas canvas, Offset c, double s) {
    final body = Paint()..color = lift(primaryColor);
    final edge = Paint()
      ..color = lift(secondaryColor).withValues(alpha: 0.7)
      ..style = PaintingStyle.stroke
      ..strokeWidth = s * 0.04;
    final path = Path()
      ..moveTo(c.dx, c.dy - s)
      ..lineTo(c.dx + s * 0.12, c.dy + s * 0.25)
      ..lineTo(c.dx + s * 0.3, c.dy + s * 0.3)
      ..lineTo(c.dx + s * 0.3, c.dy + s * 0.4)
      ..lineTo(c.dx - s * 0.3, c.dy + s * 0.4)
      ..lineTo(c.dx - s * 0.3, c.dy + s * 0.3)
      ..lineTo(c.dx - s * 0.12, c.dy + s * 0.25)
      ..close();
    canvas.drawPath(path, body);
    canvas.drawPath(path, edge);
    // guard
    canvas.drawRect(
      Rect.fromCenter(center: Offset(c.dx, c.dy + s * 0.42), width: s * 0.6, height: s * 0.08),
      Paint()..color = lift(secondaryColor),
    );
  }

  void _drawArtifactSeal(Canvas canvas, Offset c, double s) {
    final body = Paint()..color = lift(primaryColor);
    final square = RRect.fromRectAndRadius(
      Rect.fromCenter(center: c, width: s * 1.4, height: s * 1.4),
      Radius.circular(s * 0.12),
    );
    canvas.drawRRect(square, body);
    // Top knob
    canvas.drawCircle(Offset(c.dx, c.dy - s * 0.85), s * 0.12, body);
    // Center seal glyph (single rune mark)
    final rune = Paint()..color = lift(secondaryColor);
    canvas.drawCircle(c, s * 0.18, rune);
    canvas.drawCircle(c, s * 0.08, Paint()..color = Colors.white);
  }

  void _drawArtifactMirror(Canvas canvas, Offset c, double s) {
    final outer = Paint()..color = lift(primaryColor);
    canvas.drawCircle(c, s * 0.9, outer);
    final rim = Paint()
      ..color = lift(secondaryColor).withValues(alpha: 0.8)
      ..style = PaintingStyle.stroke
      ..strokeWidth = s * 0.1;
    canvas.drawCircle(c, s * 0.7, rim);
    // Yin-yang dot pair
    canvas.drawCircle(Offset(c.dx - s * 0.18, 0).translate(0, c.dy), s * 0.18,
        Paint()..color = Colors.white);
    canvas.drawCircle(Offset(c.dx + s * 0.18, 0).translate(0, c.dy), s * 0.18,
        Paint()..color = lift(secondaryColor));
  }

  void _drawArtifactRing(Canvas canvas, Offset c, double s) {
    final ring = Paint()
      ..color = lift(primaryColor)
      ..style = PaintingStyle.stroke
      ..strokeWidth = s * 0.22;
    canvas.drawCircle(c, s * 0.7, ring);
    // Center gem
    final gem = Path()
      ..moveTo(c.dx, c.dy - s * 0.4)
      ..lineTo(c.dx + s * 0.35, c.dy)
      ..lineTo(c.dx, c.dy + s * 0.4)
      ..lineTo(c.dx - s * 0.35, c.dy)
      ..close();
    canvas.drawPath(gem, Paint()..color = lift(secondaryColor));
  }

  // --- herb ----------------------------------------------------------------

  void _drawHerb(Canvas canvas, Offset c, double s) {
    // Stem
    final stem = Paint()
      ..color = lift(secondaryColor)
      ..style = PaintingStyle.stroke
      ..strokeWidth = s * 0.1
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(
      Offset(c.dx, c.dy + s * 0.9),
      Offset(c.dx, c.dy - s * 0.2),
      stem,
    );

    // Leaf (teardrop shape)
    final leaf = Path()
      ..moveTo(c.dx, c.dy - s * 0.95)
      ..quadraticBezierTo(c.dx + s * 0.95, c.dy - s * 0.4, c.dx, c.dy + s * 0.4)
      ..quadraticBezierTo(c.dx - s * 0.95, c.dy - s * 0.4, c.dx, c.dy - s * 0.95)
      ..close();
    canvas.drawPath(leaf, Paint()..color = lift(primaryColor));

    // Vein
    final vein = Paint()
      ..color = lift(secondaryColor).withValues(alpha: 0.7)
      ..style = PaintingStyle.stroke
      ..strokeWidth = s * 0.04;
    canvas.drawLine(
      Offset(c.dx, c.dy - s * 0.8),
      Offset(c.dx, c.dy + s * 0.35),
      vein,
    );
  }

  // --- pet (3 stages) ------------------------------------------------------

  void _drawPet(Canvas canvas, Offset c, double s, int stg) {
    switch (stg) {
      case 0:
        _drawPetEgg(canvas, c, s);
        break;
      case 1:
        _drawPetYoung(canvas, c, s);
        break;
      case 2:
        _drawPetAdult(canvas, c, s);
        break;
      default:
        _drawPetEgg(canvas, c, s);
    }
  }

  void _drawPetEgg(Canvas canvas, Offset c, double s) {
    final body = Paint()..color = lift(primaryColor);
    final egg = Rect.fromCenter(center: c, width: s * 1.3, height: s * 1.7);
    canvas.drawOval(egg, body);
    // Spots
    final spot = Paint()..color = lift(secondaryColor).withValues(alpha: 0.7);
    canvas.drawCircle(Offset(c.dx - s * 0.25, c.dy - s * 0.1), s * 0.1, spot);
    canvas.drawCircle(Offset(c.dx + s * 0.2, c.dy + s * 0.2), s * 0.13, spot);
    canvas.drawCircle(Offset(c.dx - s * 0.1, c.dy + s * 0.4), s * 0.07, spot);
    // Crack hint at progress
    if (progress > 0.5) {
      final crack = Paint()
        ..color = Colors.white.withValues(alpha: 0.8 * (progress - 0.5) * 2)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.5;
      final p = Path()
        ..moveTo(c.dx - s * 0.1, c.dy - s * 0.4)
        ..lineTo(c.dx + s * 0.05, c.dy - s * 0.1)
        ..lineTo(c.dx - s * 0.05, c.dy + s * 0.1);
      canvas.drawPath(p, crack);
    }
  }

  void _drawPetYoung(Canvas canvas, Offset c, double s) {
    final body = Paint()..color = lift(primaryColor);
    // Body
    canvas.drawCircle(Offset(c.dx, c.dy + s * 0.2), s * 0.55, body);
    // Head
    canvas.drawCircle(Offset(c.dx, c.dy - s * 0.35), s * 0.45, body);
    // Ears (pointed)
    final earL = Path()
      ..moveTo(c.dx - s * 0.3, c.dy - s * 0.55)
      ..lineTo(c.dx - s * 0.15, c.dy - s * 0.85)
      ..lineTo(c.dx - s * 0.05, c.dy - s * 0.55)
      ..close();
    final earR = Path()
      ..moveTo(c.dx + s * 0.05, c.dy - s * 0.55)
      ..lineTo(c.dx + s * 0.15, c.dy - s * 0.85)
      ..lineTo(c.dx + s * 0.3, c.dy - s * 0.55)
      ..close();
    canvas.drawPath(earL, body);
    canvas.drawPath(earR, body);
    // Eyes
    final eye = Paint()..color = Colors.black87;
    canvas.drawCircle(Offset(c.dx - s * 0.15, c.dy - s * 0.35), s * 0.06, eye);
    canvas.drawCircle(Offset(c.dx + s * 0.15, c.dy - s * 0.35), s * 0.06, eye);
  }

  void _drawPetAdult(Canvas canvas, Offset c, double s) {
    final body = Paint()..color = lift(primaryColor);
    final accent = Paint()..color = lift(secondaryColor);
    // Tail (curved)
    final tail = Path()
      ..moveTo(c.dx + s * 0.5, c.dy + s * 0.05)
      ..quadraticBezierTo(
        c.dx + s * 1.0, c.dy - s * 0.4,
        c.dx + s * 0.7, c.dy - s * 0.85,
      );
    canvas.drawPath(
      tail,
      Paint()
        ..color = lift(secondaryColor)
        ..style = PaintingStyle.stroke
        ..strokeWidth = s * 0.18
        ..strokeCap = StrokeCap.round,
    );
    // Body (elongated)
    canvas.drawOval(
      Rect.fromCenter(center: Offset(c.dx, c.dy + s * 0.1), width: s * 1.4, height: s * 0.8),
      body,
    );
    // Legs
    canvas.drawRect(
      Rect.fromLTWH(c.dx - s * 0.45, c.dy + s * 0.4, s * 0.2, s * 0.35),
      accent,
    );
    canvas.drawRect(
      Rect.fromLTWH(c.dx + s * 0.25, c.dy + s * 0.4, s * 0.2, s * 0.35),
      accent,
    );
    // Head
    canvas.drawCircle(Offset(c.dx - s * 0.55, c.dy - s * 0.1), s * 0.4, body);
    // Ears
    final ear = Path()
      ..moveTo(c.dx - s * 0.7, c.dy - s * 0.35)
      ..lineTo(c.dx - s * 0.55, c.dy - s * 0.65)
      ..lineTo(c.dx - s * 0.45, c.dy - s * 0.35)
      ..close();
    canvas.drawPath(ear, accent);
    // Eye
    canvas.drawCircle(
      Offset(c.dx - s * 0.6, c.dy - s * 0.15),
      s * 0.05,
      Paint()..color = Colors.black87,
    );
  }

  // --- decoration -----------------------------------------------------------

  void _drawRuneRing(Canvas canvas, Offset c, double radius, Color color) {
    canvas.drawCircle(
      c,
      radius,
      Paint()
        ..color = lift(color).withValues(alpha: 0.4)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.2,
    );
    const glyphCount = 6;
    final glyph = Paint()..color = lift(color).withValues(alpha: 0.7);
    for (var i = 0; i < glyphCount; i++) {
      final theta = i * 2 * math.pi / glyphCount + progress * 2 * math.pi;
      final p = Offset(
        c.dx + radius * math.cos(theta),
        c.dy + radius * math.sin(theta),
      );
      final path = Path()
        ..moveTo(p.dx - 3, p.dy)
        ..lineTo(p.dx, p.dy - 3)
        ..lineTo(p.dx + 3, p.dy)
        ..lineTo(p.dx, p.dy + 3)
        ..close();
      canvas.drawPath(path, glyph);
    }
  }
}

// ---------------------------------------------------------------------------
// AchievementIconPainter
// ---------------------------------------------------------------------------

/// Visualizes an achievement (成就). Always a round medal; the outer ring is a
/// progress arc that grows from 0 to full when [achievementProgress] reaches 1.
///
/// [iconShape] picks the central glyph: `star` / `flame` / `trophy` /
/// `mountain`. Unknown values fall back to `star`.
///
/// [unlocked] = false  → gray palette + locked overlay (clip ring not drawn).
/// [unlocked] = true   → full palette + halo + drawn progress arc.
class AchievementIconPainter extends CultivationPainter {
  AchievementIconPainter({
    required super.primaryColor,
    required super.secondaryColor,
    required super.progress,
    required super.level,
    super.brightness,
    required this.unlocked,
    required this.achievementProgress,
    this.iconShape = 'star',
  });

  final bool unlocked;
  final double achievementProgress;
  final String iconShape;

  @override
  void paint(Canvas canvas, Size size) {
    final c = Offset(size.width / 2, size.height / 2);
    final r = math.min(size.width, size.height) / 2;

    final mainColor = unlocked ? lift(primaryColor) : Colors.grey.shade500;
    final accent = unlocked ? lift(secondaryColor) : Colors.grey.shade400;

    if (unlocked) {
      final halo = Paint()
        ..color = mainColor.withValues(alpha: 0.4)
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, r * 0.18);
      canvas.drawCircle(c, r * 0.85, halo);
    }

    // Outer track ring (full circle)
    canvas.drawCircle(
      c,
      r * 0.78,
      Paint()
        ..color = Colors.grey.withValues(alpha: 0.25)
        ..style = PaintingStyle.stroke
        ..strokeWidth = r * 0.08,
    );

    // Progress arc (only when not unlocked; once unlocked, full ring)
    final sweep = unlocked ? 1.0 : achievementProgress.clamp(0.0, 1.0);
    if (sweep > 0) {
      final rect = Rect.fromCircle(center: c, radius: r * 0.78);
      canvas.drawArc(
        rect,
        -math.pi / 2,
        2 * math.pi * sweep,
        false,
        Paint()
          ..color = mainColor
          ..style = PaintingStyle.stroke
          ..strokeWidth = r * 0.08
          ..strokeCap = StrokeCap.round,
      );
    }

    // Medal body
    final medal = Paint()
      ..shader = RadialGradient(
        center: const Alignment(-0.3, -0.3),
        radius: 0.95,
        colors: [
          Colors.white.withValues(alpha: unlocked ? 0.95 : 0.6),
          mainColor,
          mainColor.withValues(alpha: 0.85),
        ],
        stops: const [0.0, 0.45, 1.0],
      ).createShader(Rect.fromCircle(center: c, radius: r * 0.6));
    canvas.drawCircle(c, r * 0.6, medal);

    // Inner ring
    canvas.drawCircle(
      c,
      r * 0.55,
      Paint()
        ..color = accent
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.5,
    );

    // Central icon (rotates with progress for subtle motion)
    canvas.save();
    canvas.translate(c.dx, c.dy);
    canvas.rotate(progress * math.pi * 0.05);
    _drawIcon(canvas, r * 0.42, accent, unlocked);
    canvas.restore();
  }

  void _drawIcon(Canvas canvas, double s, Color color, bool unlocked) {
    final p = Paint()..color = color;
    switch (iconShape) {
      case 'flame':
        _drawFlame(canvas, s, p);
        break;
      case 'trophy':
        _drawTrophy(canvas, s, p);
        break;
      case 'mountain':
        _drawMountain(canvas, s, p);
        break;
      case 'star':
      default:
        _drawStar(canvas, s, p);
    }
  }

  void _drawStar(Canvas canvas, double s, Paint p) {
    final path = Path();
    const points = 5;
    for (var i = 0; i < points * 2; i++) {
      final r = i.isEven ? s : s * 0.45;
      final theta = -math.pi / 2 + i * math.pi / points;
      final x = r * math.cos(theta);
      final y = r * math.sin(theta);
      if (i == 0) {
        path.moveTo(x, y);
      } else {
        path.lineTo(x, y);
      }
    }
    path.close();
    canvas.drawPath(path, p);
  }

  void _drawFlame(Canvas canvas, double s, Paint p) {
    final path = Path()
      ..moveTo(0, -s)
      ..quadraticBezierTo(s * 0.6, -s * 0.4, s * 0.3, s * 0.2)
      ..quadraticBezierTo(s * 0.1, s * 0.5, 0, s)
      ..quadraticBezierTo(-s * 0.1, s * 0.5, -s * 0.3, s * 0.2)
      ..quadraticBezierTo(-s * 0.6, -s * 0.4, 0, -s)
      ..close();
    canvas.drawPath(path, p);
  }

  void _drawTrophy(Canvas canvas, double s, Paint p) {
    // Cup
    final cup = Path()
      ..moveTo(-s * 0.5, -s * 0.6)
      ..lineTo(s * 0.5, -s * 0.6)
      ..lineTo(s * 0.4, s * 0.2)
      ..lineTo(-s * 0.4, s * 0.2)
      ..close();
    canvas.drawPath(cup, p);
    // Handles
    canvas.drawArc(
      Rect.fromCenter(center: Offset(-s * 0.6, -s * 0.2), width: s * 0.4, height: s * 0.6),
      math.pi * 0.5,
      math.pi,
      false,
      Paint()
        ..color = p.color
        ..style = PaintingStyle.stroke
        ..strokeWidth = s * 0.1,
    );
    canvas.drawArc(
      Rect.fromCenter(center: Offset(s * 0.6, -s * 0.2), width: s * 0.4, height: s * 0.6),
      math.pi * 0.5,
      math.pi,
      false,
      Paint()
        ..color = p.color
        ..style = PaintingStyle.stroke
        ..strokeWidth = s * 0.1,
    );
    // Base
    canvas.drawRect(
      Rect.fromCenter(center: Offset(0, s * 0.45), width: s * 0.35, height: s * 0.15),
      p,
    );
    canvas.drawRect(
      Rect.fromCenter(center: Offset(0, s * 0.7), width: s * 0.7, height: s * 0.12),
      p,
    );
  }

  void _drawMountain(Canvas canvas, double s, Paint p) {
    final back = Path()
      ..moveTo(-s, s * 0.6)
      ..lineTo(-s * 0.2, -s * 0.4)
      ..lineTo(s * 0.3, s * 0.4)
      ..lineTo(s, s * 0.6)
      ..close();
    canvas.drawPath(back, p);
    final front = Path()
      ..moveTo(-s * 0.5, s * 0.6)
      ..lineTo(s * 0.1, -s * 0.8)
      ..lineTo(s * 0.5, s * 0.6)
      ..close();
    canvas.drawPath(front, p);
  }
}

// ---------------------------------------------------------------------------
// Additional palette helpers
// ---------------------------------------------------------------------------

/// Returns `(primary, secondary)` for an item given its type + optional
/// sub-type. Falls back to the primary brand color for unknown inputs.
({Color primary, Color secondary}) itemPalette(String itemType, String subType) {
  switch (itemType) {
    case 'artifact':
      switch (subType) {
        case 'sword':
          return (primary: Colors.blueGrey, secondary: AppTheme.trueQiColor);
        case 'seal':
          return (primary: Colors.red.shade400, secondary: Colors.amber);
        case 'mirror':
          return (primary: Colors.teal, secondary: Colors.cyanAccent);
        case 'ring':
          return (primary: Colors.purple, secondary: Colors.amberAccent);
        default:
          return (primary: Colors.blueGrey, secondary: Colors.amber);
      }
    case 'herb':
      return (primary: AppTheme.stepsColor, secondary: Colors.lightGreenAccent);
    case 'pet':
      return (primary: Colors.orange, secondary: Colors.amberAccent);
    default:
      return (primary: AppTheme.primaryColor, secondary: Colors.blueGrey);
  }
}

/// Returns `(primary, secondary)` for an achievement category.
({Color primary, Color secondary}) achievementPalette(String category) {
  switch (category) {
    case 'flame':
      return (primary: Colors.deepOrange, secondary: Colors.orange);
    case 'trophy':
      return (primary: AppTheme.trueQiColor, secondary: Colors.amber);
    case 'mountain':
      return (primary: AppTheme.realmColor, secondary: Colors.deepPurpleAccent);
    case 'star':
    default:
      return (primary: AppTheme.primaryColor, secondary: Colors.amber);
  }
}

/// Returns `(primary, secondary)` for the currency icon.
({Color primary, Color secondary}) coinPalette(String subType) {
  switch (subType) {
    case 'spiritStone':
      return (primary: AppTheme.sectColor, secondary: Colors.deepPurpleAccent);
    case 'coin':
    default:
      return (primary: const Color(0xFFD4A24C), secondary: const Color(0xFF8B5A2B));
  }
}

/// Returns `(primary, secondary)` for a sect badge archetype.
({Color primary, Color secondary}) sectBadgePalette(String archetype) {
  switch (archetype) {
    case 'pagoda':
      return (primary: Colors.amber.shade700, secondary: Colors.amber.shade300);
    case 'sword':
      return (primary: Colors.blueGrey.shade700, secondary: Colors.orange.shade400);
    case 'scroll':
      return (primary: const Color(0xFF6D4C41), secondary: Colors.amber.shade100);
    case 'cauldron':
      return (primary: AppTheme.realmColor, secondary: Colors.deepOrange);
    case 'mountain':
    default:
      return (primary: AppTheme.stepsColor, secondary: const Color(0xFF8D6E63));
  }
}
