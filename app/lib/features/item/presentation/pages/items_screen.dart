import 'package:flutter/material.dart';
import 'artifact_page.dart';
import 'pet_page.dart';
import 'herb_page.dart';
import '../../../../l10n/translations.dart';


/// 物品中心页面
class ItemsScreen extends StatelessWidget {
  const ItemsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 3,
      child: Scaffold(
        appBar: AppBar(
          title: Text('物品中心'),
          bottom:  TabBar(
            tabs: [
              Tab(text: t('item.tab_artifacts'), icon: Icon(Icons.sports_martial_arts)),
              Tab(text: t('item.tab_pets'), icon: Icon(Icons.pets)),
              Tab(text: '药材', icon: Icon(Icons.grass)),
            ],
          ),
        ),
        body: const TabBarView(
          children: [
            ArtifactPage(),
            PetPage(),
            HerbPage(),
          ],
        ),
      ),
    );
  }
}
