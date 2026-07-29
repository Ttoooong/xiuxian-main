import { Request, Response, NextFunction } from 'express';
import { artifactRepository, petRepository, herbRepository } from '../models/item.repository';
import { userRepository } from '../models/user.repository';
import { checkinRepository } from '../models/checkin.repository';
import { taskService } from '../services/task.service';
import { withTransaction } from '../models/database';
import crypto from 'crypto';

type CurrencyType = 'copper' | 'silver' | 'gold';

const CURRENCY_NAMES: Record<CurrencyType, string> = {
  copper: '铜钱',
  silver: '银两',
  gold: '金锭',
};

function getCurrencyName(currency: string): string {
  return CURRENCY_NAMES[currency as CurrencyType] || '铜钱';
}

const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export class ItemController {
  // ==================== 法宝 API ====================

  getAllArtifacts = asyncHandler(async (req: Request, res: Response) => {
    const artifacts = await artifactRepository.findAll();
    res.json({ code: 0, message: 'success', data: artifacts, timestamp: Date.now() });
  });

  getUserArtifacts = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const artifacts = await artifactRepository.getUserArtifacts(userId);
    res.json({ code: 0, message: 'success', data: artifacts, timestamp: Date.now() });
  });

  getEquippedArtifacts = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const artifacts = await artifactRepository.getEquippedArtifacts(userId);
    res.json({ code: 0, message: 'success', data: artifacts, timestamp: Date.now() });
  });

  toggleEquipArtifact = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const artifactId = req.params.artifactId;

    const success = await artifactRepository.toggleEquip(userId, artifactId);
    if (!success) {
      res.json({ code: 400, message: '装备失败，境界不足或物品不存在', timestamp: Date.now() });
      return;
    }

    const artifacts = await artifactRepository.getUserArtifacts(userId);
    res.json({ code: 0, message: '操作成功', data: artifacts, timestamp: Date.now() });
  });

  getArtifactBonus = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const [steps, running, cycling, exercise, calories, sleep] = await Promise.all([
      artifactRepository.getEffectBonus(userId, 'steps'),
      artifactRepository.getEffectBonus(userId, 'running'),
      artifactRepository.getEffectBonus(userId, 'cycling'),
      artifactRepository.getEffectBonus(userId, 'exercise'),
      artifactRepository.getEffectBonus(userId, 'calories'),
      artifactRepository.getEffectBonus(userId, 'sleep'),
    ]);
    const bonus = { steps, running, cycling, exercise, calories, sleep };
    res.json({ code: 0, message: 'success', data: bonus, timestamp: Date.now() });
  });

  addArtifact = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const artifactId = req.params.artifactId;
    const quantity = Math.min(Math.max(1, parseInt(req.body.quantity) || 1), 10000);

    const artifact = await artifactRepository.addArtifact(userId, artifactId, quantity);
    res.json({ code: 0, message: '添加成功', data: artifact, timestamp: Date.now() });
  });

  // ==================== 灵宠 API ====================

  getAllPets = asyncHandler(async (req: Request, res: Response) => {
    const pets = await petRepository.findAll();
    res.json({ code: 0, message: 'success', data: pets, timestamp: Date.now() });
  });

  getUserPets = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const pets = await petRepository.getUserPets(userId);
    res.json({ code: 0, message: 'success', data: pets, timestamp: Date.now() });
  });

  obtainPet = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const petId = req.params.petId;
    const customName = req.body.name;

    try {
      const pet = await petRepository.addPet(userId, petId, customName);
      res.json({ code: 0, message: '获得灵宠成功', data: pet, timestamp: Date.now() });
    } catch (error) {
      if (error instanceof Error && error.message.includes('不存在')) {
        res.status(400).json({ code: 400, message: '灵宠不存在', timestamp: Date.now() });
      } else {
        throw error;
      }
    }
  });

  feedPet = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const petId = req.params.petId;
    const exp = Math.min(Math.max(parseInt(req.body.exp) || 50, 1), 1000);

    const pet = await petRepository.feedPet(userId, petId, exp);
    if (!pet) {
      res.json({ code: 400, message: '灵宠不存在', timestamp: Date.now() });
      return;
    }

    res.json({ code: 0, message: '喂养成功', data: pet, timestamp: Date.now() });
  });

  getPetBonus = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const bonus = await petRepository.getPetBonus(userId);
    res.json({ code: 0, message: 'success', data: bonus, timestamp: Date.now() });
  });

  // ==================== 药材 API ====================

  getAllHerbs = asyncHandler(async (req: Request, res: Response) => {
    const herbs = await herbRepository.findAll();
    res.json({ code: 0, message: 'success', data: herbs, timestamp: Date.now() });
  });

  getUserHerbs = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const herbs = await herbRepository.getUserHerbs(userId);
    res.json({ code: 0, message: 'success', data: herbs, timestamp: Date.now() });
  });

  addHerb = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const herbId = req.params.herbId;
    const quantity = Math.min(Math.max(1, parseInt(req.body.quantity) || 1), 10000);

    const herb = await herbRepository.addHerb(userId, herbId, quantity);
    res.json({ code: 0, message: '添加成功', data: herb, timestamp: Date.now() });
  });

  useHerb = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const herbId = req.params.herbId;
    const quantity = Math.min(Math.max(1, parseInt(req.body.quantity) || 1), 99);

    const result = await withTransaction(async (tx) => {
      const herb = await herbRepository.findById(herbId);
      if (!herb) return { error: '药材不存在' as const };

      const success = await herbRepository.useHerb(userId, herbId, quantity);
      if (!success) return null;

      let effectDescription = '';
      const totalEffect = herb.effect_value * quantity;

      switch (herb.effect_type) {
        case 'qi_boost':
        case 'qi_bonus': {
          const qiGain = Math.floor(totalEffect);
          await userRepository.addQi(userId, qiGain, tx);
          effectDescription = `真气 +${qiGain}`;
          break;
        }
        case 'all': {
          const qiGain = Math.floor(totalEffect * 10);
          await userRepository.addQi(userId, qiGain, tx);
          effectDescription = `全属性提升，真气 +${qiGain}`;
          break;
        }
        case 'fire':
        case 'ice':
        case 'thunder': {
          const qiGain = Math.floor(totalEffect * 5);
          await userRepository.addQi(userId, qiGain, tx);
          const element = herb.effect_type === 'fire' ? '火' : herb.effect_type === 'ice' ? '冰' : '雷';
          effectDescription = `${element}属性提升，真气 +${qiGain}`;
          break;
        }
        case 'material':
          effectDescription = '材料已消耗，可用于炼丹';
          break;
        default:
          effectDescription = '使用成功';
      }

      return { herb, effectDescription, totalEffect };
    });

    if (!result) {
      res.json({ code: 400, message: '药材数量不足', timestamp: Date.now() });
      return;
    }

    if ('error' in result) {
      res.json({ code: 400, message: result.error, timestamp: Date.now() });
      return;
    }

    const currency = await userRepository.getCurrency(userId);
    res.json({
      code: 0,
      message: `使用成功！${result.effectDescription}`,
      data: {
        herb_id: herbId,
        quantity_used: quantity,
        effect_type: result.herb.effect_type,
        effect_value: result.totalEffect,
        currency,
      },
      timestamp: Date.now(),
    });
  });

  // ==================== 货币相关 ====================

  getCurrency = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const currency = await userRepository.getCurrency(userId);
    res.json({ code: 0, message: 'success', data: currency, timestamp: Date.now() });
  });

  getStones = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const currency = await userRepository.getCurrency(userId);
    res.json({ code: 0, message: 'success', data: { ...currency, stones: currency.stones }, timestamp: Date.now() });
  });

  // 购买法宝
  buyArtifact = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const artifactId = req.params.artifactId;

    const artifact = await artifactRepository.findById(artifactId);
    if (!artifact) {
      res.json({ code: 400, message: '法宝不存在', timestamp: Date.now() });
      return;
    }

    const userCultivation = await userRepository.getCultivation(userId);
    if (userCultivation && artifact.required_realm > userCultivation.realm_level) {
      res.json({ code: 400, message: `境界不足，需要境界 ${artifact.required_realm}`, timestamp: Date.now() });
      return;
    }

    const result = await withTransaction(async (tx) => {
      const deducted = await userRepository.deductCurrency(userId, artifact.price, 'copper');
      if (!deducted) return null;
      await artifactRepository.addArtifact(userId, artifactId, 1);
      await taskService.onBuy(userId);
      const currency = await userRepository.getCurrency(userId);
      return { artifact, currency };
    });

    if (!result) {
      res.json({ code: 400, message: `${getCurrencyName('copper')}不足`, timestamp: Date.now() });
      return;
    }

    res.json({
      code: 0,
      message: '购买成功',
      data: result,
      timestamp: Date.now(),
    });
  });

  // 购买灵宠
  buyPet = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const petId = req.params.petId;
    const customName = req.body.name;

    const pet = await petRepository.findById(petId);
    if (!pet) {
      res.json({ code: 400, message: '灵宠不存在', timestamp: Date.now() });
      return;
    }

    const userCultivation = await userRepository.getCultivation(userId);
    if (userCultivation && pet.required_realm > userCultivation.realm_level) {
      res.json({ code: 400, message: `境界不足，需要境界 ${pet.required_realm}`, timestamp: Date.now() });
      return;
    }

    const result = await withTransaction(async (tx) => {
      const deducted = await userRepository.deductCurrency(userId, pet.price, 'copper');
      if (!deducted) return null;
      const newPet = await petRepository.addPet(userId, petId, customName);
      await taskService.onBuy(userId);
      const currency = await userRepository.getCurrency(userId);
      return { pet: newPet, currency };
    });

    if (!result) {
      res.json({ code: 400, message: `${getCurrencyName('copper')}不足`, timestamp: Date.now() });
      return;
    }

    res.json({
      code: 0,
      message: '购买成功',
      data: result,
      timestamp: Date.now(),
    });
  });

  // 购买药材
  buyHerb = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const herbId = req.params.herbId;
    const quantity = Math.min(Math.max(1, parseInt(req.body.quantity) || 1), 99);

    const herb = await herbRepository.findById(herbId);
    if (!herb) {
      res.json({ code: 400, message: '药材不存在', timestamp: Date.now() });
      return;
    }

    const result = await withTransaction(async (tx) => {
      const totalPrice = herb.price * quantity;
      const deducted = await userRepository.deductCurrency(userId, totalPrice, 'copper');
      if (!deducted) return null;
      await herbRepository.addHerb(userId, herbId, quantity);
      await taskService.onBuy(userId);
      const currency = await userRepository.getCurrency(userId);
      return { herb, quantity, currency };
    });

    if (!result) {
      res.json({ code: 400, message: `${getCurrencyName('copper')}不足`, timestamp: Date.now() });
      return;
    }

    res.json({
      code: 0,
      message: '购买成功',
      data: result,
      timestamp: Date.now(),
    });
  });

  // 每日签到领取铜钱
  checkin = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const today = new Date().toISOString().split('T')[0];

    const existingCheckin = await checkinRepository.findByUserAndDate(userId, today);
    if (existingCheckin) {
      const currency = await userRepository.getCurrency(userId);
      res.status(400).json({
        code: 400,
        message: '今日已签到',
        data: { currency },
        timestamp: Date.now(),
      });
      return;
    }

    const lastCheckin = await checkinRepository.findLastCheckin(userId);
    let streakDays = 1;

    if (lastCheckin) {
      const [ly, lm, ld] = lastCheckin.checkin_date.split('-').map(Number);
      const [ty, tm, td] = today.split('-').map(Number);
      const diffDays = Math.round(
        (Date.UTC(ty, tm - 1, td) - Date.UTC(ly, lm - 1, ld)) / 86400000
      );

      if (diffDays === 1) {
        streakDays = lastCheckin.streak_days + 1;
      } else if (diffDays > 1) {
        streakDays = 1;
      }
    }

    const baseBonus = 30 + crypto.randomInt(71);
    const streakBonus = Math.min(streakDays * 10, 200);
    const totalBonus = baseBonus + streakBonus;

    await withTransaction(async (tx) => {
      await checkinRepository.create(userId, today, totalBonus, streakDays, tx);
      await userRepository.addCopper(userId, totalBonus, tx);
      await taskService.onCheckin(userId);
    });

    const currency = await userRepository.getCurrency(userId);
    res.json({
      code: 0,
      message: '签到成功',
      data: {
        bonus: totalBonus,
        base_bonus: baseBonus,
        streak_bonus: streakBonus,
        streak_days: streakDays,
        currency,
      },
      timestamp: Date.now(),
    });
  });

  // 获取签到信息
  getCheckinStatus = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const today = new Date().toISOString().split('T')[0];

    const todayCheckin = await checkinRepository.findByUserAndDate(userId, today);
    const currentStreak = await checkinRepository.getStreak(userId);
    const recentCheckins = await checkinRepository.findByUser(userId, 7);

    res.json({
      code: 0,
      message: 'success',
      data: {
        checked_in_today: !!todayCheckin,
        current_streak: currentStreak,
        today_bonus: todayCheckin?.copper_bonus ?? 0,
        recent_checkins: recentCheckins.map(c => ({
          date: c.checkin_date,
          bonus: c.copper_bonus,
          streak_days: c.streak_days,
        })),
      },
      timestamp: Date.now(),
    });
  });
}

export const itemController = new ItemController();