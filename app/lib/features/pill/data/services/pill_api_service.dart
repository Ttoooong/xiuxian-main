import '../../../../core/network/api_client.dart';

/// 灵丹 API 服务
class PillApiService {
  final ApiClient _apiClient;

  PillApiService(this._apiClient);

  /// 获取灵丹商店（公开）
  Future<List<Pill>> getPillShop() async {
    final response = await _apiClient.get('/pill');
    final data = response.data['data'] as List;
    return data.map((e) => Pill.fromJson(e)).toList();
  }

  /// 获取灵丹详情
  Future<Pill> getPillDetail(String pillId) async {
    final response = await _apiClient.get('/pill/$pillId');
    return Pill.fromJson(response.data['data']);
  }

  /// 获取我的灵丹
  Future<List<UserPill>> getMyPills() async {
    final response = await _apiClient.get('/pill/my');
    final data = response.data['data'] as List;
    return data.map((e) => UserPill.fromJson(e)).toList();
  }

  /// 购买灵丹
  Future<UserPill> buyPill(String pillId) async {
    final response = await _apiClient.post('/pill/$pillId/buy');
    return UserPill.fromJson(response.data['data']);
  }

  /// 使用灵丹
  Future<void> usePill(String pillId) async {
    await _apiClient.post('/pill/$pillId/use');
  }

  /// 获取当前生效的灵丹效果
  Future<List<PillEffect>> getActiveEffects() async {
    final response = await _apiClient.get('/pill/effects');
    final data = response.data['data'] as List;
    return data.map((e) => PillEffect.fromJson(e)).toList();
  }
}

/// 灵丹
class Pill {
  final String id;
  final String name;
  final String description;
  final String effectType;
  final double effectValue;
  final int durationHours;
  final int price;
  final String? icon;

  Pill({
    required this.id,
    required this.name,
    required this.description,
    required this.effectType,
    required this.effectValue,
    required this.durationHours,
    required this.price,
    this.icon,
  });

  factory Pill.fromJson(Map<String, dynamic> json) {
    return Pill(
      id: json['id'] as String,
      name: json['name'] as String,
      description: json['description'] as String? ?? '',
      effectType: json['effect_type'] as String,
      effectValue: (json['effect_value'] as num).toDouble(),
      durationHours: json['duration_hours'] as int? ?? 24,
      price: json['price'] as int? ?? 0,
      icon: json['icon'] as String?,
    );
  }

  String get effectDescription {
    switch (effectType) {
      case 'qi_double':
        return '当日真气翻倍';
      case 'exercise_bonus':
        return '运动加成提升${(effectValue * 100).toInt()}%';
      case 'sleep_bonus':
        return '睡眠真气翻倍';
      case 'breakthrough_ease':
        return '突破任务难度降低${((1 - effectValue) * 100).toInt()}%';
      case 'tribulation_reduce':
        return '天劫惩罚减半';
      default:
        return description;
    }
  }
}

/// 用户拥有的灵丹
class UserPill {
  final String id;
  final String pillId;
  final String pillName;
  final String effectType;
  final double effectValue;
  final int quantity;
  final DateTime? expiresAt;
  final bool isActive;
  final DateTime purchasedAt;

  UserPill({
    required this.id,
    required this.pillId,
    required this.pillName,
    required this.effectType,
    required this.effectValue,
    required this.quantity,
    this.expiresAt,
    required this.isActive,
    required this.purchasedAt,
  });

  factory UserPill.fromJson(Map<String, dynamic> json) {
    return UserPill(
      id: json['id'] as String,
      pillId: json['pill_id'] as String,
      pillName: json['pill_name'] as String,
      effectType: json['effect_type'] as String,
      effectValue: (json['effect_value'] as num).toDouble(),
      quantity: json['quantity'] as int? ?? 1,
      expiresAt: json['expires_at'] != null 
          ? DateTime.parse(json['expires_at'] as String) 
          : null,
      isActive: json['is_active'] as bool? ?? false,
      purchasedAt: DateTime.parse(json['purchased_at'] as String),
    );
  }
}

/// 灵丹效果
class PillEffect {
  final String pillName;
  final String effectType;
  final double effectValue;
  final DateTime expiresAt;
  final int remainingHours;

  PillEffect({
    required this.pillName,
    required this.effectType,
    required this.effectValue,
    required this.expiresAt,
    required this.remainingHours,
  });

  factory PillEffect.fromJson(Map<String, dynamic> json) {
    return PillEffect(
      pillName: json['pill_name'] as String,
      effectType: json['effect_type'] as String,
      effectValue: (json['effect_value'] as num).toDouble(),
      expiresAt: DateTime.parse(json['expires_at'] as String),
      remainingHours: json['remaining_hours'] as int? ?? 0,
    );
  }

  String get effectDescription {
    switch (effectType) {
      case 'qi_double':
        return '真气翻倍中';
      case 'exercise_bonus':
        return '运动加成${(effectValue * 100).toInt()}%';
      case 'sleep_bonus':
        return '睡眠加成中';
      case 'breakthrough_ease':
        return '突破难度降低';
      case 'tribulation_reduce':
        return '天劫减免中';
      default:
        return '效果激活';
    }
  }
}
