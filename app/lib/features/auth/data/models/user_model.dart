import 'package:equatable/equatable.dart';

/// 境界模型
class RealmModel extends Equatable {
  final int id;
  final String name;
  final int level;
  final double multiplier;
  final int? requiredTrueQi;
  final String? description;

  const RealmModel({
    required this.id,
    required this.name,
    required this.level,
    required this.multiplier,
    this.requiredTrueQi,
    this.description,
  });

  factory RealmModel.fromJson(Map<String, dynamic> json) {
    return RealmModel(
      id: (json['id'] as num?)?.toInt() ?? 0,
      name: json['name'] as String? ?? '凡人',
      level: (json['level'] as num?)?.toInt() ?? 0,
      multiplier: (json['multiplier'] as num?)?.toDouble() ?? 1.0,
      requiredTrueQi: (json['required_true_qi'] as num?)?.toInt(),
      description: json['description'] as String?,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'level': level,
      'multiplier': multiplier,
      'required_true_qi': requiredTrueQi,
      'description': description,
    };
  }

  @override
  List<Object?> get props => [id, name, level, multiplier, requiredTrueQi, description];
}

/// 用户模型
class UserModel extends Equatable {
  final String id;
  final String phone;
  final String nickname;
  final String? avatar;
  final RealmModel? realm;
  final int trueQi;
  final int totalSteps;
  final int dailySteps;
  final int copper;
  final int silver;
  final int gold;
  final bool checkedIn;

  const UserModel({
    required this.id,
    required this.phone,
    required this.nickname,
    this.avatar,
    this.realm,
    this.trueQi = 0,
    this.totalSteps = 0,
    this.dailySteps = 0,
    this.copper = 0,
    this.silver = 0,
    this.gold = 0,
    this.checkedIn = false,
  });

  factory UserModel.fromJson(Map<String, dynamic> json) {
    return UserModel(
      id: json['id']?.toString() ?? '',
      phone: json['phone'] as String? ?? '',
      nickname: json['nickname'] as String? ?? '',
      avatar: json['avatar'] as String?,
      realm: json['realm'] != null ? RealmModel.fromJson(json['realm']) : null,
      trueQi: (json['true_qi'] as num?)?.toInt() ?? 0,
      totalSteps: (json['total_steps'] as num?)?.toInt() ?? 0,
      dailySteps: (json['daily_steps'] as num?)?.toInt() ?? 0,
      copper: (json['copper'] as num?)?.toInt() ?? 0,
      silver: (json['silver'] as num?)?.toInt() ?? 0,
      gold: (json['gold'] as num?)?.toInt() ?? 0,
      checkedIn: json['checkedIn'] as bool? ?? json['checked_in'] as bool? ?? false,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'phone': phone,
      'nickname': nickname,
      'avatar': avatar,
      'realm': realm?.toJson(),
      'true_qi': trueQi,
      'total_steps': totalSteps,
      'daily_steps': dailySteps,
      'copper': copper,
      'silver': silver,
      'gold': gold,
      'checkedIn': checkedIn,
    };
  }

  /// 复制并更新部分字段
  UserModel copyWith({
    String? id,
    String? phone,
    String? nickname,
    String? avatar,
    RealmModel? realm,
    int? trueQi,
    int? totalSteps,
    int? dailySteps,
    int? copper,
    int? silver,
    int? gold,
    bool? checkedIn,
  }) {
    return UserModel(
      id: id ?? this.id,
      phone: phone ?? this.phone,
      nickname: nickname ?? this.nickname,
      avatar: avatar ?? this.avatar,
      realm: realm ?? this.realm,
      trueQi: trueQi ?? this.trueQi,
      totalSteps: totalSteps ?? this.totalSteps,
      dailySteps: dailySteps ?? this.dailySteps,
      copper: copper ?? this.copper,
      silver: silver ?? this.silver,
      gold: gold ?? this.gold,
      checkedIn: checkedIn ?? this.checkedIn,
    );
  }

  @override
  List<Object?> get props => [id, phone, nickname, avatar, realm, trueQi, totalSteps, dailySteps, copper, silver, gold, checkedIn];
}

/// 登录响应
class LoginResponse {
  final String token;
  final String? refreshToken;
  final UserModel user;

  const LoginResponse({required this.token, this.refreshToken, required this.user});

  factory LoginResponse.fromJson(Map<String, dynamic> json) {
    return LoginResponse(
      token: json['token'] as String,
      refreshToken: json['refreshToken'] as String?,
      user: UserModel.fromJson(json['user'] as Map<String, dynamic>),
    );
  }
}
