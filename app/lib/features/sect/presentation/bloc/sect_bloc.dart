import 'package:flutter_bloc/flutter_bloc.dart';

import '../../data/services/sect_api_service.dart';
import 'sect_event.dart';
import 'sect_state.dart';

/// 宗门 BLoC
///
/// 管理宗门相关的所有状态：我的宗门、宗门列表、
/// 创建/加入/离开宗门、搜索宗门等。
class SectBloc extends Bloc<SectEvent, SectState> {
  final SectApiService _sectApiService;

  SectBloc({
    required SectApiService sectApiService,
  })  : _sectApiService = sectApiService,
        super(const SectInitial()) {
    on<LoadMySect>(_onLoadMySect);
    on<LoadSectList>(_onLoadSectList);
    on<CreateSect>(_onCreateSect);
    on<JoinSect>(_onJoinSect);
    on<LeaveSect>(_onLeaveSect);
    on<SearchSects>(_onSearchSects);
  }

  /// 加载我的宗门和宗门列表
  Future<void> _onLoadMySect(
    LoadMySect event,
    Emitter<SectState> emit,
  ) async {
    emit(const SectLoading());

    try {
      final results = await Future.wait([
        _sectApiService.getMySect().catchError((e) => null),
        _sectApiService.getSectList(),
      ]);

      emit(MySectLoaded(
        mySect: results[0] as Sect?,
        sectList: results[1] as List<Sect>,
      ));
    } catch (e) {
      emit(SectError(e.toString()));
    }
  }

  /// 加载宗门列表
  Future<void> _onLoadSectList(
    LoadSectList event,
    Emitter<SectState> emit,
  ) async {
    try {
      final sects = await _sectApiService.getSectList(
        page: event.page,
        pageSize: event.pageSize,
      );

      emit(SectListLoaded(
        sects: sects,
        page: event.page,
        hasMore: sects.length >= event.pageSize,
      ));
    } catch (e) {
      emit(SectError(e.toString()));
    }
  }

  /// 创建宗门
  Future<void> _onCreateSect(
    CreateSect event,
    Emitter<SectState> emit,
  ) async {
    try {
      final sect = await _sectApiService.createSect(
        name: event.name,
        description: event.description,
        icon: event.icon,
      );

      // 重新加载数据
      final sectList = await _sectApiService.getSectList();

      emit(SectActionSuccess(
        message: '创建成功',
        mySect: sect,
        sectList: sectList,
      ));
    } catch (e) {
      emit(SectError('创建宗门失败: $e'));
    }
  }

  /// 加入宗门
  Future<void> _onJoinSect(
    JoinSect event,
    Emitter<SectState> emit,
  ) async {
    try {
      await _sectApiService.joinSect(event.sectId);

      // 重新加载数据
      final results = await Future.wait([
        _sectApiService.getMySect().catchError((e) => null),
        _sectApiService.getSectList(),
      ]);

      emit(SectActionSuccess(
        message: '加入成功',
        mySect: results[0] as Sect?,
        sectList: results[1] as List<Sect>,
      ));
    } catch (e) {
      emit(SectError('加入宗门失败: $e'));
    }
  }

  /// 离开宗门
  Future<void> _onLeaveSect(
    LeaveSect event,
    Emitter<SectState> emit,
  ) async {
    try {
      await _sectApiService.leaveSect(event.sectId);

      // 重新加载数据
      final sectList = await _sectApiService.getSectList();

      emit(SectActionSuccess(
        message: '已离开宗门',
        mySect: null,
        sectList: sectList,
      ));
    } catch (e) {
      emit(SectError('离开宗门失败: $e'));
    }
  }

  /// 搜索宗门
  Future<void> _onSearchSects(
    SearchSects event,
    Emitter<SectState> emit,
  ) async {
    try {
      final sects = await _sectApiService.searchSects(event.keyword);

      emit(SectListLoaded(
        sects: sects,
        page: 1,
        hasMore: false,
      ));
    } catch (e) {
      emit(SectError('搜索宗门失败: $e'));
    }
  }
}
