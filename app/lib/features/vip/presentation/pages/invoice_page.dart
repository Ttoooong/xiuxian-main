import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../bloc/vip_bloc.dart';
import '../bloc/vip_event.dart';
import '../bloc/vip_state.dart';

class InvoicePage extends StatelessWidget {
  const InvoicePage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('发票'),
        actions: [
          IconButton(
            icon: const Icon(Icons.add),
            onPressed: () => _showApplyDialog(context),
          ),
        ],
      ),
      body: BlocProvider<VipBloc>(
        create: (context) => context.read<VipBloc>()..add(const LoadInvoices()),
        child: _InvoiceContent(),
      ),
    );
  }

  void _showApplyDialog(BuildContext context) {
    final orderIdCtrl = TextEditingController();
    final taxNumberCtrl = TextEditingController();
    final companyNameCtrl = TextEditingController();
    final emailCtrl = TextEditingController();

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('申请发票'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: orderIdCtrl,
                decoration: const InputDecoration(labelText: '订单号', hintText: '请输入订单号'),
              ),
              TextField(
                controller: taxNumberCtrl,
                decoration: const InputDecoration(labelText: '税号', hintText: '请输入税号'),
              ),
              TextField(
                controller: companyNameCtrl,
                decoration: const InputDecoration(labelText: '公司名称', hintText: '请输入公司名称'),
              ),
              TextField(
                controller: emailCtrl,
                decoration: const InputDecoration(labelText: '收票邮箱', hintText: '请输入邮箱'),
                keyboardType: TextInputType.emailAddress,
              ),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('取消')),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(ctx);
              context.read<VipBloc>().add(ApplyInvoice(
                    orderId: orderIdCtrl.text,
                    taxNumber: taxNumberCtrl.text,
                    companyName: companyNameCtrl.text,
                    email: emailCtrl.text,
                  ));
            },
            child: const Text('提交申请'),
          ),
        ],
      ),
    );
  }
}

class _InvoiceContent extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return BlocListener<VipBloc, VipState>(
      listener: (context, state) {
        if (state is OperationSuccess) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(state.message), backgroundColor: Colors.green),
          );
          context.read<VipBloc>().add(const LoadInvoices());
        } else if (state is VipError) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(state.message), backgroundColor: Colors.red),
          );
        }
      },
      child: BlocBuilder<VipBloc, VipState>(
        builder: (context, state) {
          if (state is InvoicesLoading) {
            return const Center(child: CircularProgressIndicator());
          }
          if (state is InvoicesLoaded) {
            if (state.invoices.isEmpty) {
              return const Center(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(Icons.description, size: 64, color: Colors.grey),
                    SizedBox(height: 16),
                    Text('暂无发票', style: TextStyle(color: Colors.grey, fontSize: 16)),
                    SizedBox(height: 8),
                    Text('点击右上角 + 申请发票', style: TextStyle(color: Colors.grey)),
                  ],
                ),
              );
            }
            return ListView.builder(
              padding: const EdgeInsets.all(16),
              // ignore: deprecated_member_use
              cacheExtent: 200,
              itemCount: state.invoices.length,
              itemBuilder: (context, index) {
                final invoice = state.invoices[index];
                return Card(
                  margin: const EdgeInsets.only(bottom: 12),
                  child: ListTile(
                    title: Text(invoice.companyName),
                    subtitle: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('金额: ¥${(invoice.amount / 100).toStringAsFixed(2)}'),
                        Text('状态: ${invoice.statusText}', style: TextStyle(color: _statusColor(invoice.status))),
                      ],
                    ),
                    trailing: const Icon(Icons.chevron_right),
                    isThreeLine: true,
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

  Color _statusColor(String status) {
    switch (status) {
      case 'issued': return Colors.green;
      case 'pending': return Colors.orange;
      case 'failed': return Colors.red;
      default: return Colors.grey;
    }
  }
}