import '../../../../core/network/api_client.dart';

/// 武侠境界 API 服务（Phase 3.1）
///
/// 与既有的 `/realm`（修仙境界，健康数据驱动）并存：
/// 修仙境界卡在真人真机数据上，武侠境界由放置产出的修为驱动。
class WuxingRealmApiService {
  final ApiClient _apiClient;

  WuxingRealmApiService(this._apiClient);

  /// 获取当前境界信息
  Future<WuxingRealmInfo> getRealm() async {
    final response = await _apiClient.get('/wuxing-realm');
    return WuxingRealmInfo.fromJson(response.data['data'] as Map<String, dynamic>);
  }

  /// 突破
  Future<BreakthroughOutcome> breakthrough() async {
    final response = await _apiClient.post('/wuxing-realm/breakthrough');
    return BreakthroughOutcome.fromJson(response.data['data'] as Map<String, dynamic>);
  }

  /// 全部 15 阶配置
  Future<List<WuxingRealmTier>> getTiers() async {
    final response = await _apiClient.get('/wuxing-realm/tiers');
    final data = response.data['data'] as Map<String, dynamic>;
    final tiers = data['tiers'] as List;
    return tiers
        .map((e) => WuxingRealmTier.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// 突破历史
  Future<List<BreakthroughRecord>> getHistory({int limit = 20}) async {
    final response = await _apiClient.get(
      '/wuxing-realm/history',
      queryParameters: {'limit': limit},
    );
    final data = response.data['data'] as List;
    return data
        .map((e) => BreakthroughRecord.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// 结算放置收益
  ///
  /// 服务端返回 `{ settle: {...}, realm: {...} }`，此处只取 settle 部分。
  Future<SettleOutcome> settle() async {
    final response = await _apiClient.get('/wuxing-realm/settle');
    final data = response.data['data'] as Map<String, dynamic>;
    return SettleOutcome.fromJson(
      (data['settle'] as Map?)?.cast<String, dynamic>() ?? {},
    );
  }
}

/// 境界属性
class RealmStats {
  final int attack;
  final int defense;
  final int hp;
  final int qiRate;

  RealmStats({
    required this.attack,
    required this.defense,
    required this.hp,
    required this.qiRate,
  });

  factory RealmStats.fromJson(Map<String, dynamic> json) {
    return RealmStats(
      attack: (json['attack'] as num?)?.toInt() ?? 0,
      defense: (json['defense'] as num?)?.toInt() ?? 0,
      hp: (json['hp'] as num?)?.toInt() ?? 0,
      qiRate: (json['qiRate'] as num?)?.toInt() ?? 0,
    );
  }
}

/// 境界阶配置
class WuxingRealmTier {
  final int level;
  final String name;
  final String nameEn;
  final String stage;
  final String stageName;
  final String layerName;
  final String description;
  final int qiRequired;
  final double successRate;
  final double failureLossRate;
  final int insightPerFailure;
  final double insightRateBonus;
  final int sectAccessLevel;
  final RealmStats stats;

  WuxingRealmTier({
    required this.level,
    required this.name,
    required this.nameEn,
    required this.stage,
    required this.stageName,
    required this.layerName,
    required this.description,
    required this.qiRequired,
    required this.successRate,
    required this.failureLossRate,
    required this.insightPerFailure,
    required this.insightRateBonus,
    required this.sectAccessLevel,
    required this.stats,
  });

  factory WuxingRealmTier.fromJson(Map<String, dynamic> json) {
    return WuxingRealmTier(
      level: (json['level'] as num?)?.toInt() ?? 0,
      name: json['name'] as String? ?? '',
      nameEn: json['nameEn'] as String? ?? '',
      stage: json['stage'] as String? ?? '',
      stageName: json['stageName'] as String? ?? '',
      layerName: json['layerName'] as String? ?? '',
      description: json['description'] as String? ?? '',
      qiRequired: (json['qiRequired'] as num?)?.toInt() ?? 0,
      successRate: (json['successRate'] as num?)?.toDouble() ?? 0,
      failureLossRate: (json['failureLossRate'] as num?)?.toDouble() ?? 0,
      insightPerFailure: (json['insightPerFailure'] as num?)?.toInt() ?? 0,
      insightRateBonus: (json['insightRateBonus'] as num?)?.toDouble() ?? 0,
      sectAccessLevel: (json['sectAccessLevel'] as num?)?.toInt() ?? 0,
      stats: RealmStats.fromJson(
        (json['stats'] as Map?)?.cast<String, dynamic>() ?? {},
      ),
    );
  }
}

/// 当前境界信息
class WuxingRealmInfo {
  final int realmLevel;
  final String realmName;
  final String stage;
  final String stageName;
  final double cultivationExp;
  final int insight;
  final int breakthroughAttempts;
  final int successCount;
  final int failCount;
  final int maxLevel;
  final bool isMax;
  final WuxingRealmTier current;
  final WuxingRealmTier? next;
  final double? nextRate;
  final RealmStats stats;

  WuxingRealmInfo({
    required this.realmLevel,
    required this.realmName,
    required this.stage,
    required this.stageName,
    required this.cultivationExp,
    required this.insight,
    required this.breakthroughAttempts,
    required this.successCount,
    required this.failCount,
    required this.maxLevel,
    required this.isMax,
    required this.current,
    this.next,
    this.nextRate,
    required this.stats,
  });

  /// 修为进度（0-1）
  double get expProgress {
    final need = next?.qiRequired ?? 0;
    if (need <= 0) return 1;
    final v = (cultivationExp / need).clamp(0.0, 1.0);
    return v;
  }

  /// 修为是否足够突破
  bool get canBreakthrough {
    final need = next?.qiRequired ?? 0;
    return !isMax && cultivationExp >= need;
  }

  factory WuxingRealmInfo.fromJson(Map<String, dynamic> json) {
    return WuxingRealmInfo(
      realmLevel: (json['realmLevel'] as num?)?.toInt() ?? 0,
      realmName: json['realmName'] as String? ?? '',
      stage: json['stage'] as String? ?? '',
      stageName: json['stageName'] as String? ?? '',
      cultivationExp: (json['cultivationExp'] as num?)?.toDouble() ?? 0,
      insight: (json['insight'] as num?)?.toInt() ?? 0,
      breakthroughAttempts: (json['breakthroughAttempts'] as num?)?.toInt() ?? 0,
      successCount: (json['successCount'] as num?)?.toInt() ?? 0,
      failCount: (json['failCount'] as num?)?.toInt() ?? 0,
      maxLevel: (json['maxLevel'] as num?)?.toInt() ?? 14,
      isMax: json['isMax'] as bool? ?? false,
      current: WuxingRealmTier.fromJson(
        (json['current'] as Map?)?.cast<String, dynamic>() ?? {},
      ),
      next: json['next'] != null
          ? WuxingRealmTier.fromJson(
              (json['next'] as Map).cast<String, dynamic>())
          : null,
      nextRate: (json['nextRate'] as num?)?.toDouble(),
      stats: RealmStats.fromJson(
        (json['stats'] as Map?)?.cast<String, dynamic>() ?? {},
      ),
    );
  }
}

/// 突破结果
class BreakthroughOutcome {
  final bool success;
  final int fromRealm;
  final int toRealm;
  final String fromName;
  final String toName;
  final double rate;
  final double roll;
  final double costExp;
  final double lostExp;
  final int insightGained;
  final double remainingExp;
  final String message;
  final RealmStats? stats;

  BreakthroughOutcome({
    required this.success,
    required this.fromRealm,
    required this.toRealm,
    required this.fromName,
    required this.toName,
    required this.rate,
    required this.roll,
    required this.costExp,
    required this.lostExp,
    required this.insightGained,
    required this.remainingExp,
    required this.message,
    this.stats,
  });

  factory BreakthroughOutcome.fromJson(Map<String, dynamic> json) {
    return BreakthroughOutcome(
      success: json['success'] as bool? ?? false,
      fromRealm: (json['fromRealm'] as num?)?.toInt() ?? 0,
      toRealm: (json['toRealm'] as num?)?.toInt() ?? 0,
      fromName: json['fromName'] as String? ?? '',
      toName: json['toName'] as String? ?? '',
      rate: (json['rate'] as num?)?.toDouble() ?? 0,
      roll: (json['roll'] as num?)?.toDouble() ?? 0,
      costExp: (json['costExp'] as num?)?.toDouble() ?? 0,
      lostExp: (json['lostExp'] as num?)?.toDouble() ?? 0,
      insightGained: (json['insightGained'] as num?)?.toInt() ?? 0,
      remainingExp: (json['remainingExp'] as num?)?.toDouble() ?? 0,
      message: json['message'] as String? ?? '',
      stats: json['stats'] != null
          ? RealmStats.fromJson((json['stats'] as Map).cast<String, dynamic>())
          : null,
    );
  }
}

/// 突破历史记录
class BreakthroughRecord {
  final int fromRealm;
  final int toRealm;
  final bool success;
  final double rate;
  final double costExp;
  final double lostExp;
  final int insightGained;
  final DateTime createdAt;

  BreakthroughRecord({
    required this.fromRealm,
    required this.toRealm,
    required this.success,
    required this.rate,
    required this.costExp,
    required this.lostExp,
    required this.insightGained,
    required this.createdAt,
  });

  factory BreakthroughRecord.fromJson(Map<String, dynamic> json) {
    return BreakthroughRecord(
      fromRealm: (json['from_realm'] as num?)?.toInt() ?? 0,
      toRealm: (json['to_realm'] as num?)?.toInt() ?? 0,
      success: (json['success'] as num?)?.toInt() == 1,
      rate: (json['rate'] as num?)?.toDouble() ?? 0,
      costExp: (json['cost_exp'] as num?)?.toDouble() ?? 0,
      lostExp: (json['lost_exp'] as num?)?.toDouble() ?? 0,
      insightGained: (json['insight_gained'] as num?)?.toInt() ?? 0,
      createdAt: DateTime.tryParse(json['created_at'] as String? ?? '') ??
          DateTime.now(),
    );
  }
}

/// 结算结果
class SettleOutcome {
  final double cultivationExp;
  final double gainedExp;
  final double offlineHours;
  final bool capped;

  SettleOutcome({
    required this.cultivationExp,
    required this.gainedExp,
    required this.offlineHours,
    required this.capped,
  });

  factory SettleOutcome.fromJson(Map<String, dynamic> json) {
    return SettleOutcome(
      cultivationExp: (json['cultivationExp'] as num?)?.toDouble() ?? 0,
      gainedExp: (json['gainedExp'] as num?)?.toDouble() ?? 0,
      offlineHours: (json['offlineHours'] as num?)?.toDouble() ?? 0,
      capped: json['capped'] as bool? ?? false,
    );
  }
}
