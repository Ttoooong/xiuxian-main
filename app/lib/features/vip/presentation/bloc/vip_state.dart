import 'package:equatable/equatable.dart';
import '../../data/models/vip_models.dart';

abstract class VipState extends Equatable {
  const VipState();

  @override
  List<Object?> get props => [];
}

// VIP 产品列表
class VipProductsLoading extends VipState {
  const VipProductsLoading();
}

class VipProductsLoaded extends VipState {
  final List<VipProduct> products;

  const VipProductsLoaded(this.products);

  @override
  List<Object?> get props => [products];
}

// VIP 信息
class VipInfoLoading extends VipState {
  const VipInfoLoading();
}

class VipInfoLoaded extends VipState {
  final VipInfo info;

  const VipInfoLoaded(this.info);

  @override
  List<Object?> get props => [info];
}

// VIP 购买
class PurchaseInProgress extends VipState {
  const PurchaseInProgress();
}

class PurchaseSuccess extends VipState {
  final String message;

  const PurchaseSuccess(this.message);

  @override
  List<Object?> get props => [message];
}

class MockPayReady extends VipState {
  final String orderId;
  final String mockPayUrl;

  const MockPayReady(this.orderId, this.mockPayUrl);

  @override
  List<Object?> get props => [orderId, mockPayUrl];
}

// 订单列表
class OrdersLoading extends VipState {
  const OrdersLoading();
}

class OrdersLoaded extends VipState {
  final List<OrderItem> orders;
  final int total;

  const OrdersLoaded(this.orders, {this.total = 0});

  @override
  List<Object?> get props => [orders, total];
}

// 订单详情
class OrderDetailLoading extends VipState {
  const OrderDetailLoading();
}

class OrderDetailLoaded extends VipState {
  final OrderItem order;

  const OrderDetailLoaded(this.order);

  @override
  List<Object?> get props => [order];
}

// 优惠券
class CouponsLoading extends VipState {
  const CouponsLoading();
}

class CouponsLoaded extends VipState {
  final List<UserCoupon> coupons;

  const CouponsLoaded(this.coupons);

  @override
  List<Object?> get props => [coupons];
}

// 发票
class InvoicesLoading extends VipState {
  const InvoicesLoading();
}

class InvoicesLoaded extends VipState {
  final List<Invoice> invoices;

  const InvoicesLoaded(this.invoices);

  @override
  List<Object?> get props => [invoices];
}

// 操作状态
class OperationSuccess extends VipState {
  final String message;

  const OperationSuccess(this.message);

  @override
  List<Object?> get props => [message];
}

// 错误
class VipError extends VipState {
  final String message;

  const VipError(this.message);

  @override
  List<Object?> get props => [message];
}