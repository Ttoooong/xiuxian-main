import 'package:flutter/material.dart';
import 'package:get_it/get_it.dart';
import '../../../../core/theme/app_theme.dart';
import '../../data/models/item_model.dart';
import '../../data/services/item_api_service.dart';
import '../../../../l10n/translations.dart';


/// 药材页面
class HerbPage extends StatefulWidget {
  const HerbPage({super.key});

  @override
  State<HerbPage> createState() => _HerbPageState();
}

class _HerbPageState extends State<HerbPage> with SingleTickerProviderStateMixin {
  late TabController _tabController;
  final _itemApi = GetIt.instance<ItemApiService>();
  List<Herb> _shopHerbs = [];
  List<UserHerb> _myHerbs = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
    _loadData();
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _loadData() async {
    setState(() => _isLoading = true);
    try {
      final shopFuture = _itemApi.getHerbShop();
      final myFuture = _itemApi.getMyHerbs();

      final shop = await shopFuture;
      final myHerbs = await myFuture;

      if (!mounted) return;
      setState(() {
        _shopHerbs = shop;
        _myHerbs = myHerbs;
        _isLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _isLoading = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('加载失败: $e'), backgroundColor: Colors.red),
      );
    }
  }

  Color _getRarityColor(String rarity) {
    switch (rarity) {
      case 'legendary':
        return const Color(0xFFFF6B00);
      case 'epic':
        return const Color(0xFFA855F7);
      case 'rare':
        return const Color(0xFF3B82F6);
      default:
        return Colors.grey;
    }
  }

  IconData _getHerbIcon(String type) {
    switch (type) {
      case 'material':
        return Icons.grass;
      case 'spirit':
        return Icons.auto_awesome;
      case 'mineral':
        return Icons.diamond;
      case 'wood':
        return Icons.park;
      default:
        return Icons.spa;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text('药材'),
        bottom: TabBar(
          controller: _tabController,
          tabs:  [
            Tab(text: '商城', icon: Icon(Icons.store)),
            Tab(text: '背包', icon: Icon(Icons.inventory_2)),
          ],
        ),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : TabBarView(
              controller: _tabController,
              children: [
                _buildShopList(),
                _buildMyHerbsList(),
              ],
            ),
    );
  }

  Widget _buildShopList() {
    return ListView.builder(
      padding: const EdgeInsets.all(12),
      // ignore: deprecated_member_use
      cacheExtent: 200,
      itemCount: _shopHerbs.length,
      itemBuilder: (context, index) {
        final herb = _shopHerbs[index];
        final rarityColor = _getRarityColor(herb.rarity);

        return Card(
          margin: const EdgeInsets.only(bottom: 12),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                Container(
                  width: 60,
                  height: 60,
                  decoration: BoxDecoration(
                    color: rarityColor.withValues(alpha:0.1),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: rarityColor, width: 2),
                  ),
                  child: Icon(
                    _getHerbIcon(herb.type),
                    color: rarityColor,
                    size: 30,
                  ),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Text(
                            herb.name,
                            style: const TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                            decoration: BoxDecoration(
                              color: rarityColor.withValues(alpha:0.1),
                              borderRadius: BorderRadius.circular(4),
                            ),
                            child: Text(
                              herb.rarity,
                              style: TextStyle(
                                color: rarityColor,
                                fontSize: 10,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        herb.description,
                        style: TextStyle(
                          color: Colors.grey[600],
                          fontSize: 12,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Row(
                        children: [
                          Icon(Icons.diamond, size: 14, color: CurrencyHelper.priceColor(herb.priceCurrency)),
                          const SizedBox(width: 4),
                          Text(
                            herb.priceText,
                            style: TextStyle(
                              color: CurrencyHelper.priceColor(herb.priceCurrency),
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: ElevatedButton(
                              onPressed: () async {
                                final result = await _itemApi.buyHerb(herb.id, 1);
                                if (result['code'] == 0) {
                                  if (mounted) {
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      SnackBar(
                                        content: Text('${t('pill.buy')} 成功！'),
                                        backgroundColor: Colors.green,
                                      ),
                                    );
                                    _loadData();
                                  }
                                } else {
                                  if (mounted) {
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      SnackBar(
                                        content: Text(result['message'] ?? '${t('pill.buy')} 失败'),
                                        backgroundColor: Colors.red,
                                      ),
                                    );
                                  }
                                }
                              },
                              style: ElevatedButton.styleFrom(
                                backgroundColor: CurrencyHelper.priceColor(herb.priceCurrency),
                                padding: const EdgeInsets.symmetric(vertical: 6),
                              ),
                              child: Text(t('pill.buy')),
                            ),
                          ),
                        ],
                      ),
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

  Widget _buildMyHerbsList() {
    if (_myHerbs.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.grass_outlined, size: 80, color: Colors.grey[400]),
            const SizedBox(height: 16),
            Text(
              '暂无药材',
              style: TextStyle(color: Colors.grey[600], fontSize: 16),
            ),
            const SizedBox(height: 8),
            ElevatedButton(
              onPressed: () => _tabController.animateTo(0),
              child: Text('去商城 ${t('pill.buy')}'),
            ),
          ],
        ),
      );
    }

    return ListView.builder(
      padding: const EdgeInsets.all(12),
      // ignore: deprecated_member_use
      cacheExtent: 200,
      itemCount: _myHerbs.length,
      itemBuilder: (context, index) {
        final herb = _myHerbs[index];
        final rarityColor = _getRarityColor(herb.rarity);

        return Card(
          margin: const EdgeInsets.only(bottom: 12),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                Container(
                  width: 50,
                  height: 50,
                  decoration: BoxDecoration(
                    color: rarityColor.withValues(alpha:0.1),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Icon(
                    _getHerbIcon(herb.type),
                    color: rarityColor,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Text(
                            herb.name,
                            style: const TextStyle(fontWeight: FontWeight.bold),
                          ),
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                            decoration: BoxDecoration(
                              color: Colors.amber.withValues(alpha:0.1),
                              borderRadius: BorderRadius.circular(4),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Icon(Icons.inventory_2, size: 12, color: Colors.amber[700]),
                                const SizedBox(width: 4),
                                Text(
                                  'x${herb.quantity}',
                                  style: TextStyle(
                                    color: Colors.amber[700],
                                    fontSize: 12,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        herb.description,
                        style: TextStyle(color: Colors.grey[600], fontSize: 12),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '效果: ${herb.effectType} +${herb.effectValue}',
                        style: TextStyle(color: Colors.green[600], fontSize: 11),
                      ),
                    ],
                  ),
                ),
                Column(
                  children: [
                    ElevatedButton(
                      onPressed: () => _useHerb(herb),
                      style: ElevatedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                      ),
                      child: Text('使用', style: TextStyle(fontSize: 12)),
                    ),
                  ],
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Future<void> _useHerb(UserHerb herb) async {
    try {
      final result = await _itemApi.useHerb(herb.herbId);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(result['message'] ?? '使用成功'),
            backgroundColor: Colors.green,
          ),
        );
        _loadData();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('使用失败: $e'), backgroundColor: Colors.red),
        );
      }
    }
  }
}
