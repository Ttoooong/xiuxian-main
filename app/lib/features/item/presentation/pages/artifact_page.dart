import 'package:flutter/material.dart';
import 'package:get_it/get_it.dart';
import '../../../../core/theme/app_theme.dart';
import '../../data/models/item_model.dart';
import '../../data/services/item_api_service.dart';
import '../../../../l10n/translations.dart';


/// 法宝页面
class ArtifactPage extends StatefulWidget {
  const ArtifactPage({super.key});

  @override
  State<ArtifactPage> createState() => _ArtifactPageState();
}

class _ArtifactPageState extends State<ArtifactPage> with SingleTickerProviderStateMixin {
  late TabController _tabController;
  final _itemApi = GetIt.instance<ItemApiService>();
  List<Artifact> _shopArtifacts = [];
  List<UserArtifact> _myArtifacts = [];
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
      final shopFuture = _itemApi.getArtifactShop();
      final myFuture = _itemApi.getMyArtifacts();

      final shop = await shopFuture;
      final myArtifacts = await myFuture;

      if (!mounted) return;
      setState(() {
        _shopArtifacts = shop;
        _myArtifacts = myArtifacts;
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

  IconData _getArtifactIcon(String type) {
    switch (type) {
      case 'weapon':
        return Icons.sports_martial_arts;
      case 'accessory':
        return Icons.watch;
      case 'pet':
        return Icons.pets;
      case 'material':
        return Icons.category;
      default:
        return Icons.inventory_2;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(t('item.tab_artifacts')),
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
                _buildMyArtifactsList(),
              ],
            ),
    );
  }

  Widget _buildShopList() {
    return ListView.builder(
      padding: const EdgeInsets.all(12),
      // ignore: deprecated_member_use
      cacheExtent: 200,
      itemCount: _shopArtifacts.length,
      itemBuilder: (context, index) {
        final artifact = _shopArtifacts[index];
        final rarityColor = _getRarityColor(artifact.rarity);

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
                    _getArtifactIcon(artifact.type),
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
                            artifact.name,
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
                              artifact.rarity,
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
                        artifact.description,
                        style: TextStyle(
                          color: Colors.grey[600],
                          fontSize: 12,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '效果: ${artifact.effectType} +${(artifact.effectValue * 100).toInt()}%',
                        style: const TextStyle(
                          color: AppTheme.primaryColor,
                          fontSize: 12,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Row(
                        children: [
                          Icon(Icons.diamond, size: 14, color: CurrencyHelper.priceColor(artifact.priceCurrency)),
                          const SizedBox(width: 4),
                          Text(
                            artifact.priceText,
                            style: TextStyle(
                              color: CurrencyHelper.priceColor(artifact.priceCurrency),
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: ElevatedButton(
                              onPressed: () async {
                                final result = await _itemApi.buyArtifact(artifact.id);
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
                                backgroundColor: CurrencyHelper.priceColor(artifact.priceCurrency),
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

  Widget _buildMyArtifactsList() {
    if (_myArtifacts.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.inventory_2_outlined, size: 80, color: Colors.grey[400]),
            const SizedBox(height: 16),
            Text(
              '暂无 ${t('item.tab_artifacts')}',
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
      itemCount: _myArtifacts.length,
      itemBuilder: (context, index) {
        final artifact = _myArtifacts[index];
        final rarityColor = _getRarityColor(artifact.rarity);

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
                    _getArtifactIcon(artifact.type),
                    color: rarityColor,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        artifact.name,
                        style: const TextStyle(fontWeight: FontWeight.bold),
                      ),
                      Text(
                        '数量: ${artifact.quantity}',
                        style: TextStyle(color: Colors.grey[600], fontSize: 12),
                      ),
                    ],
                  ),
                ),
                ElevatedButton(
                  onPressed: () async {
                    try {
                      await _itemApi.equipArtifact(artifact.artifactId);
                      _loadData();
                    } catch (e) {
                      if (mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text('操作失败: $e'), backgroundColor: Colors.red),
                        );
                      }
                    }
                  },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: artifact.equipped == 1
                        ? Colors.red
                        : AppTheme.primaryColor,
                  ),
                  child: Text(
                    artifact.equipped == 1 ? t('item.unequip') : t('item.equip'),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
