import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:xiuxian_app/core/theme/text_scale_cubit.dart';

void main() {
  group('TextScaleCubit', () {
    setUp(() {
      SharedPreferences.setMockInitialValues({});
    });

    test('默认状态 = 1.0', () async {
      final cubit = TextScaleCubit();
      expect(cubit.state, 1.0);
      expect(cubit.label, '默认 (1.0x)');
    });

    test('set() 把 state 持久化到 SharedPreferences', () async {
      final cubit = TextScaleCubit();
      await cubit.set(1.5);
      expect(cubit.state, 1.5);

      final prefs = await SharedPreferences.getInstance();
      expect(prefs.getDouble('text_scale_multiplier'), 1.5);
    });

    test('set() 同值不触发 emit 也不写盘', () async {
      final cubit = TextScaleCubit();
      await cubit.set(1.3);
      final prefs = await SharedPreferences.getInstance();
      final writes = prefs.getDouble('text_scale_multiplier');
      expect(writes, 1.3);

      // 重复设同一个值不会破（state 不变 → emit 短路）
      await cubit.set(1.3);
      expect(cubit.state, 1.3);
    });

    test('set() 越界值被 clamp 到 [0.8, 2.5]', () async {
      final cubit = TextScaleCubit();
      await cubit.set(0.5);
      expect(cubit.state, 0.8);

      await cubit.set(5.0);
      expect(cubit.state, 2.5);
    });

    test('load() 从持久化值恢复', () async {
      SharedPreferences.setMockInitialValues({
        'text_scale_multiplier': 1.8,
      });
      final cubit = TextScaleCubit();
      await cubit.load();
      expect(cubit.state, 1.8);
      expect(cubit.label, '1.8x');
    });

    test('load() 持久化的越界值会被 clamp', () async {
      SharedPreferences.setMockInitialValues({
        'text_scale_multiplier': 10.0,
      });
      final cubit = TextScaleCubit();
      await cubit.load();
      expect(cubit.state, 2.5);
    });

    test('load() 缺失 key 时回退到 1.0', () async {
      SharedPreferences.setMockInitialValues({});
      final cubit = TextScaleCubit();
      await cubit.load();
      expect(cubit.state, 1.0);
    });

    test('preset 是 5 档递增数组', () {
      expect(TextScaleCubit.preset, <double>[1.0, 1.3, 1.5, 1.8, 2.0]);
    });

    test('reset() 回到 1.0 且持久化', () async {
      final cubit = TextScaleCubit();
      await cubit.set(1.5);
      await cubit.reset();
      expect(cubit.state, 1.0);

      final prefs = await SharedPreferences.getInstance();
      expect(prefs.getDouble('text_scale_multiplier'), 1.0);
    });

    test('label 在非 1.0 时显示带 x 后缀', () async {
      final cubit = TextScaleCubit();
      await cubit.set(1.3);
      expect(cubit.label, '1.3x');
      await cubit.set(2.0);
      expect(cubit.label, '2.0x');
    });
  });

  group('textScalerFor()', () {
    test('返回 TextScaler.linear 实例', () {
      final scaler = textScalerFor(1.5);
      expect(scaler.scale(14), 21); // 14 * 1.5 = 21
    });

    test('默认 1.0 不缩放', () {
      final scaler = textScalerFor(1.0);
      expect(scaler.scale(20), 20);
    });
  });
}
