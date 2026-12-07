import '../../../../core/network/api_client.dart';

/// 江湖（放置武侠）API 服务
///
/// 对应服务端 /api/v1/jianghu
class JianghuApiService {
  final ApiClient _apiClient;

  JianghuApiService(this._apiClient);

  /// 获取江湖状态（服务端会先结算离线收益）
  Future<JianghuStatus> getStatus() async {
    final response = await _apiClient.get('/jianghu/status');
    return JianghuStatus.fromJson(response.data['data'] as Map<String, dynamic>);
  }

  /// 单独结算（轮询用，返回本次获得的修为）
  Future<SettleResult> settle() async {
    final response = await _apiClient.post('/jianghu/settle');
    return SettleResult.fromJson(response.data['data'] as Map<String, dynamic>);
  }

  /// 地图与副本列表
  Future<List<JianghuMap>> getMaps() async {
    final response = await _apiClient.get('/jianghu/maps');
    final data = response.data['data'] as List;
    return data
        .map((e) => JianghuMap.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// 进入副本（挂机挑战）
  Future<JianghuStatus> enterDungeon(String dungeonId) async {
    final response = await _apiClient.post('/jianghu/dungeon/$dungeonId/enter');
    return JianghuStatus.fromJson(response.data['data'] as Map<String, dynamic>);
  }

  /// 我已修习的武学
  Future<List<MartialArt>> getMyMartialArts() async {
    final response = await _apiClient.get('/jianghu/martial-arts');
    final data = response.data['data'] as List;
    return data
        .map((e) => MartialArt.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// 修炼武学（消耗修为提升等级）
  Future<TrainResult> train(String skillId) async {
    final response = await _apiClient.post('/jianghu/martial-arts/$skillId/train');
    return TrainResult.fromJson(response.data['data'] as Map<String, dynamic>);
  }

  /// 我持有的秘籍
  Future<List<OwnedManual>> getMyManuals() async {
    final response = await _apiClient.get('/jianghu/manuals');
    final data = response.data['data'] as List;
    return data
        .map((e) => OwnedManual.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// 使用秘籍（解锁武学）
  Future<UseManualResult> useManual(String manualId) async {
    final response = await _apiClient.post('/jianghu/manuals/$manualId/use');
    return UseManualResult.fromJson(response.data['data'] as Map<String, dynamic>);
  }
}

/// 江湖状态
class JianghuStatus {
  final int realmLevel;
  final String realmName;
  final String? sectId;
  final double cultivationExp;
  final int power;
  final int attack;
  final int defense;
  final int hp;
  final int qiRate;
  final String? currentMap;
  final String? currentDungeon;
  final int settledMinutes;
  final int gainedExp;
  final bool capped;
  final DateTime? lastSettledAt;
  final DateTime? pendingDungeonEndsAt;

  const JianghuStatus({
    required this.realmLevel,
    required this.realmName,
    this.sectId,
    required this.cultivationExp,
    required this.power,
    required this.attack,
    required this.defense,
    required this.hp,
    required this.qiRate,
    this.currentMap,
    this.currentDungeon,
    required this.settledMinutes,
    required this.gainedExp,
    required this.capped,
    this.lastSettledAt,
    this.pendingDungeonEndsAt,
  });

  factory JianghuStatus.fromJson(Map<String, dynamic> json) {
    return JianghuStatus(
      realmLevel: _toInt(json['realmLevel']),
      realmName: json['realmName'] as String? ?? '凡人',
      sectId: json['sectId'] as String?,
      cultivationExp: _toDouble(json['cultivationExp']),
      power: _toInt(json['power']),
      attack: _toInt(json['attack']),
      defense: _toInt(json['defense']),
      hp: _toInt(json['hp']),
      qiRate: _toInt(json['qiRate']),
      currentMap: json['currentMap'] as String?,
      currentDungeon: json['currentDungeon'] as String?,
      settledMinutes: _toInt(json['settledMinutes']),
      gainedExp: _toInt(json['gainedExp']),
      capped: json['capped'] as bool? ?? false,
      lastSettledAt: _toDate(json['lastSettledAt']),
      pendingDungeonEndsAt: _toDate(json['pendingDungeonEndsAt']),
    );
  }
}

/// 结算结果
class SettleResult {
  final int gainedExp;
  final int settledMinutes;
  final double cultivationExp;
  final int power;
  final bool capped;

  const SettleResult({
    required this.gainedExp,
    required this.settledMinutes,
    required this.cultivationExp,
    required this.power,
    required this.capped,
  });

  factory SettleResult.fromJson(Map<String, dynamic> json) {
    return SettleResult(
      gainedExp: _toInt(json['gainedExp']),
      settledMinutes: _toInt(json['settledMinutes']),
      cultivationExp: _toDouble(json['cultivationExp']),
      power: _toInt(json['power']),
      capped: json['capped'] as bool? ?? false,
    );
  }
}

/// 地图（含副本）
class JianghuMap {
  final String id;
  final String name;
  final String description;
  final int requiredRealm;
  final List<JianghuDungeon> dungeons;

  const JianghuMap({
    required this.id,
    required this.name,
    required this.description,
    required this.requiredRealm,
    required this.dungeons,
  });

  factory JianghuMap.fromJson(Map<String, dynamic> json) {
    final dungeons = (json['dungeons'] as List? ?? [])
        .map((e) => JianghuDungeon.fromJson(e as Map<String, dynamic>))
        .toList();
    return JianghuMap(
      id: json['id'] as String,
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      requiredRealm: _toInt(json['required_realm'] ?? json['requiredRealm']),
      dungeons: dungeons,
    );
  }
}

/// 副本
class JianghuDungeon {
  final String id;
  final String mapId;
  final String name;
  final String description;
  final int requiredRealm;
  final int recommendedPower;
  final int baseExpReward;
  final int baseSilver;
  final int durationSeconds;
  final int maxDailyRuns;
  final int difficulty;

  const JianghuDungeon({
    required this.id,
    required this.mapId,
    required this.name,
    required this.description,
    required this.requiredRealm,
    required this.recommendedPower,
    required this.baseExpReward,
    required this.baseSilver,
    required this.durationSeconds,
    required this.maxDailyRuns,
    required this.difficulty,
  });

  factory JianghuDungeon.fromJson(Map<String, dynamic> json) {
    return JianghuDungeon(
      id: json['id'] as String,
      mapId: json['map_id'] as String? ?? '',
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      requiredRealm: _toInt(json['required_realm']),
      recommendedPower: _toInt(json['recommended_power']),
      baseExpReward: _toInt(json['base_exp_reward']),
      baseSilver: _toInt(json['base_silver']),
      durationSeconds: _toInt(json['duration_seconds']),
      maxDailyRuns: _toInt(json['max_daily_runs']),
      difficulty: _toInt(json['difficulty']),
    );
  }
}

/// 已修习的武学
class MartialArt {
  final String skillId;
  final String name;
  final String description;
  final String type;
  final String effectType;
  final double effectValue;
  final String rarity;
  final String? iconPath;
  final int level;
  final int maxLevel;
  final int levelCost;
  final String? requiredSect;

  const MartialArt({
    required this.skillId,
    required this.name,
    required this.description,
    required this.type,
    required this.effectType,
    required this.effectValue,
    required this.rarity,
    this.iconPath,
    required this.level,
    required this.maxLevel,
    required this.levelCost,
    this.requiredSect,
  });

  factory MartialArt.fromJson(Map<String, dynamic> json) {
    return MartialArt(
      skillId: json['skillId'] as String,
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      type: json['type'] as String? ?? 'internal',
      effectType: json['effectType'] as String? ?? 'attack',
      effectValue: _toDouble(json['effectValue']),
      rarity: json['rarity'] as String? ?? 'common',
      iconPath: json['iconPath'] as String?,
      level: _toInt(json['level']),
      maxLevel: _toInt(json['maxLevel']),
      levelCost: _toInt(json['levelCost']),
      requiredSect: json['requiredSect'] as String?,
    );
  }

  /// 稀有度对应的展示名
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

  /// 效果类型对应的展示名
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

  /// 升到下一级所需修为（与服务端 idle.service 的公式一致）
  int get nextLevelCost {
    double result = levelCost.toDouble();
    for (int i = 1; i < level; i++) {
      result *= 1.5;
    }
    return result.round();
  }
}

/// 修炼结果
class TrainResult {
  final String skillId;
  final int level;
  final int maxLevel;
  final int expSpent;
  final double expLeft;

  const TrainResult({
    required this.skillId,
    required this.level,
    required this.maxLevel,
    required this.expSpent,
    required this.expLeft,
  });

  factory TrainResult.fromJson(Map<String, dynamic> json) {
    return TrainResult(
      skillId: json['skillId'] as String,
      level: _toInt(json['level']),
      maxLevel: _toInt(json['maxLevel']),
      expSpent: _toInt(json['expSpent']),
      expLeft: _toDouble(json['expLeft']),
    );
  }
}

/// 已持有的秘籍
class OwnedManual {
  final String manualId;
  final String name;
  final String description;
  final String skillId;
  final String rarity;
  final int requiredRealm;
  final String? iconPath;

  const OwnedManual({
    required this.manualId,
    required this.name,
    required this.description,
    required this.skillId,
    required this.rarity,
    required this.requiredRealm,
    this.iconPath,
  });

  factory OwnedManual.fromJson(Map<String, dynamic> json) {
    return OwnedManual(
      manualId: json['manualId'] as String,
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      skillId: json['skillId'] as String? ?? '',
      rarity: json['rarity'] as String? ?? 'common',
      requiredRealm: _toInt(json['requiredRealm']),
      iconPath: json['iconPath'] as String?,
    );
  }
}

/// 使用秘籍结果
class UseManualResult {
  final String manualId;
  final String skillId;
  final String skillName;
  final bool alreadyOwned;

  const UseManualResult({
    required this.manualId,
    required this.skillId,
    required this.skillName,
    required this.alreadyOwned,
  });

  factory UseManualResult.fromJson(Map<String, dynamic> json) {
    return UseManualResult(
      manualId: json['manualId'] as String,
      skillId: json['skillId'] as String,
      skillName: json['skillName'] as String? ?? '',
      alreadyOwned: json['alreadyOwned'] as bool? ?? false,
    );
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

DateTime? _toDate(dynamic value) {
  if (value == null) return null;
  return DateTime.tryParse(value.toString());
}
