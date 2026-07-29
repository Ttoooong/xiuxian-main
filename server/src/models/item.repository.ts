import db from './database';
import { v4 as uuidv4 } from 'uuid';

// ==================== 法宝系统 ====================

export interface Artifact {
  id: string;
  name: string;
  description: string | null;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  type: 'weapon' | 'accessory' | 'pet' | 'material';
  effect_type: string;
  effect_value: number;
  required_realm: number;
  price: number;
  created_at: string;
}

export interface UserArtifact {
  id: string;
  user_id: string;
  artifact_id: string;
  quantity: number;
  equipped: number;
  acquired_at: string;
}

// 法宝仓库
class ArtifactRepository {
  // 获取所有法宝
  async findAll(): Promise<Artifact[]> {
    return (await db.all('SELECT * FROM artifacts ORDER BY required_realm ASC, price ASC')) as Artifact[];
  }

  // 根据 ID 获取法宝
  async findById(id: string): Promise<Artifact | null> {
    return (await db.get('SELECT * FROM artifacts WHERE id = ?', [id])) as Artifact | null;
  }

  // 获取用户背包中的法宝
  async getUserArtifacts(userId: string): Promise<(UserArtifact & Artifact)[]> {
    return (await db.all(
      `SELECT ua.*, a.name, a.description, a.rarity, a.type, a.effect_type, a.effect_value, a.required_realm, a.price
       FROM user_artifacts ua
       JOIN artifacts a ON ua.artifact_id = a.id
       WHERE ua.user_id = ?
       ORDER BY a.rarity DESC, a.required_realm ASC`,
      [userId]
    )) as (UserArtifact & Artifact)[];
  }

  // 获取用户已装备的法宝
  async getEquippedArtifacts(userId: string): Promise<(UserArtifact & Artifact)[]> {
    return (await db.all(
      `SELECT ua.*, a.name, a.description, a.rarity, a.type, a.effect_type, a.effect_value, a.required_realm, a.price
       FROM user_artifacts ua
       JOIN artifacts a ON ua.artifact_id = a.id
       WHERE ua.user_id = ? AND ua.equipped = 1`,
      [userId]
    )) as (UserArtifact & Artifact)[];
  }

  // 添加法宝到背包
  async addArtifact(userId: string, artifactId: string, quantity: number = 1): Promise<UserArtifact> {
    if (quantity < 1) throw new Error('数量必须大于0');
    const existing = (await db.get(
      'SELECT * FROM user_artifacts WHERE user_id = ? AND artifact_id = ?',
      [userId, artifactId]
    )) as UserArtifact | undefined;

    if (existing) {
      await db.run(
        'UPDATE user_artifacts SET quantity = quantity + ? WHERE user_id = ? AND artifact_id = ?',
        [quantity, userId, artifactId]
      );
      return { ...existing, quantity: existing.quantity + quantity };
    }

    const id = uuidv4();
    const now = new Date().toISOString();
    await db.run(
      'INSERT INTO user_artifacts (id, user_id, artifact_id, quantity, equipped, acquired_at) VALUES (?, ?, ?, ?, 0, ?)',
      [id, userId, artifactId, quantity, now]
    );

    return { id, user_id: userId, artifact_id: artifactId, quantity, equipped: 0, acquired_at: now };
  }

  // 装备/卸下法宝
  async toggleEquip(userId: string, artifactId: string): Promise<boolean> {
    const artifact = (await db.get(
      'SELECT * FROM user_artifacts WHERE user_id = ? AND artifact_id = ?',
      [userId, artifactId]
    )) as UserArtifact | undefined;
    if (!artifact || artifact.quantity < 1) return false;

    const newEquipped = artifact.equipped ? 0 : 1;

    // 如果是装备，检查境界要求
    if (newEquipped === 1) {
      const artifactInfo = await this.findById(artifactId);
      const userRealm = (await db.get(
        'SELECT realm_level FROM user_cultivation WHERE user_id = ?',
        [userId]
      )) as { realm_level: number } | undefined;
      if (artifactInfo && userRealm && artifactInfo.required_realm > userRealm.realm_level) {
        return false;
      }
    }

    await db.run(
      'UPDATE user_artifacts SET equipped = ? WHERE user_id = ? AND artifact_id = ?',
      [newEquipped, userId, artifactId]
    );
    return true;
  }

  // 使用/消耗法宝
  async useArtifact(userId: string, artifactId: string): Promise<boolean> {
    const artifact = (await db.get(
      'SELECT * FROM user_artifacts WHERE user_id = ? AND artifact_id = ? AND quantity > 0',
      [userId, artifactId]
    )) as UserArtifact | undefined;
    if (!artifact) return false;

    if (artifact.quantity > 1) {
      await db.run(
        'UPDATE user_artifacts SET quantity = quantity - 1 WHERE user_id = ? AND artifact_id = ?',
        [userId, artifactId]
      );
    } else {
      await db.run(
        'DELETE FROM user_artifacts WHERE user_id = ? AND artifact_id = ?',
        [userId, artifactId]
      );
    }
    return true;
  }

  // 获取用户某类型加成
  async getEffectBonus(userId: string, effectType: string): Promise<number> {
    const equipped = await this.getEquippedArtifacts(userId);
    let bonus = 0;
    for (const a of equipped) {
      if (a.effect_type === effectType || a.effect_type === 'all') {
        bonus += a.effect_value;
      }
    }
    return bonus;
  }
}

export const artifactRepository = new ArtifactRepository();

// ==================== 灵宠系统 ====================

export interface Pet {
  id: string;
  name: string;
  description: string | null;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  type: 'beast' | 'bird' | 'fish' | 'insect';
  effect_type: string;
  effect_value: number;
  required_realm: number;
  price: number;
  created_at: string;
}

export interface UserPet {
  id: string;
  user_id: string;
  pet_id: string;
  name: string;
  level: number;
  exp: number;
  acquired_at: string;
}

// 灵宠仓库
class PetRepository {
  // 获取所有灵宠
  async findAll(): Promise<Pet[]> {
    return (await db.all('SELECT * FROM pets ORDER BY required_realm ASC, price ASC')) as Pet[];
  }

  // 获取用户灵宠
  async getUserPets(userId: string): Promise<(UserPet & Pet)[]> {
    return (await db.all(
      `SELECT up.*, p.name as pet_name, p.description, p.rarity, p.type, p.effect_type, p.effect_value, p.required_realm, p.price
       FROM user_pets up
       JOIN pets p ON up.pet_id = p.id
       WHERE up.user_id = ?
       ORDER BY up.level DESC, p.rarity DESC`,
      [userId]
    )) as (UserPet & Pet)[];
  }

  // 获得灵宠（已有则不重复添加）
  async addPet(userId: string, petId: string, customName?: string): Promise<UserPet> {
    const pet = await this.findById(petId);
    if (!pet) throw new Error('灵宠不存在');

    // 检查是否已拥有
    const existing = (await db.get(
      'SELECT * FROM user_pets WHERE user_id = ? AND pet_id = ?',
      [userId, petId]
    )) as UserPet | undefined;
    if (existing) return existing;

    const id = uuidv4();
    const now = new Date().toISOString();
    const name = customName || pet.name;

    await db.run(
      'INSERT INTO user_pets (id, user_id, pet_id, name, level, exp, acquired_at) VALUES (?, ?, ?, ?, 1, 0, ?)',
      [id, userId, petId, name, now]
    );

    return { id, user_id: userId, pet_id: petId, name, level: 1, exp: 0, acquired_at: now };
  }

  // 喂养灵宠（增加经验）
  async feedPet(userId: string, petId: string, exp: number): Promise<UserPet | null> {
    const pet = (await db.get(
      'SELECT * FROM user_pets WHERE user_id = ? AND pet_id = ?',
      [userId, petId]
    )) as UserPet | undefined;
    if (!pet) return null;

    const newExp = pet.exp + exp;
    let newLevel = pet.level;

    // 升级（上限100级）
    const MAX_PET_LEVEL = 100;
    while (newLevel < MAX_PET_LEVEL) {
      const expToLevel = newLevel * 100;
      if (newExp < expToLevel) break;
      newLevel++;
    }

    await db.run(
      'UPDATE user_pets SET exp = ?, level = ? WHERE user_id = ? AND pet_id = ?',
      [newExp, newLevel, userId, petId]
    );

    return { ...pet, exp: newExp, level: newLevel };
  }

  // 获取灵宠加成
  async getPetBonus(userId: string): Promise<Record<string, number>> {
    const pets = await this.getUserPets(userId);
    const MAX_BONUS_PER_TYPE = 2.0; // 每种属性最大加成 200%
    const bonuses: Record<string, number> = {};
    for (const pet of pets) {
      const bonus = Math.min(pet.effect_value * Math.min(pet.level, 100), MAX_BONUS_PER_TYPE);
      if (pet.effect_type === 'all') {
        for (const type of ['steps', 'running', 'cycling', 'exercise', 'calories', 'sleep']) {
          bonuses[type] = Math.min((bonuses[type] || 0) + bonus, MAX_BONUS_PER_TYPE);
        }
      } else {
        bonuses[pet.effect_type] = Math.min((bonuses[pet.effect_type] || 0) + bonus, MAX_BONUS_PER_TYPE);
      }
    }
    return bonuses;
  }

  async findById(id: string): Promise<Pet | null> {
    return (await db.get('SELECT * FROM pets WHERE id = ?', [id])) as Pet | null;
  }
}

export const petRepository = new PetRepository();

// ==================== 药材系统 ====================

export interface Herb {
  id: string;
  name: string;
  description: string | null;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  type: 'material' | 'spirit' | 'mineral' | 'wood';
  effect_type: string;
  effect_value: number;
  required_realm: number;
  price: number;
  created_at: string;
}

export interface UserHerb {
  id: string;
  user_id: string;
  herb_id: string;
  quantity: number;
  acquired_at: string;
}

// 药材仓库
class HerbRepository {
  // 获取所有药材
  async findAll(): Promise<Herb[]> {
    return (await db.all('SELECT * FROM herbs ORDER BY rarity DESC, required_realm ASC')) as Herb[];
  }

  // 获取用户药材
  async getUserHerbs(userId: string): Promise<(UserHerb & Herb)[]> {
    return (await db.all(
      `SELECT uh.*, h.name, h.description, h.rarity, h.type, h.effect_type, h.effect_value, h.required_realm, h.price
       FROM user_herbs uh
       JOIN herbs h ON uh.herb_id = h.id
       WHERE uh.user_id = ?
       ORDER BY h.rarity DESC, h.required_realm ASC`,
      [userId]
    )) as (UserHerb & Herb)[];
  }

  // 添加药材
  async addHerb(userId: string, herbId: string, quantity: number = 1): Promise<UserHerb> {
    if (quantity < 1) throw new Error('数量必须大于0');
    const existing = (await db.get(
      'SELECT * FROM user_herbs WHERE user_id = ? AND herb_id = ?',
      [userId, herbId]
    )) as UserHerb | undefined;

    if (existing) {
      await db.run(
        'UPDATE user_herbs SET quantity = quantity + ? WHERE user_id = ? AND herb_id = ?',
        [quantity, userId, herbId]
      );
      return { ...existing, quantity: existing.quantity + quantity };
    }

    const id = uuidv4();
    const now = new Date().toISOString();
    await db.run(
      'INSERT INTO user_herbs (id, user_id, herb_id, quantity, acquired_at) VALUES (?, ?, ?, ?, ?)',
      [id, userId, herbId, quantity, now]
    );

    return { id, user_id: userId, herb_id: herbId, quantity, acquired_at: now };
  }

  // 消耗药材
  async useHerb(userId: string, herbId: string, quantity: number = 1): Promise<boolean> {
    const herb = (await db.get(
      'SELECT * FROM user_herbs WHERE user_id = ? AND herb_id = ? AND quantity >= ?',
      [userId, herbId, quantity]
    )) as UserHerb | undefined;
    if (!herb) return false;

    const currentQty = herb.quantity;
    if (currentQty > quantity) {
      await db.run(
        'UPDATE user_herbs SET quantity = quantity - ? WHERE user_id = ? AND herb_id = ?',
        [quantity, userId, herbId]
      );
    } else {
      await db.run(
        'DELETE FROM user_herbs WHERE user_id = ? AND herb_id = ?',
        [userId, herbId]
      );
    }
    return true;
  }

  async findById(id: string): Promise<Herb | null> {
    return (await db.get('SELECT * FROM herbs WHERE id = ?', [id])) as Herb | null;
  }
}

export const herbRepository = new HerbRepository();