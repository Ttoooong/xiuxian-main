import 'package:flutter/material.dart';

/// 货币工具
class CurrencyHelper {
  static String priceText(int price, String currency) {
    switch (currency) {
      case 'gold': return '$price金锭';
      case 'silver': return '$price银两';
      default: return '$price铜钱';
    }
  }

  static Color priceColor(String currency) {
    switch (currency) {
      case 'gold': return const Color(0xFFFFB300);
      case 'silver': return Colors.grey;
      default: return const Color(0xFFCD7F32);
    }
  }

  static String currencyName(String currency) {
    switch (currency) {
      case 'gold': return '金锭';
      case 'silver': return '银两';
      default: return '铜钱';
    }
  }
}

/// 法宝模型
class Artifact {
  final String id;
  final String name;
  final String description;
  final String type;
  final String rarity;
  final String effectType;
  final double effectValue;
  final int price;
  final String priceCurrency;

  Artifact({
    required this.id,
    required this.name,
    this.description = '',
    this.type = 'accessory',
    this.rarity = 'common',
    this.effectType = '',
    this.effectValue = 0,
    this.price = 0,
    this.priceCurrency = 'copper',
  });

  String get priceText => CurrencyHelper.priceText(price, priceCurrency);

  factory Artifact.fromJson(Map<String, dynamic> json) {
    return Artifact(
      id: json['id'] as String? ?? '',
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      type: json['type'] as String? ?? 'accessory',
      rarity: json['rarity'] as String? ?? 'common',
      effectType: json['effect_type'] as String? ?? '',
      effectValue: (json['effect_value'] as num?)?.toDouble() ?? 0,
      price: json['price'] as int? ?? 0,
      priceCurrency: json['price_currency'] as String? ?? 'copper',
    );
  }
}

/// 用户法宝模型
class UserArtifact {
  final String id;
  final String artifactId;
  final String name;
  final String type;
  final String rarity;
  final int quantity;
  final int equipped;

  UserArtifact({
    required this.id,
    required this.artifactId,
    required this.name,
    this.type = 'accessory',
    this.rarity = 'common',
    this.quantity = 1,
    this.equipped = 0,
  });

  factory UserArtifact.fromJson(Map<String, dynamic> json) {
    return UserArtifact(
      id: json['id'] as String? ?? '',
      artifactId: json['artifact_id'] as String? ?? '',
      name: json['name'] as String? ?? '',
      type: json['type'] as String? ?? 'accessory',
      rarity: json['rarity'] as String? ?? 'common',
      quantity: (json['quantity'] as num?)?.toInt() ?? 1,
      equipped: (json['equipped'] as num?)?.toInt() ?? 0,
    );
  }
}

/// 灵宠模型
class Pet {
  final String id;
  final String name;
  final String description;
  final String type;
  final String rarity;
  final String effectType;
  final double effectValue;
  final int price;
  final String priceCurrency;

  Pet({
    required this.id,
    required this.name,
    this.description = '',
    this.type = 'beast',
    this.rarity = 'common',
    this.effectType = '',
    this.effectValue = 0,
    this.price = 0,
    this.priceCurrency = 'copper',
  });

  String get priceText => CurrencyHelper.priceText(price, priceCurrency);

  factory Pet.fromJson(Map<String, dynamic> json) {
    return Pet(
      id: json['id'] as String? ?? '',
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      type: json['type'] as String? ?? 'beast',
      rarity: json['rarity'] as String? ?? 'common',
      effectType: json['effect_type'] as String? ?? '',
      effectValue: (json['effect_value'] as num?)?.toDouble() ?? 0,
      price: json['price'] as int? ?? 0,
      priceCurrency: json['price_currency'] as String? ?? 'copper',
    );
  }
}

/// 用户灵宠模型
class UserPet {
  final String id;
  final String petId;
  final String name;
  final String? petName;
  final String type;
  final String rarity;
  final int level;
  final int exp;

  UserPet({
    required this.id,
    required this.petId,
    required this.name,
    this.petName,
    this.type = 'beast',
    this.rarity = 'common',
    this.level = 1,
    this.exp = 0,
  });

  factory UserPet.fromJson(Map<String, dynamic> json) {
    return UserPet(
      id: json['id'] as String? ?? '',
      petId: json['pet_id'] as String? ?? '',
      name: json['name'] as String? ?? json['pet_name'] as String? ?? '',
      petName: json['pet_name'] as String?,
      type: json['type'] as String? ?? 'beast',
      rarity: json['rarity'] as String? ?? 'common',
      level: (json['level'] as num?)?.toInt() ?? 1,
      exp: (json['exp'] as num?)?.toInt() ?? 0,
    );
  }
}

/// 药材模型
class Herb {
  final String id;
  final String name;
  final String description;
  final String type;
  final String rarity;
  final int price;
  final String priceCurrency;

  Herb({
    required this.id,
    required this.name,
    this.description = '',
    this.type = 'material',
    this.rarity = 'common',
    this.price = 0,
    this.priceCurrency = 'copper',
  });

  String get priceText => CurrencyHelper.priceText(price, priceCurrency);

  factory Herb.fromJson(Map<String, dynamic> json) {
    return Herb(
      id: json['id'] as String? ?? '',
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      type: json['type'] as String? ?? 'material',
      rarity: json['rarity'] as String? ?? 'common',
      price: json['price'] as int? ?? 0,
      priceCurrency: json['price_currency'] as String? ?? 'copper',
    );
  }
}

/// 用户药材模型
class UserHerb {
  final String id;
  final String herbId;
  final String name;
  final String description;
  final String type;
  final String rarity;
  final String effectType;
  final int effectValue;
  final int quantity;

  UserHerb({
    required this.id,
    required this.herbId,
    required this.name,
    this.description = '',
    this.type = 'material',
    this.rarity = 'common',
    this.effectType = 'none',
    this.effectValue = 0,
    this.quantity = 0,
  });

  factory UserHerb.fromJson(Map<String, dynamic> json) {
    return UserHerb(
      id: json['id'] as String? ?? '',
      herbId: json['herb_id'] as String? ?? '',
      name: json['name'] as String? ?? '',
      description: json['description'] as String? ?? '',
      type: json['type'] as String? ?? 'material',
      rarity: json['rarity'] as String? ?? 'common',
      effectType: json['effect_type'] as String? ?? 'none',
      effectValue: (json['effect_value'] as num?)?.toInt() ?? 0,
      quantity: (json['quantity'] as num?)?.toInt() ?? 0,
    );
  }
}
