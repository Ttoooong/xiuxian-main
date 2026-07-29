import 'dart:async';
import 'package:flutter/material.dart';

/// 前端性能监控服务
///
/// 采集 FPS、页面加载耗时等指标。
class PerformanceService {
  PerformanceService._internal();
  static final PerformanceService instance = PerformanceService._internal();

  Timer? _fpsTimer;
  double _currentFps = 60;
  bool _isRunning = false;
  int _frameCount = 0;

  double get currentFps => _currentFps;

  /// 启动 FPS 监控
  void startFpsMonitoring() {
    if (_isRunning) return;
    _isRunning = true;

    WidgetsBinding.instance.addPostFrameCallback(_onFrame);

    _fpsTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      _currentFps = _frameCount.toDouble();
      _frameCount = 0;
    });
  }

  void _onFrame(Duration timestamp) {
    if (!_isRunning) return;
    _frameCount++;
    WidgetsBinding.instance.addPostFrameCallback(_onFrame);
  }

  /// 记录页面加载耗时
  DateTime? _pageStartTime;
  final Map<String, int> _pageLoadTimes = {};

  void startPageLoad(String pageName) {
    _pageStartTime = DateTime.now();
  }

  void endPageLoad(String pageName) {
    if (_pageStartTime == null) return;
    final elapsed = DateTime.now().difference(_pageStartTime!).inMilliseconds;
    _pageLoadTimes[pageName] = elapsed;
    _pageStartTime = null;
  }

  Map<String, int> get pageLoadTimes => Map.unmodifiable(_pageLoadTimes);

  /// 停止监控
  void stop() {
    _isRunning = false;
    _fpsTimer?.cancel();
    _fpsTimer = null;
  }
}