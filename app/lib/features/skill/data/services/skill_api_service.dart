import '../../../../core/network/api_client.dart';

/// 技能 API 服务
class SkillApiService {
  final ApiClient _apiClient;

  SkillApiService(this._apiClient);

  /// 获取技能商店
  Future<List<Skill>> getSkillShop() async {
    final response = await _apiClient.get('/skill/shop');
    final data = response.data['data'] as List;
    return data.map((e) => Skill.fromJson(e)).toList();
  }

  /// 获取我的技能
  Future<List<UserSkill>> getMySkills() async {
    final response = await _apiClient.get('/skill/my');
    final data = response.data['data'] as List;
    return data.map((e) => UserSkill.fromJson(e)).toList();
  }

  /// 学习技能
  Future<UserSkill> learnSkill(String skillId) async {
    final response = await _apiClient.post('/skill/$skillId/learn');
    return UserSkill.fromJson(response.data['data']);
  }

  /// 升级技能
  Future<UserSkill> upgradeSkill(String skillId) async {
    final response = await _apiClient.post('/skill/$skillId/upgrade');
    return UserSkill.fromJson(response.data['data']);
  }

  /// 获取真气加成
  Future<QiBonuses> getQiBonuses() async {
    final response = await _apiClient.get('/skill/bonuses');
    return QiBonuses.fromJson(response.data['data']);
  }

  /// 获取技能详情
  Future<Skill> getSkillDetail(String skillId) async {
    final response = await _apiClient.get('/skill/$skillId');
    return Skill.fromJson(response.data['data']);
  }
}

/// 技能
class Skill {
  final String id;
  final String name;
  final String description;
  final String category; // attack, defense, support, speed
  final int level;
  final int price;
  final int levelBonus; // 每级加成
  final String icon;
  final bool isLearned;
  final int userLevel; // 用户学习后的等级

  Skill({
    required this.id,
    required this.name,
    required this.description,
    required this.category,
    required this.level,
    required this.price,
    required this.levelBonus,
    required this.icon,
    this.isLearned = false,
    this.userLevel = 0,
  });

  factory Skill.fromJson(Map<String, dynamic> json) {
    return Skill(
      id: json['id'] as String,
      name: json['name'] as String,
      description: json['description'] as String? ?? '',
      category: json['category'] as String? ?? 'support',
      level: json['level'] as int? ?? 1,
      price: json['price'] as int? ?? 0,
      levelBonus: json['level_bonus'] as int? ?? 0,
      icon: json['icon'] as String? ?? '💪',
      isLearned: json['is_learned'] as bool? ?? false,
      userLevel: json['user_level'] as int? ?? 0,
    );
  }
}

/// 用户技能
class UserSkill {
  final String id;
  final String skillId;
  final String skillName;
  final int level;
  final int totalBonus;
  final String category;
  final int usedTrueQi;
  final DateTime learnedAt;

  UserSkill({
    required this.id,
    required this.skillId,
    required this.skillName,
    required this.level,
    required this.totalBonus,
    required this.category,
    required this.usedTrueQi,
    required this.learnedAt,
  });

  factory UserSkill.fromJson(Map<String, dynamic> json) {
    return UserSkill(
      id: json['id'] as String,
      skillId: json['skill_id'] as String,
      skillName: json['skill_name'] as String,
      level: json['level'] as int? ?? 1,
      totalBonus: json['total_bonus'] as int? ?? 0,
      category: json['category'] as String? ?? 'support',
      usedTrueQi: json['used_true_qi'] as int? ?? 0,
      learnedAt: DateTime.parse(json['learned_at'] as String),
    );
  }
}

/// 真气加成
class QiBonuses {
  final int totalBonus;
  final int attackBonus;
  final int defenseBonus;
  final int supportBonus;
  final int speedBonus;
  final List<SkillBonusDetail> details;

  QiBonuses({
    required this.totalBonus,
    required this.attackBonus,
    required this.defenseBonus,
    required this.supportBonus,
    required this.speedBonus,
    required this.details,
  });

  factory QiBonuses.fromJson(Map<String, dynamic> json) {
    return QiBonuses(
      totalBonus: json['total_bonus'] as int? ?? 0,
      attackBonus: json['attack_bonus'] as int? ?? 0,
      defenseBonus: json['defense_bonus'] as int? ?? 0,
      supportBonus: json['support_bonus'] as int? ?? 0,
      speedBonus: json['speed_bonus'] as int? ?? 0,
      details: (json['details'] as List?)
              ?.map((e) => SkillBonusDetail.fromJson(e))
              .toList() ??
          [],
    );
  }
}

/// 技能加成详情
class SkillBonusDetail {
  final String skillName;
  final int level;
  final int bonus;

  SkillBonusDetail({
    required this.skillName,
    required this.level,
    required this.bonus,
  });

  factory SkillBonusDetail.fromJson(Map<String, dynamic> json) {
    return SkillBonusDetail(
      skillName: json['skill_name'] as String,
      level: json['level'] as int,
      bonus: json['bonus'] as int,
    );
  }
}
