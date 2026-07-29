import 'package:xiuxian_app/core/network/api_client.dart';
import '../models/vip_models.dart';

class VipApiService {
  final ApiClient _client;

  VipApiService(this._client);

  // 获取VIP产品列表
  Future<List<VipProduct>> getVipProducts() async {
    final response = await _client.get('/vip/products');
    final data = response.data['data'] as List;
    return data.map((e) => VipProduct.fromJson(e as Map<String, dynamic>)).toList();
  }

  // 创建VIP订单
  Future<Map<String, dynamic>> createVipOrder(int level) async {
    final response = await _client.post('/order/vip', data: {'level': level});
    return response.data['data'] as Map<String, dynamic>;
  }

  // 模拟支付（mock模式）
  Future<void> mockPay(String orderId) async {
    await _client.post('/order/$orderId/pay');
  }

  // 获取用户VIP信息
  Future<VipInfo> getVipInfo() async {
    final response = await _client.get('/vip/me');
    return VipInfo.fromJson(response.data['data'] as Map<String, dynamic>);
  }

  // 设置自动续费
  Future<void> setAutoRenew(bool enabled) async {
    await _client.post('/vip/auto-renew', data: {'auto_renew': enabled});
  }

  // 取消VIP
  Future<void> cancelVip() async {
    await _client.post('/vip/cancel');
  }

  // 获取用户订单列表
  Future<List<OrderItem>> getOrders({int limit = 20, int offset = 0}) async {
    final response = await _client.get('/order', queryParameters: {'limit': limit, 'offset': offset});
    final result = response.data['data'] as Map<String, dynamic>;
    final orders = result['orders'] as List;
    return orders.map((e) => OrderItem.fromJson(e as Map<String, dynamic>)).toList();
  }

  // 获取订单详情
  Future<OrderItem> getOrderDetail(String orderId) async {
    final response = await _client.get('/order/$orderId');
    return OrderItem.fromJson(response.data['data'] as Map<String, dynamic>);
  }

  // 获取订单状态
  Future<Map<String, dynamic>> getOrderStatus(String orderId) async {
    final response = await _client.get('/order/$orderId/status');
    return response.data['data'] as Map<String, dynamic>;
  }

  // 取消订单
  Future<void> cancelOrder(String orderId) async {
    await _client.post('/order/$orderId/cancel');
  }

  // 申请退款
  Future<void> refundOrder(String orderId, {String? reason}) async {
    await _client.post('/order/$orderId/refund', data: {'reason': reason});
  }

  // 领取优惠券
  Future<UserCoupon> claimCoupon(String code) async {
    final response = await _client.post('/coupons/claim', data: {'code': code});
    return UserCoupon.fromJson(response.data['data'] as Map<String, dynamic>);
  }

  // 获取用户优惠券列表
  Future<List<UserCoupon>> getUserCoupons() async {
    final response = await _client.get('/coupons');
    final data = response.data['data'] as List;
    return data.map((e) => UserCoupon.fromJson(e as Map<String, dynamic>)).toList();
  }

  // 验证优惠券
  Future<bool> validateCoupon(String userCouponId, int amount) async {
    final response = await _client.post('/coupons/validate', data: {'couponId': userCouponId, 'amount': amount});
    return response.data['code'] == 0;
  }

  // 申请发票
  Future<Invoice> applyInvoice(String orderId, String taxNumber, String companyName, String email) async {
    final response = await _client.post('/invoices/apply', data: {
      'order_id': orderId,
      'tax_number': taxNumber,
      'company_name': companyName,
      'email': email,
    });
    return Invoice.fromJson(response.data['data'] as Map<String, dynamic>);
  }

  // 获取发票列表
  Future<List<Invoice>> getInvoices() async {
    final response = await _client.get('/invoices');
    final data = response.data['data'] as List;
    return data.map((e) => Invoice.fromJson(e as Map<String, dynamic>)).toList();
  }
}