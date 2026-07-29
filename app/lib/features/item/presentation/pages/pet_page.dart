import 'package:flutter/material.dart';
import 'package:get_it/get_it.dart';
import '../../../../core/theme/app_theme.dart';
import '../../data/models/item_model.dart';
import '../../data/services/item_api_service.dart';
import '../../../../l10n/translations.dart';


/// 灵宠页面
class PetPage extends StatefulWidget {
  const PetPage({super.key});

  @override
  State<PetPage> createState() => _PetPageState();
}

class _PetPageState extends State<PetPage> with SingleTickerProviderStateMixin {
  late TabController _tabController;
  final _itemApi = GetIt.instance<ItemApiService>();
  List<Pet> _shopPets = [];
  List<UserPet> _myPets = [];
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
      final shopFuture = _itemApi.getPetShop();
      final myFuture = _itemApi.getMyPets();

      final shop = await shopFuture;
      final myPets = await myFuture;

      if (!mounted) return;
      setState(() {
        _shopPets = shop;
        _myPets = myPets;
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

  IconData _getPetIcon(String type) {
    switch (type) {
      case 'beast':
        return Icons.pets;
      case 'bird':
        return Icons.flutter_dash;
      case 'fish':
        return Icons.water;
      case 'insect':
        return Icons.bug_report;
      default:
        return Icons.pets;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(t('item.tab_pets')),
        bottom: TabBar(
          controller: _tabController,
          tabs:  [
            Tab(text: '商城', icon: Icon(Icons.store)),
            Tab(text: '${t('home.tab_profile')}${t('item.tab_pets')}', icon: Icon(Icons.pets)),
          ],
        ),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : TabBarView(
              controller: _tabController,
              children: [
                _buildShopList(),
                _buildMyPetsList(),
              ],
            ),
    );
  }

  Widget _buildShopList() {
    return ListView.builder(
      padding: const EdgeInsets.all(12),
      // ignore: deprecated_member_use
      cacheExtent: 200,
      itemCount: _shopPets.length,
      itemBuilder: (context, index) {
        final pet = _shopPets[index];
        final rarityColor = _getRarityColor(pet.rarity);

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
                    _getPetIcon(pet.type),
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
                            pet.name,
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
                              pet.rarity,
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
                        pet.description,
                        style: TextStyle(
                          color: Colors.grey[600],
                          fontSize: 12,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '效果: ${pet.effectType} +${(pet.effectValue * 100).toInt()}%',
                        style: const TextStyle(
                          color: AppTheme.primaryColor,
                          fontSize: 12,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Row(
                        children: [
                          Icon(Icons.diamond, size: 14, color: CurrencyHelper.priceColor(pet.priceCurrency)),
                          const SizedBox(width: 4),
                          Text(
                            pet.priceText,
                            style: TextStyle(
                              color: CurrencyHelper.priceColor(pet.priceCurrency),
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: ElevatedButton(
                              onPressed: () async {
                                final result = await _itemApi.buyPet(pet.id);
                                if (result['code'] == 0) {
                                  if (mounted) {
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      SnackBar(
                                        content: Text('领养成功！'),
                                        backgroundColor: Colors.green,
                                      ),
                                    );
                                    _loadData();
                                  }
                                } else {
                                  if (mounted) {
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      SnackBar(
                                        content: Text(result['message'] ?? '领养失败'),
                                        backgroundColor: Colors.red,
                                      ),
                                    );
                                  }
                                }
                              },
                              style: ElevatedButton.styleFrom(
                                backgroundColor: CurrencyHelper.priceColor(pet.priceCurrency),
                                padding: const EdgeInsets.symmetric(vertical: 6),
                              ),
                              child: Text('领养'),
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

  void _showFeedDialog(UserPet pet) {
    final controller = TextEditingController(text: '50');

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('喂养 ${pet.name}'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('当前等级: Lv.${pet.level}  经验: ${pet.exp}/${pet.level * 100}'),
            const SizedBox(height: 16),
            TextField(
              controller: controller,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(
                labelText: '喂养经验',
                hintText: '输入要喂养的经验值',
                suffixText: 'EXP',
              ),
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              children: [
                _buildQuickFeedChip(controller, 10),
                _buildQuickFeedChip(controller, 50),
                _buildQuickFeedChip(controller, 100),
                _buildQuickFeedChip(controller, 200),
              ],
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: Text(t('common.cancel')),
          ),
          ElevatedButton(
            onPressed: () async {
              final amount = int.tryParse(controller.text.trim()) ?? 0;
              if (amount <= 0) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text('请输入有效的经验值')),
                );
                return;
              }
              Navigator.pop(ctx);
              try {
                await _itemApi.feedPet(pet.id, amount);
                if (mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text('喂养成功！+$amount EXP'), backgroundColor: Colors.green),
                  );
                  _loadData();
                }
              } catch (e) {
                if (mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text('喂养失败: $e'), backgroundColor: Colors.red),
                  );
                }
              }
            },
            child: Text('确认喂养'),
          ),
        ],
      ),
    );
  }

  Widget _buildQuickFeedChip(TextEditingController controller, int amount) {
    return ActionChip(
      label: Text('$amount'),
      onPressed: () => controller.text = '$amount',
    );
  }

  Widget _buildMyPetsList() {
    if (_myPets.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.pets_outlined, size: 80, color: Colors.grey[400]),
            const SizedBox(height: 16),
            Text(
              '暂无疑宠',
              style: TextStyle(color: Colors.grey[600], fontSize: 16),
            ),
            const SizedBox(height: 8),
            ElevatedButton(
              onPressed: () => _tabController.animateTo(0),
              child: Text('去商城领养'),
            ),
          ],
        ),
      );
    }

    return ListView.builder(
      padding: const EdgeInsets.all(12),
      // ignore: deprecated_member_use
      cacheExtent: 200,
      itemCount: _myPets.length,
      itemBuilder: (context, index) {
        final pet = _myPets[index];
        final rarityColor = _getRarityColor(pet.rarity);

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
                    _getPetIcon(pet.type),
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
                            pet.name,
                            style: const TextStyle(fontWeight: FontWeight.bold),
                          ),
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
                            decoration: BoxDecoration(
                              color: Colors.green.withValues(alpha:0.1),
                              borderRadius: BorderRadius.circular(4),
                            ),
                            child: Text(
                              'Lv.${pet.level}',
                              style: const TextStyle(
                                color: Colors.green,
                                fontSize: 10,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      LinearProgressIndicator(
                        value: pet.exp / (pet.level * 100),
                        backgroundColor: Colors.grey[200],
                        valueColor: AlwaysStoppedAnimation(rarityColor),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        '经验: ${pet.exp} / ${pet.level * 100}',
                        style: TextStyle(color: Colors.grey[500], fontSize: 10),
                      ),
                    ],
                  ),
                ),
                Column(
                  children: [
                    ElevatedButton(
                      onPressed: () => _showFeedDialog(pet),
                      style: ElevatedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                        backgroundColor: Colors.orange,
                      ),
                      child: Text('喂养', style: TextStyle(fontSize: 12)),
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
}
