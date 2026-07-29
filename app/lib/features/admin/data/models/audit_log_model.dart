class AuditLog {
  final String id;
  final String actorId;
  final String action;
  final String targetType;
  final String targetId;
  final Map<String, dynamic>? metadata;
  final DateTime createdAt;

  const AuditLog({
    required this.id,
    required this.actorId,
    required this.action,
    required this.targetType,
    required this.targetId,
    this.metadata,
    required this.createdAt,
  });

  factory AuditLog.fromJson(Map<String, dynamic> json) {
    return AuditLog(
      id: json['id']?.toString() ?? '',
      actorId: json['actor_id']?.toString() ?? '',
      action: json['action']?.toString() ?? '',
      targetType: json['target_type']?.toString() ?? '',
      targetId: json['target_id']?.toString() ?? '',
      metadata: json['metadata'] is Map ? json['metadata'] as Map<String, dynamic> : null,
      createdAt: DateTime.tryParse(json['created_at']?.toString() ?? '') ?? DateTime.now(),
    );
  }

  String get actionLabel {
    switch (action) {
      case 'block_user': return '拉黑用户';
      case 'unblock_user': return '取消拉黑';
      case 'recall_message': return '撤回消息';
      case 'recall_rejected': return '撤回被拒';
      case 'add_friend': return '添加好友';
      case 'remove_friend': return '删除好友';
      case 'join_sect': return '加入宗门';
      case 'leave_sect': return '退出宗门';
      case 'kick_sect': return '踢出宗门';
      case 'mute_sect': return '宗门禁言';
      case 'dismiss_sect': return '解散宗门';
      case 'vip.purchase': return 'VIP购买';
      case 'vip.auto_renew': return 'VIP自动续费';
      case 'vip.cancel': return 'VIP取消';
      case 'oauth.bind': return 'OAuth绑定';
      case 'oauth.unbind': return 'OAuth解绑';
      case 'sms.send': return '发送短信';
      case 'password.change': return '修改密码';
      case 'transfer_friend': return '转让好友';
      default: return action;
    }
  }
}