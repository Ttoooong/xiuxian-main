/// 设置模型
class SettingsModel {
  final bool notifications;
  final bool sound;
  final bool vibration;
  final String language;

  const SettingsModel({
    this.notifications = true,
    this.sound = true,
    this.vibration = true,
    this.language = 'zh',
  });

  factory SettingsModel.fromJson(Map<String, dynamic> json) {
    return SettingsModel(
      notifications: json['notifications'] as bool? ?? true,
      sound: json['sound'] as bool? ?? true,
      vibration: json['vibration'] as bool? ?? true,
      language: json['language'] as String? ?? 'zh',
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'notifications': notifications,
      'sound': sound,
      'vibration': vibration,
      'language': language,
    };
  }

  SettingsModel copyWith({
    bool? notifications,
    bool? sound,
    bool? vibration,
    String? language,
  }) {
    return SettingsModel(
      notifications: notifications ?? this.notifications,
      sound: sound ?? this.sound,
      vibration: vibration ?? this.vibration,
      language: language ?? this.language,
    );
  }
}
