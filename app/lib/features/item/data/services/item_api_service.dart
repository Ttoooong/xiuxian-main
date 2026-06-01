import '../../../../core/network/api_client.dart';
import '../models/item_model.dart';

/// 物品 API 服务
class ItemApiService {
  final ApiClient _apiClient;

  ItemApiService(this._apiClient);

  // =============== 法宝相关 ===============

  /// 获取法宝商城
  Future<List<Artifact>> getArtifactShop() async {
    final response = await _apiClient.get('/items/artifacts');
    final data = response.data['data'] as List;
    return data.map((e) => Artifact.fromJson(e)).toList();
  }

  /// 获取我的法宝
  Future<List<UserArtifact>> getMyArtifacts() async {
    final response = await _apiClient.get('/items/artifacts/mine');
    final data = response.data['data'] as List;
    return data.map((e) => UserArtifact.fromJson(e)).toList();
  }

  /// 购买法宝
  Future<Map<String, dynamic>> buyArtifact(String artifactId) async {
    final response = await _apiClient.post('/items/artifacts/$artifactId/buy');
    return response.data as Map<String, dynamic>;
  }

  /// 装备/卸下法宝
  Future<Map<String, dynamic>> equipArtifact(String artifactId) async {
    final response = await _apiClient.post('/items/artifacts/$artifactId/toggle');
    return response.data as Map<String, dynamic>;
  }

  // =============== 灵宠相关 ===============

  /// 获取灵宠商城
  Future<List<Pet>> getPetShop() async {
    final response = await _apiClient.get('/items/pets');
    final data = response.data['data'] as List;
    return data.map((e) => Pet.fromJson(e)).toList();
  }

  /// 获取我的灵宠
  Future<List<UserPet>> getMyPets() async {
    final response = await _apiClient.get('/items/pets/mine');
    final data = response.data['data'] as List;
    return data.map((e) => UserPet.fromJson(e)).toList();
  }

  /// 购买灵宠
  Future<Map<String, dynamic>> buyPet(String petId, {String? name}) async {
    final response = await _apiClient.post(
      '/items/pets/$petId/buy',
      data: name != null ? {'name': name} : null,
    );
    return response.data as Map<String, dynamic>;
  }

  /// 喂养灵宠
  Future<Map<String, dynamic>> feedPet(String petId, int exp) async {
    final response = await _apiClient.post(
      '/items/pets/$petId/feed',
      data: {'exp': exp},
    );
    return response.data as Map<String, dynamic>;
  }

  // =============== 药材相关 ===============

  /// 获取药材商城
  Future<List<Herb>> getHerbShop() async {
    final response = await _apiClient.get('/items/herbs');
    final data = response.data['data'] as List;
    return data.map((e) => Herb.fromJson(e)).toList();
  }

  /// 获取我的药材
  Future<List<UserHerb>> getMyHerbs() async {
    final response = await _apiClient.get('/items/herbs/mine');
    final data = response.data['data'] as List;
    return data.map((e) => UserHerb.fromJson(e)).toList();
  }

  /// 购买药材
  Future<Map<String, dynamic>> buyHerb(String herbId, int quantity) async {
    final response = await _apiClient.post(
      '/items/herbs/$herbId/buy',
      data: {'quantity': quantity},
    );
    return response.data as Map<String, dynamic>;
  }

  /// 使用药材
  Future<Map<String, dynamic>> useHerb(String herbId, {int quantity = 1}) async {
    final response = await _apiClient.post(
      '/items/herbs/$herbId/use',
      data: {'quantity': quantity},
    );
    return response.data as Map<String, dynamic>;
  }

  // =============== 货币相关 ===============

  /// 获取货币余额
  Future<Map<String, dynamic>> getCurrency() async {
    final response = await _apiClient.get('/items/currency');
    return response.data['data'] as Map<String, dynamic>;
  }

  /// 每日签到
  Future<Map<String, dynamic>> checkin() async {
    final response = await _apiClient.post('/items/checkin');
    return response.data as Map<String, dynamic>;
  }

  /// 获取签到状态
  Future<Map<String, dynamic>> getCheckinStatus() async {
    final response = await _apiClient.get('/items/checkin/status');
    return response.data['data'] as Map<String, dynamic>;
  }
}
