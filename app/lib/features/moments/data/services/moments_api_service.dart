import 'dart:convert';

import '../../../../core/network/api_client.dart';

class Post {
  final String id;
  final String userId;
  final String content;
  final List<String> images;
  final String visibility;
  final String createdAt;
  final String? authorNickname;
  final String? authorAvatar;
  final String? authorRealm;
  final int likeCount;
  final int commentCount;
  final bool liked;

  Post({
    required this.id,
    required this.userId,
    required this.content,
    required this.images,
    required this.visibility,
    required this.createdAt,
    this.authorNickname,
    this.authorAvatar,
    this.authorRealm,
    this.likeCount = 0,
    this.commentCount = 0,
    this.liked = false,
  });

  factory Post.fromJson(Map<String, dynamic> json) {
    List<String> parseImages(dynamic raw) {
      if (raw is String && raw.isNotEmpty) {
        try {
          final decoded = (raw.startsWith('[') && raw.endsWith(']'))
              ? jsonDecodeSafe(raw) ?? raw
              : raw;
          if (decoded is List) {
            return decoded.whereType<String>().toList();
          }
          return [raw];
        } catch (_) {
          return [raw];
        }
      }
      if (raw is List) {
        return raw.whereType<String>().toList();
      }
      return [];
    }

    return Post(
      id: json['id']?.toString() ?? '',
      userId: json['user_id']?.toString() ?? '',
      content: json['content']?.toString() ?? '',
      images: parseImages(json['images']),
      visibility: json['visibility']?.toString() ?? 'public',
      createdAt: json['created_at']?.toString() ?? '',
      authorNickname: json['author_nickname']?.toString(),
      authorAvatar: json['author_avatar']?.toString(),
      authorRealm: json['author_realm']?.toString(),
      likeCount: (json['like_count'] as num?)?.toInt() ?? 0,
      commentCount: (json['comment_count'] as num?)?.toInt() ?? 0,
      liked: json['liked'] == true,
    );
  }

  Post copyWith({int? likeCount, int? commentCount, bool? liked}) => Post(
    id: id,
    userId: userId,
    content: content,
    images: images,
    visibility: visibility,
    createdAt: createdAt,
    authorNickname: authorNickname,
    authorAvatar: authorAvatar,
    authorRealm: authorRealm,
    likeCount: likeCount ?? this.likeCount,
    commentCount: commentCount ?? this.commentCount,
    liked: liked ?? this.liked,
  );
}

class PostComment {
  final String id;
  final String postId;
  final String userId;
  final String? parentId;
  final String content;
  final String createdAt;
  final String? authorNickname;
  final String? authorAvatar;

  PostComment({
    required this.id,
    required this.postId,
    required this.userId,
    this.parentId,
    required this.content,
    required this.createdAt,
    this.authorNickname,
    this.authorAvatar,
  });

  factory PostComment.fromJson(Map<String, dynamic> json) => PostComment(
    id: json['id']?.toString() ?? '',
    postId: json['post_id']?.toString() ?? '',
    userId: json['user_id']?.toString() ?? '',
    parentId: json['parent_id']?.toString(),
    content: json['content']?.toString() ?? '',
    createdAt: json['created_at']?.toString() ?? '',
    authorNickname: json['author_nickname']?.toString(),
    authorAvatar: json['author_avatar']?.toString(),
  );
}

class MomentsApiService {
  final ApiClient _apiClient;
  MomentsApiService(this._apiClient);

  Future<List<Post>> getFeed({int limit = 20, int offset = 0}) async {
    final response = await _apiClient.get('/posts/feed', queryParameters: {
      'limit': limit,
      'offset': offset,
    });
    final data = response.data['data'];
    if (data is! List) return [];
    return data.whereType<Map>().map((e) => Post.fromJson(Map<String, dynamic>.from(e))).toList();
  }

  Future<List<Post>> getUserPosts(String userId, {int limit = 20, int offset = 0}) async {
    final response = await _apiClient.get('/posts/user/$userId', queryParameters: {
      'limit': limit,
      'offset': offset,
    });
    final data = response.data['data'];
    if (data is! List) return [];
    return data.whereType<Map>().map((e) => Post.fromJson(Map<String, dynamic>.from(e))).toList();
  }

  Future<Post> createPost({
    required String content,
    List<String> images = const [],
    String visibility = 'public',
  }) async {
    final response = await _apiClient.post('/posts', data: {
      'content': content,
      'images': images,
      'visibility': visibility,
    });
    return Post.fromJson(Map<String, dynamic>.from(response.data['data']));
  }

  Future<void> deletePost(String postId) async {
    await _apiClient.delete('/posts/$postId');
  }

  Future<bool> likePost(String postId) async {
    final response = await _apiClient.post('/posts/$postId/like');
    final data = response.data['data'];
    if (data is Map && data['liked'] != null) {
      return data['liked'] == true;
    }
    return true;
  }

  Future<void> unlikePost(String postId) async {
    await _apiClient.delete('/posts/$postId/like');
  }

  Future<PostComment> addComment(String postId, String content, {String? parentId}) async {
    final response = await _apiClient.post('/posts/$postId/comments', data: {
      'content': content,
      if (parentId != null) 'parent_id': parentId,
    });
    return PostComment.fromJson(Map<String, dynamic>.from(response.data['data']));
  }

  Future<List<PostComment>> getComments(String postId, {int limit = 50, int offset = 0}) async {
    final response = await _apiClient.get('/posts/$postId/comments', queryParameters: {
      'limit': limit,
      'offset': offset,
    });
    final data = response.data['data'];
    if (data is! List) return [];
    return data.whereType<Map>().map((e) => PostComment.fromJson(Map<String, dynamic>.from(e))).toList();
  }
}

// small helper to safely decode JSON
dynamic jsonDecodeSafe(String s) {
  try {
    return jsonDecode(s);
  } catch (_) {
    return null;
  }
}