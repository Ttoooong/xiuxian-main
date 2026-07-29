/// 设置模型
class SettingsModel {
  final bool notifications;
  final bool tribulationReminder;
  final bool friendRequestNotify;
  final bool sectInviteNotify;
  final bool marketingPush;
  final String language;
  final String theme;
  final bool onboardingCompleted;

  const SettingsModel({
    this.notifications = true,
    this.tribulationReminder = true,
    this.friendRequestNotify = true,
    this.sectInviteNotify = true,
    this.marketingPush = true,
    this.language = 'zh_CN',
    this.theme = 'auto',
    this.onboardingCompleted = false,
  });

  factory SettingsModel.fromJson(Map<String, dynamic> json) {
    return SettingsModel(
      notifications: (json['notification_enabled'] as num?)?.toInt() == 1,
      tribulationReminder: (json['tribulation_reminder'] as num?)?.toInt() == 1,
      friendRequestNotify: (json['friend_request_notify'] as num?)?.toInt() == 1,
      sectInviteNotify: (json['sect_invite_notify'] as num?)?.toInt() == 1,
      marketingPush: (json['marketing_push'] as num?)?.toInt() == 1,
      language: json['language'] as String? ?? 'zh_CN',
      theme: json['theme'] as String? ?? 'auto',
      onboardingCompleted: (json['onboarding_completed'] as num?)?.toInt() == 1,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'notification_enabled': notifications ? 1 : 0,
      'tribulation_reminder': tribulationReminder ? 1 : 0,
      'friend_request_notify': friendRequestNotify ? 1 : 0,
      'sect_invite_notify': sectInviteNotify ? 1 : 0,
      'marketing_push': marketingPush ? 1 : 0,
      'language': language,
      'theme': theme,
      'onboarding_completed': onboardingCompleted ? 1 : 0,
    };
  }

  SettingsModel copyWith({
    bool? notifications,
    bool? tribulationReminder,
    bool? friendRequestNotify,
    bool? sectInviteNotify,
    bool? marketingPush,
    String? language,
    String? theme,
    bool? onboardingCompleted,
  }) {
    return SettingsModel(
      notifications: notifications ?? this.notifications,
      tribulationReminder: tribulationReminder ?? this.tribulationReminder,
      friendRequestNotify: friendRequestNotify ?? this.friendRequestNotify,
      sectInviteNotify: sectInviteNotify ?? this.sectInviteNotify,
      marketingPush: marketingPush ?? this.marketingPush,
      language: language ?? this.language,
      theme: theme ?? this.theme,
      onboardingCompleted: onboardingCompleted ?? this.onboardingCompleted,
    );
  }
}
