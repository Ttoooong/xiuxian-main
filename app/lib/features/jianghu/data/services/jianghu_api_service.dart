import '../../../../core/network/api_client.dart';

/// 江湖 API 服务（Phase 1）
class JianghuApiService {
  final ApiClient _apiClient;

  JianghuApiService(this._apiClient);

  /// 江湖总状态
  Future<JianghuStatus> getStatus() async {
    final response = await _apiClient.get('/jianghu/status');
    return JianghuStatus.fromJson(response.data['data'] as Map<String, dynamic>);
  }

  /// 结算放置收益
  Future<SettleInfo> settle() async {
    final response = await _apiClient.post('/jianghu/settle');
    return SettleInfo.fromJson(response.data['data'] as Map<String, dynamic>);
  }

  /// 地图与副本
  Future<List<JianghuMap>> getMaps() async {
    final response = await _apiClient.get('/jianghu/maps');
    final data = response.data['data'] as Map<String, dynamic>;
    final maps = data['maps'] as List;
    return maps
        .map((e) => JianghuMap.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// 进入副本（回合制战斗）
  Future<DungeonRunResult> enterDungeon(String dungeonId) async {
    final response = await _apiClient.post('/jianghu/dungeon/$dungeonId');
    return DungeonRunResult.fromJson(response.data['data'] as Map<String, dynamic>);
  }

  /// 我已习得的武学
  Future<List<MartialArt>> getMyMartialArts() async {
    final response = await _apiClient.get('/jianghu/martial-arts');
    final data = response.data['data'] as List;
    return data
        .map((e) => MartialArt.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// 修炼武学
  Future<TrainResult> train(String skillId) async {
    final response = await _apiClient.post('/jianghu/martial-arts/$skillId/train');
    return TrainResult.fromJson(response.data['data'] as Map<String, dynamic>);
  }

  /// 我拥有的秘籍
  Future<List<OwnedManual>> getMyManuals() async {
    final response = await _apiClient.get('/jianghu/manuals');
    final data = response.data['data'] as List;
    return data
        .map((e) => OwnedManual.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// 使用秘籍
  Future<UseManualResult> useManual(String manualId) async {
    final response = await _apiClient.post('/jianghu/manuals/$manualId/use');
    return UseManualResult.fromJson(response.data['data'] as Map<String, dynamic>);
  }
}

/// 江湖总状态
class JianghuStatus {
  final SettleInfo settle;
  final int realmLevel;
  final String realmName;
  final int power;
  final int attack;
  final int defense;
  final int hp;
  final int qiRate;
  final String? sectId;

  JianghuStatus({
    required this.settle,
    required this.realmLevel,
    required this.realmName,
    required this.power,
    required this.attack,
    required this.defense,
    required this.hp,
    required this.qiRate,
    this.sectId,
  });

  factory JianghuStatus.fromJson(Map<String, dynamic> json) {
    final power = (json['power'] as Map?)?.cast<String, dynamic>() ?? {};
    return JianghuStatus(
      settle: SettleInfo.fromJson(
        (json['settle'] as Map?)?.cast<String, dynamic>() ?? {},
      ),
      realmLevel:
          ((json['realm'] as Map?)?.cast<String, dynamic>()?['realmLevel'] as num?)
                  ?.toInt() ??
          0,
      realmName:
          (json['realm'] as Map?)?.cast<String, dynamic>()?['realmName'] as String? ??
          '',
      power: (power['power'] as num?)?.toInt() ?? 0,
      attack: (power['attack'] as num?)?.toInt() ?? 0,
      defense: (power['defense'] as num?)?.toInt() ?? 0,
      hp: (power['hp'] as num?)?.toInt() ?? 0,
      qiRate: (power['qiRate'] as num?)?.toInt() ?? 0,
      sectId: json['sectId'] as String?,
    );
  }
}

/// 结算信息
class SettleInfo {
  final double cultivationExp;
  final double gainedExp;
  final double offlineHours;
  final bool capped;

  SettleInfo({
    required this.cultivationExp,
    required this.gainedExp,
    required this.offlineHours,
    required this.capped,
  });

  factory SettleInfo.fromJson(Map<String, dynamic> json) {
    return SettleInfo(
      cultivationExp: (json['cultivationExp'] as num?)?.toDouble() ?? 0,
      gainedExp: (json['gainedExp'] as num?)?.toDouble() ?? 0,
      offlineHours: (json['offlineHours'] as num?)?.toDouble() ?? 0,
      capped: json['capped'] as bool? ?? false,
    );
  }
}

/// 地图
class JianghuMap {
  final String id;
  final String name;
  final String description;
  final int order;
  final int realmRequired;
  final int chapterNo;
  final bool unlocked;
  final List<JianghuDungeon> dungeons;

  JianghuMap({
    required this.id,
    required this.name,
    required this.description,
    required this.order,
    required this.realmRequired,
    required this.chapterNo,
    required this.unlocked,
    required this.dungeons,
  });

  factory JianghuMap.fromJson(Map<String, dynamic> json) {
    final dungeons = (json['dungeons'] as List?) ?? [];
    return JianghuMap(
      id: json['id'] as String? ?? '',
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      order: (json['order'] as num?)?.toInt() ?? 0,
      realmRequired: (json['realmRequired'] as num?)?.toInt() ?? 0,
      chapterNo: (json['chapterNo'] as num?)?.toInt() ?? 0,
      unlocked: json['unlocked'] as bool? ?? false,
      dungeons: dungeons
          .map((e) => JianghuDungeon.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }
}

/// 副本
class JianghuDungeon {
  final String id;
  final String name;
  final String description;
  final int realmRequired;
  final int powerRequired;
  final int dailyLimit;
  final String? monsterName;
  final int monsterLevel;
  final int monsterHp;

  JianghuDungeon({
    required this.id,
    required this.name,
    required this.description,
    required this.realmRequired,
    required this.powerRequired,
    required this.dailyLimit,
    this.monsterName,
    required this.monsterLevel,
    required this.monsterHp,
  });

  factory JianghuDungeon.fromJson(Map<String, dynamic> json) {
    final monster = (json['monster'] as Map?)?.cast<String, dynamic>();
    return JianghuDungeon(
      id: json['id'] as String? ?? '',
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      realmRequired: (json['realmRequired'] as num?)?.toInt() ?? 0,
      powerRequired: (json['powerRequired'] as num?)?.toInt() ?? 0,
      dailyLimit: (json['dailyLimit'] as num?)?.toInt() ?? 0,
      monsterName: monster?['name'] as String?,
      monsterLevel: (monster?['level'] as num?)?.toInt() ?? 0,
      monsterHp: (monster?['hp'] as num?)?.toInt() ?? 0,
    );
  }
}

/// 副本通关结果
class DungeonRunResult {
  final bool success;
  final String message;
  final String dungeonName;
  final bool cleared;
  final int exp;
  final int silver;
  final int gold;
  final int qi;
  final String? itemId;
  final List<BattleRound> battleLog;

  DungeonRunResult({
    required this.success,
    required this.message,
    required this.dungeonName,
    required this.cleared,
    required this.exp,
    required this.silver,
    required this.gold,
    required this.qi,
    this.itemId,
    required this.battleLog,
  });

  factory DungeonRunResult.fromJson(Map<String, dynamic> json) {
    final rewards = (json['rewards'] as Map?)?.cast<String, dynamic>();
    final log = (json['battleLog'] as List?) ?? [];
    return DungeonRunResult(
      success: json['success'] as bool? ?? false,
      message: json['message'] as String? ?? '',
      dungeonName: json['dungeonName'] as String? ?? '',
      cleared: json['cleared'] as bool? ?? false,
      exp: (rewards?['exp'] as num?)?.toInt() ?? 0,
      silver: (rewards?['silver'] as num?)?.toInt() ?? 0,
      gold: (rewards?['gold'] as num?)?.toInt() ?? 0,
      qi: (rewards?['qi'] as num?)?.toInt() ?? 0,
      itemId: rewards?['itemId'] as String?,
      battleLog: log
          .map((e) => BattleRound.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }
}

/// 战斗回合
class BattleRound {
  final int round;
  final String playerAction;
  final int playerDamage;
  final bool playerCritical;
  final String enemyAction;
  final int enemyDamage;
  final bool enemyCritical;
  final int playerHp;
  final int enemyHp;
  final int playerMaxHp;
  final int enemyMaxHp;

  BattleRound({
    required this.round,
    required this.playerAction,
    required this.playerDamage,
    required this.playerCritical,
    required this.enemyAction,
    required this.enemyDamage,
    required this.enemyCritical,
    required this.playerHp,
    required this.enemyHp,
    required this.playerMaxHp,
    required this.enemyMaxHp,
  });

  factory BattleRound.fromJson(Map<String, dynamic> json) {
    return BattleRound(
      round: (json['round'] as num?)?.toInt() ?? 0,
      playerAction: json['playerAction'] as String? ?? '',
      playerDamage: (json['playerDamage'] as num?)?.toInt() ?? 0,
      playerCritical: json['playerCritical'] as bool? ?? false,
      enemyAction: json['enemyAction'] as String? ?? '',
      enemyDamage: (json['enemyDamage'] as num?)?.toInt() ?? 0,
      enemyCritical: json['enemyCritical'] as bool? ?? false,
      playerHp: (json['playerHp'] as num?)?.toInt() ?? 0,
      enemyHp: (json['enemyHp'] as num?)?.toInt() ?? 0,
      playerMaxHp: (json['playerMaxHp'] as num?)?.toInt() ?? 0,
      enemyMaxHp: (json['enemyMaxHp'] as num?)?.toInt() ?? 0,
    );
  }
}

/// 已习得的武学
class MartialArt {
  final String skillId;
  final String name;
  final String description;
  final String type;
  final String effectType;
  final String rarity;
  final int level;
  final int maxLevel;
  final int realmRequired;

  MartialArt({
    required this.skillId,
    required this.name,
    required this.description,
    required this.type,
    required this.effectType,
    required this.rarity,
    required this.level,
    required this.maxLevel,
    required this.realmRequired,
  });

  bool get maxed => level >= maxLevel;

  factory MartialArt.fromJson(Map<String, dynamic> json) {
    return MartialArt(
      skillId: json['skillId'] as String? ?? '',
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      type: json['type'] as String? ?? '',
      effectType: json['effectType'] as String? ?? '',
      rarity: json['rarity'] as String? ?? 'common',
      level: (json['level'] as num?)?.toInt() ?? 0,
      maxLevel: (json['maxLevel'] as num?)?.toInt() ?? 10,
      realmRequired: (json['realmRequired'] as num?)?.toInt() ?? 0,
    );
  }
}

/// 修炼结果
class TrainResult {
  final bool success;
  final String message;
  final int level;
  final int maxLevel;
  final int costExp;
  final int remainingExp;

  TrainResult({
    required this.success,
    required this.message,
    required this.level,
    required this.maxLevel,
    required this.costExp,
    required this.remainingExp,
  });

  factory TrainResult.fromJson(Map<String, dynamic> json) {
    return TrainResult(
      success: json['success'] as bool? ?? false,
      message: json['message'] as String? ?? '',
      level: (json['level'] as num?)?.toInt() ?? 0,
      maxLevel: (json['maxLevel'] as num?)?.toInt() ?? 0,
      costExp: (json['costExp'] as num?)?.toInt() ?? 0,
      remainingExp: (json['remainingExp'] as num?)?.toInt() ?? 0,
    );
  }
}

/// 已拥有的秘籍
class OwnedManual {
  final String manualId;
  final String name;
  final String description;
  final String skillId;
  final String skillName;
  final String rarity;
  final int realmRequired;
  final bool learned;

  OwnedManual({
    required this.manualId,
    required this.name,
    required this.description,
    required this.skillId,
    required this.skillName,
    required this.rarity,
    required this.realmRequired,
    required this.learned,
  });

  factory OwnedManual.fromJson(Map<String, dynamic> json) {
    return OwnedManual(
      manualId: json['manualId'] as String? ?? '',
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      skillId: json['skillId'] as String? ?? '',
      skillName: json['skillName'] as String? ?? '',
      rarity: json['rarity'] as String? ?? 'common',
      realmRequired: (json['realmRequired'] as num?)?.toInt() ?? 0,
      learned: json['learned'] as bool? ?? false,
    );
  }
}

/// 使用秘籍结果
class UseManualResult {
  final bool success;
  final String message;
  final String skillName;

  UseManualResult({
    required this.success,
    required this.message,
    required this.skillName,
  });

  factory UseManualResult.fromJson(Map<String, dynamic> json) {
    return UseManualResult(
      success: json['success'] as bool? ?? false,
      message: json['message'] as String? ?? '',
      skillName: json['skillName'] as String? ?? '',
    );
  }
}
