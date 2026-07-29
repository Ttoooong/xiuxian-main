import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../bloc/vip_bloc.dart';
import '../bloc/vip_event.dart';
import '../bloc/vip_state.dart';

class VipPurchasePage extends StatelessWidget {
  const VipPurchasePage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('开通VIP')),
      body: BlocProvider<VipBloc>(
        create: (context) => context.read<VipBloc>()..add(const LoadVipProducts()),
        child: _VipPurchaseContent(),
      ),
    );
  }
}

class _VipPurchaseContent extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return BlocConsumer<VipBloc, VipState>(
      listener: (context, state) {
        if (state is MockPayReady) {
          _showMockPayDialog(context, state);
        } else if (state is PurchaseSuccess) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(state.message), backgroundColor: Colors.green),
          );
          context.read<VipBloc>().add(const LoadVipProducts());
        } else if (state is VipError) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(state.message), backgroundColor: Colors.red),
          );
        }
      },
      builder: (context, state) {
        if (state is VipProductsLoading) {
          return const Center(child: CircularProgressIndicator());
        }
        if (state is VipProductsLoaded) {
          return _VipProductList(products: state.products);
        }
        return const Center(child: CircularProgressIndicator());
      },
    );
  }

  void _showMockPayDialog(BuildContext context, MockPayReady state) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('模拟支付'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.payment, size: 64, color: Colors.green),
            const SizedBox(height: 16),
            const Text('Mock 支付模式'),
            const SizedBox(height: 8),
            Text('订单号: ${state.orderId}'),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('取消')),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(ctx);
              context.read<VipBloc>().add(MockPay(state.orderId));
            },
            child: const Text('模拟支付成功'),
          ),
        ],
      ),
    );
  }
}

class _VipProductList extends StatelessWidget {
  final List<dynamic> products;

  const _VipProductList({required this.products});

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Padding(
          padding: EdgeInsets.only(bottom: 16),
          child: Text('选择VIP方案', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
        ),
        ...products.map((product) => _VipCard(product: product)),
      ],
    );
  }
}

class _VipCard extends StatelessWidget {
  final dynamic product;

  const _VipCard({required this.product});

  @override
  Widget build(BuildContext context) {
    final level = product.level as int;
    final name = product.name as String;
    final price = product.price as int;
    final durationDays = product.durationDays as int;
    final discount = product.discount as String?;
    final benefits = product.benefits;

    return Card(
      margin: const EdgeInsets.only(bottom: 16),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(name, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold)),
                if (discount != null)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: Colors.red.shade50,
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: Text(discount, style: TextStyle(color: Colors.red.shade700, fontSize: 12)),
                  ),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              '¥${(price / 100).toStringAsFixed(2)}',
              style: const TextStyle(fontSize: 32, fontWeight: FontWeight.bold, color: Colors.orange),
            ),
            Text('有效期 $durationDays 天', style: TextStyle(color: Colors.grey[600])),
            const Divider(),
            const Text('权益:', style: TextStyle(fontWeight: FontWeight.bold)),
            const SizedBox(height: 4),
            if (benefits != null) ..._buildBenefitItems(benefits),
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: () => context.read<VipBloc>().add(PurchaseVip(level)),
                style: ElevatedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 12),
                ),
                child: Text('立即开通 - ¥${(price / 100).toStringAsFixed(2)}'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  List<Widget> _buildBenefitItems(dynamic benefits) {
    final items = <Widget>[];
    if (benefits.qiBonus > 0) items.add(_benefitItem('真气加成 +${(benefits.qiBonus * 100).toStringAsFixed(0)}%'));
    if (benefits.skillSlots > 3) items.add(_benefitItem('功法槽位 ${benefits.skillSlots} 个'));
    if (benefits.dailyPills > 0) items.add(_benefitItem('每日免费丹药 ${benefits.dailyPills} 颗'));
    if (benefits.noAds) items.add(_benefitItem('无广告体验'));
    if (benefits.exclusiveSkills) items.add(_benefitItem('专属功法'));
    if (benefits.sectBonus > 0) items.add(_benefitItem('宗门加成 +${(benefits.sectBonus * 100).toStringAsFixed(0)}%'));
    return items;
  }

  Widget _benefitItem(String text) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(
        children: [
          const Icon(Icons.check, size: 16, color: Colors.green),
          const SizedBox(width: 8),
          Text(text),
        ],
      ),
    );
  }
}