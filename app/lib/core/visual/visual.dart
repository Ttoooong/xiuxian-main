/// 修真养生录 — 视觉资产与动效层 (Plan 4)
///
/// Procedural icon + animation primitives built on CustomPainter +
/// AnimationController. No third-party asset dependencies (no Lottie, Rive,
/// or SVG files). Designed so that the [CustomPaint]-backed widgets can be
/// swapped for [LottieBuilder] / [RiveAnimation] later without changing the
/// public API.
///
/// Public entry points:
///
/// * Icons
///   - [SkillIconWidget]      — 4 categories × level 1..10
///   - [PillIconWidget]       — 5 effect types with breathing glow
///   - [RealmEmblemWidget]    — 8-tier realm emblem
///   - [ItemIconWidget]       — artifact / herb / pet (pet has 3 stages)
///   - [AchievementIconWidget]— medal + progress ring
/// * Primitives
///   - [ParticleField]        — burst / stream / ambient (5 shapes)
///   - [RuneCircle]           — dual counter-rotating rings + glyphs
///   - [GlowOrb]              — breathing radial glow
///   - [LightSweep]           — diagonal light band sweep
///   - [Shockwave]            — expanding rings (continuous)
///   - [triggerShockwave]     — one-shot screen shake + flash
///   - [PulseRing]            — one-shot expanding ring (single lifecycle)
///   - [PulseRingController]  — manual replay control
///   - [TwinkleStars]         — background twinkling star field
///   - [CounterText]          — animated number tween + landing bounce
/// * Decorations (composite, no animation controller of their own)
///   - [AvatarFrame], [CultivationProgressBar], [QiBar], [EmptyState],
///     [CoinStack], [NotificationBadge], [CalligraphicDivider],
///     [SealStamp], [StatChip]
/// * Overlays (effects)
///   - [showBreakthrough]     — 3-phase full-screen breakthrough
///   - [showFlyingSwordIntro] — flying-sword cold-start splash
///   - [showSkillCast]        — skill-release burst by category
///   - [showPillUse]          — pill aura + dissolve + text
///   - [showAchievementUnlock]— falling medal + bounce + flash
///   - [showCheckinStreak]    — number bounce + particles + text
///   - [showLevelUp]          — level-up celebration: dark vignette + number
///                              spring + rings + particles + subtitle
/// * Utilities
///   - [AnimationUtils]       — reduce-motion helpers
///   - [AnimationPool]        — controller lifecycle registry
///   - [VisualPreferences]    — use-new-visual-icons global toggle (T3.7)
library;

export 'animation_utils.dart';
export 'icon_painters.dart';
export 'skill_icon_widget.dart';
export 'pill_icon_widget.dart';
export 'realm_emblem_widget.dart';
export 'item_icon_widget.dart';
export 'achievement_icon_widget.dart';
export 'decorative.dart';
export 'primitives/particle_field.dart';
export 'primitives/rune_circle.dart';
export 'primitives/glow_orb.dart';
export 'primitives/light_sweep.dart';
export 'primitives/shockwave.dart';
export 'primitives/pulse_ring.dart';
export 'primitives/twinkle_stars.dart';
export 'primitives/counter_text.dart';
export 'effects/breakthrough_overlay.dart';
export 'effects/flying_sword_intro.dart';
export 'effects/skill_cast_overlay.dart';
export 'effects/pill_use_overlay.dart';
export 'effects/achievement_unlock_overlay.dart';
export 'effects/checkin_streak_overlay.dart';
export 'effects/level_up_overlay.dart';
export 'visual_preferences.dart';
