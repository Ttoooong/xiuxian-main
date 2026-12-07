import 'package:equatable/equatable.dart';

import '../../data/services/wuxing_realm_api_service.dart';

/// 武侠境界事件
abstract class WuxingRealmEvent extends Equatable {
  const WuxingRealmEvent();

  @override
  List<Object?> get props => [];
}

/// 加载境界数据
class LoadWuxingRealm extends WuxingRealmEvent {
  const LoadWuxingRealm();
}

/// 突破
class BreakthroughRealm extends WuxingRealmEvent {
  const BreakthroughRealm();
}

/// 加载突破历史
class LoadBreakthroughHistory extends WuxingRealmEvent {
  const LoadBreakthroughHistory();
}
