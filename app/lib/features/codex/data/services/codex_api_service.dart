import '../../../../core/network/api_client.dart';

/// 图鉴 API 服务（Phase 2）
class CodexApiService {
  final ApiClient _apiClient;

  CodexApiService(this._apiClient);

  /// 武学图鉴
  Future<List<CodexMartialArt>> getMartialArts() async {
    final response = await _apiClient.get('/codex/martial-arts');
    final data = response.data['data'] as List;
    return data
        .map((e) => CodexMartialArt.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// 秘籍图鉴
  Future<List<CodexManual>> getManuals() async {
    final response = await _apiClient.get('/codex/manuals');
    final data = response.data['data'] as List;
    return data
        .map((e) => CodexManual.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// 战力构成
  Future<PowerBreakdown> getPower() async {
    final response = await _apiClient.get('/codex/power');
    return PowerBreakdown.fromJson(
      response.data['data'] as Map<String, dynamic>,
    );
  }
}

/// 图鉴中的武学
class CodexMartialArt {
  final String skillId;
  final String name;
  final String description;
  final String type;
  final String effectType;
  final String rarity;
  final String sectId;
  final String sectName;
  final int realmRequired;
  final int maxLevel;
  final bool learned;
  final int level;
  final bool maxed;
  final bool realmOk;
  final int levelCost;

  CodexMartialArt({
    required this.skillId,
    required this.name,
    required this.description,
    required this.type,
    required this.effectType,
    required this.rarity,
    required this.sectId,
    required this.sectName,
    required this.realmRequired,
    required this.maxLevel,
    required this.learned,
    required this.level,
    required this.maxed,
    required this.realmOk,
    required this.levelCost,
  });

  factory CodexMartialArt.fromJson(Map<String, dynamic> json) {
    return CodexMartialArt(
      skillId: json['skillId'] as String? ?? '',
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      type: json['type'] as String? ?? '',
      effectType: json['effectType'] as String? ?? '',
      rarity: json['rarity'] as String? ?? 'common',
      sectId: json['sectId'] as String? ?? '',
      sectName: json['sectName'] as String? ?? '',
      realmRequired: (json['realmRequired'] as num?)?.toInt() ?? 0,
      maxLevel: (json['maxLevel'] as num?)?.toInt() ?? 10,
      learned: json['learned'] as bool? ?? false,
      level: (json['level'] as num?)?.toInt() ?? 0,
      maxed: json['maxed'] as bool? ?? false,
      realmOk: json['realmOk'] as bool? ?? false,
      levelCost: (json['levelCost'] as num?)?.toInt() ?? 0,
    );
  }
}

/// 图鉴中的秘籍
class CodexManual {
  final String manualId;
  final String name;
  final String description;
  final String skillId;
  final String skillName;
  final String rarity;
  final int realmRequired;
  final int price;
  final String priceCurrency;
  final bool owned;
  final bool skillLearned;
  final bool realmOk;
  final bool usable;
  final String? dropFromName;

  CodexManual({
    required this.manualId,
    required this.name,
    required this.description,
    required this.skillId,
    required this.skillName,
    required this.rarity,
    required this.realmRequired,
    required this.price,
    required this.priceCurrency,
    required this.owned,
    required this.skillLearned,
    required this.realmOk,
    required this.usable,
    this.dropFromName,
  });

  factory CodexManual.fromJson(Map<String, dynamic> json) {
    return CodexManual(
      manualId: json['manualId'] as String? ?? '',
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      skillId: json['skillId'] as String? ?? '',
      skillName: json['skillName'] as String? ?? '',
      rarity: json['rarity'] as String? ?? 'common',
      realmRequired: (json['realmRequired'] as num?)?.toInt() ?? 0,
      price: (json['price'] as num?)?.toInt() ?? 0,
      priceCurrency: json['priceCurrency'] as String? ?? 'copper',
      owned: json['owned'] as bool? ?? false,
      skillLearned: json['skillLearned'] as bool? ?? false,
      realmOk: json['realmOk'] as bool? ?? false,
      usable: json['usable'] as bool? ?? false,
      dropFromName: json['dropFromName'] as String?,
    );
  }
}

/// 战力构成
class PowerBreakdown {
  final int attack;
  final int defense;
  final int hp;
  final int qiRate;
  final int power;
  final int realmContribution;
  final int skillContribution;
  final int factionContribution;
  final double factionBonus;
  final String? factionId;

  PowerBreakdown({
    required this.attack,
    required this.defense,
    required this.hp,
    required this.qiRate,
    required this.power,
    required this.realmContribution,
    required this.skillContribution,
    required this.factionContribution,
    required this.factionBonus,
    this.factionId,
  });

  factory PowerBreakdown.fromJson(Map<String, dynamic> json) {
    final c = (json['contributions'] as Map?)?.cast<String, dynamic>();
    return PowerBreakdown(
      attack: (json['attack'] as num?)?.toInt() ?? 0,
      defense: (json['defense'] as num?)?.toInt() ?? 0,
      hp: (json['hp'] as num?)?.toInt() ?? 0,
      qiRate: (json['qiRate'] as num?)?.toInt() ?? 0,
      power: (json['power'] as num?)?.toInt() ?? 0,
      realmContribution: (c?['realm'] as num?)?.toInt() ?? 0,
      skillContribution: (c?['skills'] as num?)?.toInt() ?? 0,
      factionContribution: (c?['faction'] as num?)?.toInt() ?? 0,
      factionBonus: (json['factionBonus'] as num?)?.toDouble() ?? 1,
      factionId: json['factionId'] as String?,
    );
  }
}
