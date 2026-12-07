import '../../../../core/network/api_client.dart';

/// 剧情 API 服务（Phase 3.3）
class StoryApiService {
  final ApiClient _apiClient;

  StoryApiService(this._apiClient);

  /// 章节列表（含玩家进度）
  Future<List<StoryChapter>> getChapters() async {
    final response = await _apiClient.get('/story/chapters');
    final data = response.data['data'] as List;
    return data
        .map((e) => StoryChapter.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// 某章的剧情节点
  Future<List<StoryNode>> getStories(String chapterId) async {
    final response = await _apiClient.get('/story/chapter/$chapterId');
    final data = response.data['data'] as List;
    return data
        .map((e) => StoryNode.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// 推进剧情
  Future<StoryAdvanceResult> advance(String storyId, String optionId) async {
    final response = await _apiClient.post(
      '/story/$storyId/advance',
      data: {'optionId': optionId},
    );
    return StoryAdvanceResult.fromJson(
      response.data['data'] as Map<String, dynamic>,
    );
  }

  /// 奇遇图鉴
  Future<List<EncounterEntry>> getEncounters() async {
    final response = await _apiClient.get('/story/encounters');
    final data = response.data['data'] as List;
    return data
        .map((e) => EncounterEntry.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// 选择奇遇选项
  Future<EncounterOutcome> chooseEncounter(
    String encounterId,
    String optionId,
  ) async {
    final response = await _apiClient.post(
      '/story/encounters/$encounterId/choose',
      data: {'optionId': optionId},
    );
    return EncounterOutcome.fromJson(
      response.data['data'] as Map<String, dynamic>,
    );
  }
}

/// 章节
class StoryChapter {
  final String id;
  final String name;
  final String description;
  final int chapterNo;
  final String arc;
  final int realmRequired;
  final bool unlocked;
  final bool completed;
  final int completedNodes;
  final int totalNodes;
  final String? lockedReason;

  StoryChapter({
    required this.id,
    required this.name,
    required this.description,
    required this.chapterNo,
    required this.arc,
    required this.realmRequired,
    required this.unlocked,
    required this.completed,
    required this.completedNodes,
    required this.totalNodes,
    this.lockedReason,
  });

  double get progress =>
      totalNodes == 0 ? 0 : (completedNodes / totalNodes).clamp(0.0, 1.0);

  factory StoryChapter.fromJson(Map<String, dynamic> json) {
    return StoryChapter(
      id: json['id'] as String? ?? '',
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      chapterNo: (json['chapterNo'] as num?)?.toInt() ?? 0,
      arc: json['arc'] as String? ?? '',
      realmRequired: (json['realmRequired'] as num?)?.toInt() ?? 0,
      unlocked: json['unlocked'] as bool? ?? false,
      completed: json['completed'] as bool? ?? false,
      completedNodes: (json['completedNodes'] as num?)?.toInt() ?? 0,
      totalNodes: (json['totalNodes'] as num?)?.toInt() ?? 0,
      lockedReason: json['lockedReason'] as String?,
    );
  }
}

/// 剧情节点
class StoryNode {
  final String id;
  final String chapterId;
  final int chapterNo;
  final int seq;
  final String name;
  final String content;
  final String scene;
  final bool isBoss;
  final bool completed;
  final String? chosenOptionId;
  final bool selectable;
  final String? lockedReason;
  final List<StoryOption> options;

  StoryNode({
    required this.id,
    required this.chapterId,
    required this.chapterNo,
    required this.seq,
    required this.name,
    required this.content,
    required this.scene,
    required this.isBoss,
    required this.completed,
    this.chosenOptionId,
    required this.selectable,
    this.lockedReason,
    required this.options,
  });

  /// 已选中的选项
  StoryOption? get chosenOption {
    for (final o in options) {
      if (o.id == chosenOptionId) return o;
    }
    return null;
  }

  factory StoryNode.fromJson(Map<String, dynamic> json) {
    final options = (json['options'] as List?) ?? [];
    return StoryNode(
      id: json['id'] as String? ?? '',
      chapterId: json['chapterId'] as String? ?? '',
      chapterNo: (json['chapterNo'] as num?)?.toInt() ?? 0,
      seq: (json['seq'] as num?)?.toInt() ?? 0,
      name: json['name'] as String? ?? '',
      content: json['content'] as String? ?? '',
      scene: json['scene'] as String? ?? '',
      isBoss: json['isBoss'] as bool? ?? false,
      completed: json['completed'] as bool? ?? false,
      chosenOptionId: json['chosenOptionId'] as String?,
      selectable: json['selectable'] as bool? ?? false,
      lockedReason: json['lockedReason'] as String?,
      options: options
          .map((e) => StoryOption.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }
}

/// 剧情选项
class StoryOption {
  final String id;
  final String text;
  final String result;
  final bool hidden;
  final bool available;
  final String? lockedReason;
  final int exp;
  final int silver;
  final int qi;

  StoryOption({
    required this.id,
    required this.text,
    required this.result,
    required this.hidden,
    required this.available,
    this.lockedReason,
    required this.exp,
    required this.silver,
    required this.qi,
  });

  factory StoryOption.fromJson(Map<String, dynamic> json) {
    final reward = (json['reward'] as Map?)?.cast<String, dynamic>();
    return StoryOption(
      id: json['id'] as String? ?? '',
      text: json['text'] as String? ?? '',
      result: json['result'] as String? ?? '',
      hidden: json['hidden'] as bool? ?? false,
      available: json['available'] as bool? ?? true,
      lockedReason: json['lockedReason'] as String?,
      exp: (reward?['exp'] as num?)?.toInt() ?? 0,
      silver: (reward?['silver'] as num?)?.toInt() ?? 0,
      qi: (reward?['qi'] as num?)?.toInt() ?? 0,
    );
  }
}

/// 剧情推进结果
class StoryAdvanceResult {
  final bool success;
  final String message;
  final String result;
  final int exp;
  final int silver;
  final int gold;
  final int qi;
  final String? nextStoryId;

  StoryAdvanceResult({
    required this.success,
    required this.message,
    required this.result,
    required this.exp,
    required this.silver,
    required this.gold,
    required this.qi,
    this.nextStoryId,
  });

  factory StoryAdvanceResult.fromJson(Map<String, dynamic> json) {
    final rewards = (json['rewards'] as Map?)?.cast<String, dynamic>();
    return StoryAdvanceResult(
      success: json['success'] as bool? ?? false,
      message: json['message'] as String? ?? '',
      result: json['result'] as String? ?? '',
      exp: (rewards?['exp'] as num?)?.toInt() ?? 0,
      silver: (rewards?['silver'] as num?)?.toInt() ?? 0,
      gold: (rewards?['gold'] as num?)?.toInt() ?? 0,
      qi: (rewards?['qi'] as num?)?.toInt() ?? 0,
      nextStoryId: json['nextStoryId'] as String?,
    );
  }
}

/// 奇遇条目
class EncounterEntry {
  final String id;
  final String name;
  final String description;
  final String outcome;
  final bool isUnique;
  final bool triggered;
  final bool available;
  final double probability;
  final String realmRange;
  final List<EncounterOption> options;

  EncounterEntry({
    required this.id,
    required this.name,
    required this.description,
    required this.outcome,
    required this.isUnique,
    required this.triggered,
    required this.available,
    required this.probability,
    required this.realmRange,
    required this.options,
  });

  factory EncounterEntry.fromJson(Map<String, dynamic> json) {
    final options = (json['options'] as List?) ?? [];
    return EncounterEntry(
      id: json['id'] as String? ?? '',
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      outcome: json['outcome'] as String? ?? '',
      isUnique: json['isUnique'] as bool? ?? false,
      triggered: json['triggered'] as bool? ?? false,
      available: json['available'] as bool? ?? false,
      probability: (json['probability'] as num?)?.toDouble() ?? 0,
      realmRange: json['realmRange'] as String? ?? '',
      options: options
          .map((e) => EncounterOption.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }
}

/// 奇遇选项
class EncounterOption {
  final String id;
  final String text;
  final int exp;
  final int silver;
  final int qi;

  EncounterOption({
    required this.id,
    required this.text,
    required this.exp,
    required this.silver,
    required this.qi,
  });

  factory EncounterOption.fromJson(Map<String, dynamic> json) {
    final reward = (json['reward'] as Map?)?.cast<String, dynamic>();
    return EncounterOption(
      id: json['id'] as String? ?? '',
      text: json['text'] as String? ?? '',
      exp: (reward?['exp'] as num?)?.toInt() ?? 0,
      silver: (reward?['silver'] as num?)?.toInt() ?? 0,
      qi: (reward?['qi'] as num?)?.toInt() ?? 0,
    );
  }
}

/// 奇遇结算结果
class EncounterOutcome {
  final bool success;
  final String message;
  final String result;
  final int exp;
  final int silver;
  final int qi;

  EncounterOutcome({
    required this.success,
    required this.message,
    required this.result,
    required this.exp,
    required this.silver,
    required this.qi,
  });

  factory EncounterOutcome.fromJson(Map<String, dynamic> json) {
    final rewards = (json['rewards'] as Map?)?.cast<String, dynamic>;
    return EncounterOutcome(
      success: json['success'] as bool? ?? false,
      message: json['message'] as String? ?? '',
      result: json['result'] as String? ?? '',
      exp: (rewards?['exp'] as num?)?.toInt() ?? 0,
      silver: (rewards?['silver'] as num?)?.toInt() ?? 0,
      qi: (rewards?['qi'] as num?)?.toInt() ?? 0,
    );
  }
}
