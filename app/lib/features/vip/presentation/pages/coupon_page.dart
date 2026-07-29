import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../bloc/vip_bloc.dart';
import '../bloc/vip_event.dart';
import '../bloc/vip_state.dart';

class CouponPage extends StatelessWidget {
  const CouponPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('我的优惠券'),
        actions: [
          IconButton(
            icon: const Icon(Icons.add),
            onPressed: () => _showClaimDialog(context),
          ),
        ],
      ),
      body: BlocProvider<VipBloc>(
        create: (context) => context.read<VipBloc>()..add(const LoadCoupons()),
        child: _CouponContent(),
      ),
    );
  }

  void _showClaimDialog(BuildContext context) {
    final codeCtrl = TextEditingController();
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('领取优惠券'),
        content: TextField(
          controller: codeCtrl,
          decoration: const InputDecoration(labelText: '优惠券码', hintText: '请输入优惠券码'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('取消')),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(ctx);
              context.read<VipBloc>().add(ClaimCoupon(codeCtrl.text));
            },
            child: const Text('领取'),
          ),
        ],
      ),
    );
  }
}

class _CouponContent extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return BlocListener<VipBloc, VipState>(
      listener: (context, state) {
        if (state is OperationSuccess) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(state.message), backgroundColor: Colors.green),
          );
          context.read<VipBloc>().add(const LoadCoupons());
        } else if (state is VipError) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(state.message), backgroundColor: Colors.red),
          );
        }
      },
      child: BlocBuilder<VipBloc, VipState>(
        builder: (context, state) {
          if (state is CouponsLoading) {
            return const Center(child: CircularProgressIndicator());
          }
          if (state is CouponsLoaded) {
            if (state.coupons.isEmpty) {
              return const Center(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(Icons.card_giftcard, size: 64, color: Colors.grey),
                    SizedBox(height: 16),
                    Text('暂无优惠券', style: TextStyle(color: Colors.grey, fontSize: 16)),
                    SizedBox(height: 8),
                    Text('点击右上角 + 领取', style: TextStyle(color: Colors.grey)),
                  ],
                ),
              );
            }
            return ListView.builder(
              padding: const EdgeInsets.all(16),
              // ignore: deprecated_member_use
              cacheExtent: 200,
              itemCount: state.coupons.length,
              itemBuilder: (context, index) {
                final coupon = state.coupons[index];
                return Card(
                  margin: const EdgeInsets.only(bottom: 12),
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: Colors.orange.shade50,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            coupon.valueText,
                            style: TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.bold,
                              color: Colors.orange.shade700,
                            ),
                          ),
                        ),
                        const SizedBox(width: 16),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(coupon.typeText, style: const TextStyle(fontWeight: FontWeight.bold)),
                              if (coupon.minAmount > 0)
                                Text('满¥${(coupon.minAmount / 100).toStringAsFixed(0)}可用',
                                    style: TextStyle(color: Colors.grey[600], fontSize: 12)),
                              Text('券码: ${coupon.code}',
                                  style: TextStyle(color: Colors.grey[500], fontSize: 11)),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              },
            );
          }
          return const Center(child: CircularProgressIndicator());
        },
      ),
    );
  }
}