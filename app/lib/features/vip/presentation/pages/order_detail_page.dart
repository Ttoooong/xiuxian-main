import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../bloc/vip_bloc.dart';
import '../bloc/vip_event.dart';
import '../bloc/vip_state.dart';

class OrderDetailPage extends StatelessWidget {
  final String orderId;

  const OrderDetailPage({super.key, required this.orderId});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('订单详情')),
      body: BlocProvider<VipBloc>(
        create: (context) => context.read<VipBloc>()..add(LoadOrderDetail(orderId)),
        child: _OrderDetailContent(orderId: orderId),
      ),
    );
  }
}

class _OrderDetailContent extends StatelessWidget {
  final String orderId;

  const _OrderDetailContent({required this.orderId});

  @override
  Widget build(BuildContext context) {
    return BlocListener<VipBloc, VipState>(
      listener: (context, state) {
        if (state is OperationSuccess) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(state.message), backgroundColor: Colors.green),
          );
          context.read<VipBloc>().add(LoadOrderDetail(orderId));
        } else if (state is VipError) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(state.message), backgroundColor: Colors.red),
          );
        }
      },
      child: BlocBuilder<VipBloc, VipState>(
        builder: (context, state) {
          if (state is OrderDetailLoading) {
            return const Center(child: CircularProgressIndicator());
          }
          if (state is OrderDetailLoaded) {
            final order = state.order;
            return Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _infoRow('订单号', order.id),
                  _infoRow('商品', order.productName ?? '-'),
                  _infoRow('描述', order.productDescription ?? '-'),
                  _infoRow('金额', '¥${(order.amount / 100).toStringAsFixed(2)}'),
                  _infoRow('数量', '${order.quantity}'),
                  _infoRow('状态', order.statusText),
                  _infoRow('支付方式', order.paymentMethod ?? '-'),
                  _infoRow('交易号', order.transactionId ?? '-'),
                  _infoRow('创建时间', order.createdAt.substring(0, 19)),
                  if (order.paidAt != null) _infoRow('支付时间', order.paidAt!.substring(0, 19)),
                  const Spacer(),
                  if (order.isPending)
                    Row(
                      children: [
                        Expanded(
                          child: OutlinedButton(
                            onPressed: () => context.read<VipBloc>().add(CancelOrder(order.id)),
                            style: OutlinedButton.styleFrom(foregroundColor: Colors.red),
                            child: const Text('取消订单'),
                          ),
                        ),
                        const SizedBox(width: 16),
                        Expanded(
                          child: ElevatedButton(
                            onPressed: () => context.read<VipBloc>().add(MockPay(order.id)),
                            child: const Text('模拟支付'),
                          ),
                        ),
                      ],
                    ),
                  if (order.isPaid)
                    SizedBox(
                      width: double.infinity,
                      child: OutlinedButton(
                        onPressed: () => _showRefundDialog(context, order.id),
                        child: const Text('申请退款'),
                      ),
                    ),
                ],
              ),
            );
          }
          return const Center(child: CircularProgressIndicator());
        },
      ),
    );
  }

  Widget _infoRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(width: 80, child: Text(label, style: TextStyle(color: Colors.grey[600]))),
          Expanded(child: Text(value, style: const TextStyle(fontWeight: FontWeight.w500))),
        ],
      ),
    );
  }

  void _showRefundDialog(BuildContext context, String orderId) {
    final reasonCtrl = TextEditingController();
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('申请退款'),
        content: TextField(
          controller: reasonCtrl,
          decoration: const InputDecoration(labelText: '退款原因（可选）', hintText: '请输入退款原因'),
          maxLines: 3,
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('取消')),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(ctx);
              context.read<VipBloc>().add(RefundOrder(orderId, reason: reasonCtrl.text));
            },
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            child: const Text('提交退款'),
          ),
        ],
      ),
    );
  }
}