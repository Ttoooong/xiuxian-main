import 'package:equatable/equatable.dart';

abstract class VipEvent extends Equatable {
  const VipEvent();

  @override
  List<Object?> get props => [];
}

class LoadVipProducts extends VipEvent {
  const LoadVipProducts();
}

class LoadVipInfo extends VipEvent {
  const LoadVipInfo();
}

class PurchaseVip extends VipEvent {
  final int level;

  const PurchaseVip(this.level);

  @override
  List<Object?> get props => [level];
}

class MockPay extends VipEvent {
  final String orderId;

  const MockPay(this.orderId);

  @override
  List<Object?> get props => [orderId];
}

class ToggleAutoRenew extends VipEvent {
  final bool enabled;

  const ToggleAutoRenew(this.enabled);

  @override
  List<Object?> get props => [enabled];
}

class ConfirmCancelVip extends VipEvent {
  const ConfirmCancelVip();
}

// 订单相关
class LoadOrders extends VipEvent {
  final int limit;
  final int offset;

  const LoadOrders({this.limit = 20, this.offset = 0});

  @override
  List<Object?> get props => [limit, offset];
}

class LoadOrderDetail extends VipEvent {
  final String orderId;

  const LoadOrderDetail(this.orderId);

  @override
  List<Object?> get props => [orderId];
}

class CancelOrder extends VipEvent {
  final String orderId;

  const CancelOrder(this.orderId);

  @override
  List<Object?> get props => [orderId];
}

class RefundOrder extends VipEvent {
  final String orderId;
  final String? reason;

  const RefundOrder(this.orderId, {this.reason});

  @override
  List<Object?> get props => [orderId, reason];
}

// 优惠券相关
class LoadCoupons extends VipEvent {
  const LoadCoupons();
}

class ClaimCoupon extends VipEvent {
  final String code;

  const ClaimCoupon(this.code);

  @override
  List<Object?> get props => [code];
}

// 发票相关
class LoadInvoices extends VipEvent {
  const LoadInvoices();
}

class ApplyInvoice extends VipEvent {
  final String orderId;
  final String taxNumber;
  final String companyName;
  final String email;

  const ApplyInvoice({
    required this.orderId,
    required this.taxNumber,
    required this.companyName,
    required this.email,
  });

  @override
  List<Object?> get props => [orderId, taxNumber, companyName, email];
}