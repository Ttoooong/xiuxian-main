import 'package:flutter_bloc/flutter_bloc.dart';
import 'vip_event.dart';
import 'vip_state.dart';
import '../../data/services/vip_api_service.dart';

class VipBloc extends Bloc<VipEvent, VipState> {
  final VipApiService _apiService;

  VipBloc(this._apiService) : super(const VipInfoLoading()) {
    on<LoadVipProducts>(_onLoadProducts);
    on<LoadVipInfo>(_onLoadVipInfo);
    on<PurchaseVip>(_onPurchaseVip);
    on<MockPay>(_onMockPay);
    on<ToggleAutoRenew>(_onToggleAutoRenew);
    on<ConfirmCancelVip>(_onCancelVip);
    on<LoadOrders>(_onLoadOrders);
    on<LoadOrderDetail>(_onLoadOrderDetail);
    on<CancelOrder>(_onCancelOrder);
    on<RefundOrder>(_onRefundOrder);
    on<LoadCoupons>(_onLoadCoupons);
    on<ClaimCoupon>(_onClaimCoupon);
    on<LoadInvoices>(_onLoadInvoices);
    on<ApplyInvoice>(_onApplyInvoice);
  }

  Future<void> _onLoadProducts(LoadVipProducts event, Emitter<VipState> emit) async {
    emit(const VipProductsLoading());
    try {
      final products = await _apiService.getVipProducts();
      emit(VipProductsLoaded(products));
    } catch (e) {
      emit(VipError('加载VIP产品失败: $e'));
    }
  }

  Future<void> _onLoadVipInfo(LoadVipInfo event, Emitter<VipState> emit) async {
    emit(const VipInfoLoading());
    try {
      final info = await _apiService.getVipInfo();
      emit(VipInfoLoaded(info));
    } catch (e) {
      emit(VipError('加载VIP信息失败: $e'));
    }
  }

  Future<void> _onPurchaseVip(PurchaseVip event, Emitter<VipState> emit) async {
    emit(const PurchaseInProgress());
    try {
      final result = await _apiService.createVipOrder(event.level);
      final order = result['order'] as Map<String, dynamic>;
      final prepay = result['prepay'] as Map<String, dynamic>;

      if (prepay['payParams'] != null) {
        final params = prepay['payParams'] as Map<String, dynamic>;
        emit(MockPayReady(order['id'] as String, params['mockPayUrl'] as String? ?? ''));
      } else {
        emit(const PurchaseSuccess('订单创建成功，请完成支付'));
      }
    } catch (e) {
      emit(VipError('购买失败: $e'));
    }
  }

  Future<void> _onMockPay(MockPay event, Emitter<VipState> emit) async {
    emit(const PurchaseInProgress());
    try {
      await _apiService.mockPay(event.orderId);
      emit(const PurchaseSuccess('支付成功！'));
    } catch (e) {
      emit(VipError('支付失败: $e'));
    }
  }

  Future<void> _onToggleAutoRenew(ToggleAutoRenew event, Emitter<VipState> emit) async {
    try {
      await _apiService.setAutoRenew(event.enabled);
      emit(OperationSuccess(event.enabled ? '已开启自动续费' : '已关闭自动续费'));
    } catch (e) {
      emit(VipError('操作失败: $e'));
    }
  }

  Future<void> _onCancelVip(ConfirmCancelVip event, Emitter<VipState> emit) async {
    try {
      await _apiService.cancelVip();
      emit(const OperationSuccess('VIP已取消'));
    } catch (e) {
      emit(VipError('取消失败: $e'));
    }
  }

  Future<void> _onLoadOrders(LoadOrders event, Emitter<VipState> emit) async {
    emit(const OrdersLoading());
    try {
      final orders = await _apiService.getOrders(limit: event.limit, offset: event.offset);
      emit(OrdersLoaded(orders, total: orders.length));
    } catch (e) {
      emit(VipError('加载订单失败: $e'));
    }
  }

  Future<void> _onLoadOrderDetail(LoadOrderDetail event, Emitter<VipState> emit) async {
    emit(const OrderDetailLoading());
    try {
      final order = await _apiService.getOrderDetail(event.orderId);
      emit(OrderDetailLoaded(order));
    } catch (e) {
      emit(VipError('加载订单详情失败: $e'));
    }
  }

  Future<void> _onCancelOrder(CancelOrder event, Emitter<VipState> emit) async {
    try {
      await _apiService.cancelOrder(event.orderId);
      emit(const OperationSuccess('订单已取消'));
    } catch (e) {
      emit(VipError('取消失败: $e'));
    }
  }

  Future<void> _onRefundOrder(RefundOrder event, Emitter<VipState> emit) async {
    try {
      await _apiService.refundOrder(event.orderId, reason: event.reason);
      emit(const OperationSuccess('退款申请已提交'));
    } catch (e) {
      emit(VipError('退款失败: $e'));
    }
  }

  Future<void> _onLoadCoupons(LoadCoupons event, Emitter<VipState> emit) async {
    emit(const CouponsLoading());
    try {
      final coupons = await _apiService.getUserCoupons();
      emit(CouponsLoaded(coupons));
    } catch (e) {
      emit(VipError('加载优惠券失败: $e'));
    }
  }

  Future<void> _onClaimCoupon(ClaimCoupon event, Emitter<VipState> emit) async {
    try {
      await _apiService.claimCoupon(event.code);
      emit(const OperationSuccess('领取成功'));
    } catch (e) {
      emit(VipError('领取失败: $e'));
    }
  }

  Future<void> _onLoadInvoices(LoadInvoices event, Emitter<VipState> emit) async {
    emit(const InvoicesLoading());
    try {
      final invoices = await _apiService.getInvoices();
      emit(InvoicesLoaded(invoices));
    } catch (e) {
      emit(VipError('加载发票失败: $e'));
    }
  }

  Future<void> _onApplyInvoice(ApplyInvoice event, Emitter<VipState> emit) async {
    try {
      await _apiService.applyInvoice(event.orderId, event.taxNumber, event.companyName, event.email);
      emit(const OperationSuccess('发票申请已提交'));
    } catch (e) {
      emit(VipError('发票申请失败: $e'));
    }
  }
}