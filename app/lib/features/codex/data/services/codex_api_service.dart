import '../../../../core/network/api_client.dart';

/// 图鉴 API 服务
///
/// 对应服务端 /api/v1/codex
/// 提供全量武学与秘籍图鉴（含玩家状态），以及战力构成明细。
class CodexApiService {
  final ApiClient _apiClient;

  CodexApiService(this._apiClient);

  /// 全部武学图鉴
  Future<List<CodexMartialArt>> getMartialArts() async {
    final response = await _apiClient.get('/codex/martial-arts');
    final data = response.data['data'] as List;
    return data
        .map((e) => CodexMartialArt.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// 单门武学详情
  Future<CodexMartialArt> getMartialArt(String skillId) async {
    final response = await _apiClient.get('/codex/martial-arts/$skillId');
    return CodexMartialArt.fromJson(
      response.data['data'] as Map<String, dynamic>,
    );
  }

  /// 全部秘籍图鉴
  Future<List<CodexManual>> getManuals() async {
    final response = await _apiClient.get('/codex/manuals');
    final data = response.data['data'] as List;
    return data
        .map((e) => CodexManual.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// 战力构成明细
  Future<PowerBreakdown> getPowerBreakdown() async {
    final response = await _apiClient.get('/codex/power-breakdown');
    return PowerBreakdown.fromJson(
      response.data['data'] as Map<String, dynamic>,
    );
  }
}

/// 图鉴中的武学（含玩家状态）
class CodexMartialArt {
  final String skillId;
  final String name;
  final String description;
  final String type;
  final String effectType;
  final double effectValue;
  /// 当前等级下的实际效果
  final double currentEffect;
  final String rarity;
  final int requiredRealm;
  final String? requiredSect;
  /// 归属门派名称
  final String? sectName;
  final int maxLevel;
  final int levelCost;
  final String? iconPath;
  final bool learned;
  final int level;
  final bool maxed;
  final bool realmOk;
  final bool manualOwned;
  final bool canTrain;
  final bool affordable;

  const CodexMartialArt({
    required this.skillId,
    required this.name,
    required this.description,
    required this.type,
    required this.effectType,
    required this.effectValue,
    required this.currentEffect,
    required this.rarity,
    required this.requiredRealm,
    this.requiredSect,
    this.sectName,
    required this.maxLevel,
    required this.levelCost,
    this.iconPath,
    required this.learned,
    required this.level,
    required this.maxed,
    required this.realmOk,
    required this.manualOwned,
    required this.canTrain,
    required this.affordable,
  });

  factory CodexMartialArt.fromJson(Map<String, dynamic> json) {
    return CodexMartialArt(
      skillId: json['skillId'] as String,
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      type: json['type'] as String? ?? 'internal',
      effectType: json['effectType'] as String? ?? 'attack',
      effectValue: _toDouble(json['effectValue']),
      currentEffect: _toDouble(json['currentEffect']),
      rarity: json['rarity'] as String? ?? 'common',
      requiredRealm: _toInt(json['requiredRealm']),
      requiredSect: json['requiredSect'] as String?,
      sectName: json['sectName'] as String?,
      maxLevel: _toInt(json['maxLevel']),
      levelCost: _toInt(json['levelCost']),
      iconPath: json['iconPath'] as String?,
      learned: json['learned'] as bool? ?? false,
      level: _toInt(json['level']),
      maxed: json['maxed'] as bool? ?? false,
      realmOk: json['realmOk'] as bool? ?? false,
      manualOwned: json['manualOwned'] as bool? ?? false,
      canTrain: json['canTrain'] as bool? ?? false,
      affordable: json['affordable'] as bool? ?? false,
    );
  }

  /// 稀有度展示名
  String get rarityLabel {
    switch (rarity) {
      case 'legend':
        return '传说';
      case 'epic':
        return '史诗';
      case 'rare':
        return '稀有';
      case 'fine':
        return '精良';
      default:
        return '普通';
    }
  }

  /// 效果类型展示名
  String get effectLabel {
    switch (effectType) {
      case 'attack':
        return '攻击';
      case 'defense':
        return '防御';
      case 'qi_rate':
        return '修为速率';
      case 'crit':
        return '暴击';
      case 'hp':
        return '气血';
      case 'pierce':
        return '破防';
      case 'dodge':
        return '身法';
      case 'exp_rate':
        return '修炼效率';
      default:
        return effectType;
    }
  }

  /// 武学类型展示名
  String get typeLabel {
    switch (type) {
      case 'internal':
        return '内功';
      case 'external':
        return '外功';
      case 'light_skill':
        return '轻功';
      case 'secret':
        return '秘技';
      case 'weapon':
        return '兵器';
      default:
        return type;
    }
  }
}

/// 图鉴中的秘籍（含玩家状态）
class CodexManual {
  final String manualId;
  final String name;
  final String description;
  final String skillId;
  final String skillName;
  final String rarity;
  final int requiredRealm;
  final String? iconPath;
  final int price;
  final String priceCurrency;
  final String? dropFrom;
  final String? dropFromName;
  final bool owned;
  final bool skillLearned;
  final bool realmOk;
  final bool usable;

  const CodexManual({
    required this.manualId,
    required this.name,
    required this.description,
    required this.skillId,
    required this.skillName,
    required this.rarity,
    required this.requiredRealm,
    this.iconPath,
    required this.price,
    required this.priceCurrency,
    this.dropFrom,
    this.dropFromName,
    required this.owned,
    required this.skillLearned,
    required this.realmOk,
    required this.usable,
  });

  factory CodexManual.fromJson(Map<String, dynamic> json) {
    return CodexManual(
      manualId: json['manualId'] as String,
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      skillId: json['skillId'] as String? ?? '',
      skillName: json['skillName'] as String? ?? '',
      rarity: json['rarity'] as String? ?? 'common',
      requiredRealm: _toInt(json['requiredRealm']),
      iconPath: json['iconPath'] as String?,
      price: _toInt(json['price']),
      priceCurrency: json['priceCurrency'] as String? ?? 'silver',
      dropFrom: json['dropFrom'] as String?,
      dropFromName: json['dropFromName'] as String?,
      owned: json['owned'] as bool? ?? false,
      skillLearned: json['skillLearned'] as bool? ?? false,
      realmOk: json['realmOk'] as bool? ?? false,
      usable: json['usable'] as bool? ?? false,
    );
  }

  /// 稀有度展示名
  String get rarityLabel {
    switch (rarity) {
      case 'legend':
        return '传说';
      case 'epic':
        return '史诗';
      case 'rare':
        return '稀有';
      case 'fine':
        return '精良';
      default:
        return '普通';
    }
  }

  /// 货币展示名
  String get currencyLabel {
    switch (priceCurrency) {
      case 'gold':
        return '金币';
      case 'copper':
        return '铜钱';
      default:
        return '银两';
    }
  }
}

/// 战力构成明细
class PowerBreakdown {
  final int power;
  final int attack;
  final int defense;
  final int hp;
  final int qiRate;
  final List<PowerContribution> contributions;

  const PowerBreakdown({
    required this.power,
    required this.attack,
    required this.defense,
    required this.hp,
    required this.qiRate,
    required this.contributions,
  });

  factory PowerBreakdown.fromJson(Map<String, dynamic> json) {
    final contributions = (json['contributions'] as List? ?? [])
        .map((e) => PowerContribution.fromJson(e as Map<String, dynamic>))
        .toList();
    return PowerBreakdown(
      power: _toInt(json['power']),
      attack: _toInt(json['attack']),
      defense: _toInt(json['defense']),
      hp: _toInt(json['hp']),
      qiRate: _toInt(json['qiRate']),
      contributions: contributions,
    );
  }
}

/// 单个战力来源
class PowerContribution {
  final String source;
  final String effectType;
  final double value;

  const PowerContribution({
    required this.source,
    required this.effectType,
    required this.value,
  });

  factory PowerContribution.fromJson(Map<String, dynamic> json) {
    return PowerContribution(
      source: json['source'] as String? ?? '',
      effectType: json['effectType'] as String? ?? 'attack',
      value: _toDouble(json['value']),
    );
  }

  /// 效果类型展示名
  String get effectLabel {
    switch (effectType) {
      case 'attack':
        return '攻击';
      case 'defense':
        return '防御';
      case 'qi_rate':
        return '修为速率';
      case 'crit':
        return '暴击';
      case 'hp':
        return '气血';
      case 'pierce':
        return '破防';
      case 'dodge':
        return '身法';
      case 'exp_rate':
        return '修炼效率';
      default:
        return effectType;
    }
  }
}

// ---------- 解析工具 ----------

int _toInt(dynamic value) {
  if (value == null) return 0;
  if (value is int) return value;
  if (value is num) return value.toInt();
  return int.tryParse(value.toString()) ?? 0;
}

double _toDouble(dynamic value) {
  if (value == null) return 0;
  if (value is double) return value;
  if (value is num) return value.toDouble();
  return double.tryParse(value.toString()) ?? 0;
}
