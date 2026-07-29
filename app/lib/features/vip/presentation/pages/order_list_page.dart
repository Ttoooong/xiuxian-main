import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../bloc/vip_bloc.dart';
import '../bloc/vip_event.dart';
import '../bloc/vip_state.dart';

class OrderListPage extends StatelessWidget {
  const OrderListPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('我的订单')),
      body: BlocProvider<VipBloc>(
        create: (context) => context.read<VipBloc>()..add(const LoadOrders()),
        child: _OrderListContent(),
      ),
    );
  }
}

class _OrderListContent extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return BlocBuilder<VipBloc, VipState>(
      builder: (context, state) {
        if (state is OrdersLoading) {
          return const Center(child: CircularProgressIndicator());
        }
        if (state is OrdersLoaded) {
          if (state.orders.isEmpty) {
            return const Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.receipt_long, size: 64, color: Colors.grey),
                  SizedBox(height: 16),
                  Text('暂无订单', style: TextStyle(color: Colors.grey, fontSize: 16)),
                ],
              ),
            );
          }
          return RefreshIndicator(
            onRefresh: () async {
              context.read<VipBloc>().add(const LoadOrders());
            },
            child: ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: state.orders.length,
              separatorBuilder: (_, __) => const Divider(),
              itemBuilder: (context, index) {
                final order = state.orders[index];
                return ListTile(
                  title: Text(order.productName ?? '订单 #${order.id.substring(0, 8)}'),
                  subtitle: Text('${order.createdAt.substring(0, 10)}  ${order.statusText}'),
                  trailing: Text(
                    '¥${(order.amount / 100).toStringAsFixed(2)}',
                    style: const TextStyle(fontWeight: FontWeight.bold),
                  ),
                  onTap: () => context.push('/order/${order.id}'),
                );
              },
            ),
          );
        }
        return const Center(child: CircularProgressIndicator());
      },
    );
  }
}