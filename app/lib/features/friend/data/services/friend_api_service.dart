import '../../../../core/network/api_client.dart';
import '../models/friend_model.dart';

/// 好友 API 服务
class FriendApiService {
  final ApiClient _apiClient;

  FriendApiService(this._apiClient);

  /// 获取好友列表
  Future<List<Friend>> getFriends() async {
    final response = await _apiClient.get('/friend');
    final data = response.data['data'] as List;
    return data.map((e) => Friend.fromJson(e)).toList();
  }

  /// 获取待处理好友请求
  Future<List<FriendRequest>> getPendingRequests() async {
    final response = await _apiClient.get('/friend/requests/pending');
    final data = response.data['data'] as List;
    return data.map((e) => FriendRequest.fromJson(e)).toList();
  }

  /// 发送好友请求
  Future<Map<String, dynamic>> sendRequest(String friendId) async {
    final response = await _apiClient.post('/friend/request/$friendId');
    return response.data as Map<String, dynamic>;
  }

  /// 通过用户名发送好友请求
  Future<Map<String, dynamic>> sendRequestByUsername(String username) async {
    final response = await _apiClient.post(
      '/friend/request-by-username',
      data: {'username': username},
    );
    return response.data as Map<String, dynamic>;
  }

  /// 接受好友请求
  Future<Map<String, dynamic>> acceptRequest(String friendId) async {
    final response = await _apiClient.post('/friend/accept/$friendId');
    return response.data as Map<String, dynamic>;
  }

  /// 拒绝好友请求
  Future<Map<String, dynamic>> rejectRequest(String friendId) async {
    final response = await _apiClient.post('/friend/reject/$friendId');
    return response.data as Map<String, dynamic>;
  }

  /// 删除好友
  Future<Map<String, dynamic>> deleteFriend(String friendId) async {
    final response = await _apiClient.delete('/friend/$friendId');
    return response.data as Map<String, dynamic>;
  }

  /// 拉黑用户
  Future<Map<String, dynamic>> blockUser(String targetId) async {
    final response = await _apiClient.post('/friend/block/$targetId');
    return response.data as Map<String, dynamic>;
  }

  /// 取消拉黑
  Future<Map<String, dynamic>> unblockUser(String targetId) async {
    final response = await _apiClient.delete('/friend/block/$targetId');
    return response.data as Map<String, dynamic>;
  }

  /// 获取黑名单
  Future<List<dynamic>> getBlockedList() async {
    final response = await _apiClient.get('/friend/blocked');
    return response.data['data'] as List<dynamic>;
  }
}
