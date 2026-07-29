import 'package:equatable/equatable.dart';

class VipProduct extends Equatable {
  final int level;
  final String name;
  final int price;
  final int durationDays;
  final VipBenefits benefits;
  final String? discount;

  const VipProduct({
    required this.level,
    required this.name,
    required this.price,
    required this.durationDays,
    required this.benefits,
    this.discount,
  });

  factory VipProduct.fromJson(Map<String, dynamic> json) => VipProduct(
        level: json['level'] as int,
        name: json['name'] as String,
        price: json['price'] as int,
        durationDays: json['duration_days'] as int,
        benefits: VipBenefits.fromJson(json['benefits'] as Map<String, dynamic>),
        discount: json['discount'] as String?,
      );

  Map<String, dynamic> toJson() => {
        'level': level,
        'name': name,
        'price': price,
        'duration_days': durationDays,
        'benefits': benefits.toJson(),
        'discount': discount,
      };

  @override
  List<Object?> get props => [level, name, price, durationDays, benefits, discount];
}

class VipBenefits extends Equatable {
  final double qiBonus;
  final int skillSlots;
  final int dailyPills;
  final bool noAds;
  final bool exclusiveSkills;
  final double sectBonus;

  const VipBenefits({
    required this.qiBonus,
    required this.skillSlots,
    required this.dailyPills,
    required this.noAds,
    required this.exclusiveSkills,
    required this.sectBonus,
  });

  factory VipBenefits.fromJson(Map<String, dynamic> json) => VipBenefits(
        qiBonus: (json['qiBonus'] as num).toDouble(),
        skillSlots: json['skillSlots'] as int,
        dailyPills: json['dailyPills'] as int,
        noAds: json['noAds'] as bool,
        exclusiveSkills: json['exclusiveSkills'] as bool,
        sectBonus: (json['sectBonus'] as num).toDouble(),
      );

  Map<String, dynamic> toJson() => {
        'qiBonus': qiBonus,
        'skillSlots': skillSlots,
        'dailyPills': dailyPills,
        'noAds': noAds,
        'exclusiveSkills': exclusiveSkills,
        'sectBonus': sectBonus,
      };

  @override
  List<Object?> get props => [qiBonus, skillSlots, dailyPills, noAds, exclusiveSkills, sectBonus];
}

class VipInfo extends Equatable {
  final int level;
  final String? expireAt;
  final bool autoRenew;
  final VipBenefits benefits;
  final bool isValid;
  final int remainingDays;
  final String vipName;

  const VipInfo({
    required this.level,
    this.expireAt,
    required this.autoRenew,
    required this.benefits,
    required this.isValid,
    required this.remainingDays,
    required this.vipName,
  });

  factory VipInfo.fromJson(Map<String, dynamic> json) => VipInfo(
        level: json['level'] as int,
        expireAt: json['expire_at'] as String?,
        autoRenew: (json['auto_renew'] as int?) == 1,
        benefits: VipBenefits.fromJson(json['benefits'] as Map<String, dynamic>),
        isValid: json['is_valid'] as bool,
        remainingDays: json['remaining_days'] as int,
        vipName: json['vip_name'] as String,
      );

  Map<String, dynamic> toJson() => {
        'level': level,
        'expire_at': expireAt,
        'auto_renew': autoRenew ? 1 : 0,
        'benefits': benefits.toJson(),
        'is_valid': isValid,
        'remaining_days': remainingDays,
        'vip_name': vipName,
      };

  @override
  List<Object?> get props => [level, expireAt ?? '', autoRenew, benefits, isValid, remainingDays, vipName];
}

class OrderItem extends Equatable {
  final String id;
  final String orderType;
  final String productId;
  final int amount;
  final int quantity;
  final String currency;
  final String status;
  final String? paymentMethod;
  final String? transactionId;
  final String? productName;
  final String? productDescription;
  final String createdAt;
  final String? paidAt;

  const OrderItem({
    required this.id,
    required this.orderType,
    required this.productId,
    required this.amount,
    required this.quantity,
    required this.currency,
    required this.status,
    this.paymentMethod,
    this.transactionId,
    this.productName,
    this.productDescription,
    required this.createdAt,
    this.paidAt,
  });

  factory OrderItem.fromJson(Map<String, dynamic> json) => OrderItem(
        id: json['id'] as String,
        orderType: json['order_type'] as String,
        productId: json['product_id'] as String,
        amount: json['amount'] as int,
        quantity: json['quantity'] as int,
        currency: json['currency'] as String,
        status: json['status'] as String,
        paymentMethod: json['payment_method'] as String?,
        transactionId: json['transaction_id'] as String?,
        productName: json['product_name'] as String?,
        productDescription: json['product_description'] as String?,
        createdAt: json['created_at'] as String,
        paidAt: json['paid_at'] as String?,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'order_type': orderType,
        'product_id': productId,
        'amount': amount,
        'quantity': quantity,
        'currency': currency,
        'status': status,
        'payment_method': paymentMethod,
        'transaction_id': transactionId,
        'product_name': productName,
        'product_description': productDescription,
        'created_at': createdAt,
        'paid_at': paidAt,
      };

  @override
  List<Object?> get props => [id, orderType, amount, status, createdAt];

  bool get isPending => status == 'pending';
  bool get isPaid => status == 'paid';
  bool get isCancelled => status == 'cancelled';
  bool get isRefunded => status == 'refunded';

  String get statusText {
    switch (status) {
      case 'pending': return '待支付';
      case 'paid': return '已支付';
      case 'cancelled': return '已取消';
      case 'refunded': return '已退款';
      default: return status;
    }
  }
}

class UserCoupon extends Equatable {
  final String id;
  final String code;
  final String type;
  final int value;
  final int minAmount;
  final String? startAt;
  final String? endAt;
  final String? usedAt;

  const UserCoupon({
    required this.id,
    required this.code,
    required this.type,
    required this.value,
    required this.minAmount,
    this.startAt,
    this.endAt,
    this.usedAt,
  });

  factory UserCoupon.fromJson(Map<String, dynamic> json) => UserCoupon(
        id: json['id'] as String,
        code: json['code'] as String,
        type: json['type'] as String,
        value: json['value'] as int,
        minAmount: json['min_amount'] as int,
        startAt: json['start_at'] as String?,
        endAt: json['end_at'] as String?,
        usedAt: json['used_at'] as String?,
      );

  @override
  List<Object?> get props => [id, code, type, value];

  String get typeText {
    switch (type) {
      case 'fixed_discount': return '满减';
      case 'percent_discount': return '折扣';
      case 'amount_off': return '立减';
      default: return type;
    }
  }

  String get valueText {
    switch (type) {
      case 'percent_discount': return '$value%';
      default: return '¥${(value / 100).toStringAsFixed(2)}';
    }
  }
}

class Invoice extends Equatable {
  final String id;
  final String orderId;
  final int amount;
  final String taxNumber;
  final String companyName;
  final String email;
  final String status;
  final String? invoiceUrl;
  final String createdAt;
  final String? issuedAt;

  const Invoice({
    required this.id,
    required this.orderId,
    required this.amount,
    required this.taxNumber,
    required this.companyName,
    required this.email,
    required this.status,
    this.invoiceUrl,
    required this.createdAt,
    this.issuedAt,
  });

  factory Invoice.fromJson(Map<String, dynamic> json) => Invoice(
        id: json['id'] as String,
        orderId: json['order_id'] as String,
        amount: json['amount'] as int,
        taxNumber: json['tax_number'] as String,
        companyName: json['company_name'] as String,
        email: json['email'] as String,
        status: json['status'] as String,
        invoiceUrl: json['invoice_url'] as String?,
        createdAt: json['created_at'] as String,
        issuedAt: json['issued_at'] as String?,
      );

  @override
  List<Object?> get props =>
      [id, orderId, amount, status];

  String get statusText {
    switch (status) {
      case 'pending': return '处理中';
      case 'issued': return '已开具';
      case 'failed': return '开票失败';
      default: return status;
    }
  }
}