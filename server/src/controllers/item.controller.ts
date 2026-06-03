import { Request, Response, NextFunction } from 'express';
import { artifactRepository, petRepository, herbRepository } from '../models/item.repository';
import { userRepository } from '../models/user.repository';
import { checkinRepository } from '../models/checkin.repository';
import { taskService } from '../services/task.service';
import db from '../models/database';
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

export class ItemController {
  // ==================== 法宝 API ====================

  getAllArtifacts(req: Request, res: Response, next: NextFunction): void {
    try {
      const artifacts = artifactRepository.findAll();
      res.json({ code: 0, message: 'success', data: artifacts, timestamp: Date.now() });
    } catch (error) {
      next(error);
    }
  }

  getUserArtifacts(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const artifacts = artifactRepository.getUserArtifacts(userId);
      res.json({ code: 0, message: 'success', data: artifacts, timestamp: Date.now() });
    } catch (error) {
      next(error);
    }
  }

  getEquippedArtifacts(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const artifacts = artifactRepository.getEquippedArtifacts(userId);
      res.json({ code: 0, message: 'success', data: artifacts, timestamp: Date.now() });
    } catch (error) {
      next(error);
    }
  }

  toggleEquipArtifact(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const artifactId = req.params.artifactId;

      const success = artifactRepository.toggleEquip(userId, artifactId);
      if (!success) {
        res.json({ code: 400, message: '装备失败，境界不足或物品不存在', timestamp: Date.now() });
        return;
      }

      const artifacts = artifactRepository.getUserArtifacts(userId);
      res.json({ code: 0, message: '操作成功', data: artifacts, timestamp: Date.now() });
    } catch (error) {
      next(error);
    }
  }

  getArtifactBonus(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const bonus = {
        steps: artifactRepository.getEffectBonus(userId, 'steps'),
        running: artifactRepository.getEffectBonus(userId, 'running'),
        cycling: artifactRepository.getEffectBonus(userId, 'cycling'),
        exercise: artifactRepository.getEffectBonus(userId, 'exercise'),
        calories: artifactRepository.getEffectBonus(userId, 'calories'),
        sleep: artifactRepository.getEffectBonus(userId, 'sleep'),
      };
      res.json({ code: 0, message: 'success', data: bonus, timestamp: Date.now() });
    } catch (error) {
      next(error);
    }
  }

  addArtifact(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const artifactId = req.params.artifactId;
      const quantity = Math.min(Math.max(1, parseInt(req.body.quantity) || 1), 10000);

      const artifact = artifactRepository.addArtifact(userId, artifactId, quantity);
      res.json({ code: 0, message: '添加成功', data: artifact, timestamp: Date.now() });
    } catch (error) {
      next(error);
    }
  }

  // ==================== 灵宠 API ====================

  getAllPets(req: Request, res: Response, next: NextFunction): void {
    try {
      const pets = petRepository.findAll();
      res.json({ code: 0, message: 'success', data: pets, timestamp: Date.now() });
    } catch (error) {
      next(error);
    }
  }

  getUserPets(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const pets = petRepository.getUserPets(userId);
      res.json({ code: 0, message: 'success', data: pets, timestamp: Date.now() });
    } catch (error) {
      next(error);
    }
  }

  obtainPet(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const petId = req.params.petId;
      const customName = req.body.name;

      const pet = petRepository.addPet(userId, petId, customName);
      res.json({ code: 0, message: '获得灵宠成功', data: pet, timestamp: Date.now() });
    } catch (error) {
      if (error instanceof Error && error.message.includes('不存在')) {
        res.status(400).json({ code: 400, message: '灵宠不存在', timestamp: Date.now() });
      } else {
        next(error);
      }
    }
  }

  feedPet(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const petId = req.params.petId;
      const exp = Math.min(Math.max(parseInt(req.body.exp) || 50, 1), 1000);

      const pet = petRepository.feedPet(userId, petId, exp);
      if (!pet) {
        res.json({ code: 400, message: '灵宠不存在', timestamp: Date.now() });
        return;
      }

      res.json({ code: 0, message: '喂养成功', data: pet, timestamp: Date.now() });
    } catch (error) {
      next(error);
    }
  }

  getPetBonus(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const bonus = petRepository.getPetBonus(userId);
      res.json({ code: 0, message: 'success', data: bonus, timestamp: Date.now() });
    } catch (error) {
      next(error);
    }
  }

  // ==================== 药材 API ====================

  getAllHerbs(req: Request, res: Response, next: NextFunction): void {
    try {
      const herbs = herbRepository.findAll();
      res.json({ code: 0, message: 'success', data: herbs, timestamp: Date.now() });
    } catch (error) {
      next(error);
    }
  }

  getUserHerbs(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const herbs = herbRepository.getUserHerbs(userId);
      res.json({ code: 0, message: 'success', data: herbs, timestamp: Date.now() });
    } catch (error) {
      next(error);
    }
  }

  addHerb(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const herbId = req.params.herbId;
      const quantity = Math.min(Math.max(1, parseInt(req.body.quantity) || 1), 10000);

      const herb = herbRepository.addHerb(userId, herbId, quantity);
      res.json({ code: 0, message: '添加成功', data: herb, timestamp: Date.now() });
    } catch (error) {
      next(error);
    }
  }

  useHerb(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const herbId = req.params.herbId;
      const quantity = Math.min(Math.max(1, parseInt(req.body.quantity) || 1), 99);

      const { withTransactionSync } = require('../models/database');

      const result = withTransactionSync(() => {
        const herb = herbRepository.findById(herbId);
        if (!herb) return { error: '药材不存在' };

        const success = herbRepository.useHerb(userId, herbId, quantity);
        if (!success) return null;

        // 根据药材效果类型应用效果
        let effectDescription = '';
        const totalEffect = herb.effect_value * quantity;

        switch (herb.effect_type) {
          case 'qi_boost':
          case 'qi_bonus': {
            const qiGain = Math.floor(totalEffect);
            userRepository.addQi(userId, qiGain);
            effectDescription = `真气 +${qiGain}`;
            break;
          }
          case 'all': {
            const qiGain = Math.floor(totalEffect * 10);
            userRepository.addQi(userId, qiGain);
            effectDescription = `全属性提升，真气 +${qiGain}`;
            break;
          }
          case 'fire':
          case 'ice':
          case 'thunder': {
            const qiGain = Math.floor(totalEffect * 5);
            userRepository.addQi(userId, qiGain);
            effectDescription = `${herb.effect_type === 'fire' ? '火' : herb.effect_type === 'ice' ? '冰' : '雷'}属性提升，真气 +${qiGain}`;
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

      res.json({
        code: 0,
        message: `使用成功！${result.effectDescription}`,
        data: {
          herb_id: herbId,
          quantity_used: quantity,
          effect_type: result.herb.effect_type,
          effect_value: result.totalEffect,
          currency: userRepository.getCurrency(userId),
        },
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // ==================== 货币相关 ====================

  // 获取货币余额
  getCurrency(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const currency = userRepository.getCurrency(userId);
      res.json({ code: 0, message: 'success', data: currency, timestamp: Date.now() });
    } catch (error) {
      next(error);
    }
  }

  // 获取灵石余额（兼容旧接口）
  getStones(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const currency = userRepository.getCurrency(userId);
      res.json({ code: 0, message: 'success', data: { stones: currency.stones, ...currency }, timestamp: Date.now() });
    } catch (error) {
      next(error);
    }
  }

  // 购买法宝
  buyArtifact(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const artifactId = req.params.artifactId;

      const artifact = artifactRepository.findById(artifactId);
      if (!artifact) {
        res.json({ code: 400, message: '法宝不存在', timestamp: Date.now() });
        return;
      }

      const userCultivation = db.prepare('SELECT realm_level FROM user_cultivation WHERE user_id = ?').get(userId) as { realm_level: number } | undefined;
      if (userCultivation && artifact.required_realm > userCultivation.realm_level) {
        res.json({ code: 400, message: `境界不足，需要境界 ${artifact.required_realm}`, timestamp: Date.now() });
        return;
      }

      const { withTransactionSync } = require('../models/database');
      const result = withTransactionSync(() => {
        const currency = (artifact.price_currency || 'copper') as CurrencyType;
        if (!userRepository.deductCurrency(userId, artifact.price, currency)) {
          return null;
        }
        artifactRepository.addArtifact(userId, artifactId, 1);
        taskService.onBuy(userId);
        return { artifact, currency: userRepository.getCurrency(userId) };
      });

      if (!result) {
        res.json({ code: 400, message: `${getCurrencyName((artifact.price_currency || 'copper') as CurrencyType)}不足`, timestamp: Date.now() });
        return;
      }

      res.json({
        code: 0,
        message: '购买成功',
        data: result,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 购买灵宠
  buyPet(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const petId = req.params.petId;
      const customName = req.body.name;

      const pet = petRepository.findById(petId);
      if (!pet) {
        res.json({ code: 400, message: '灵宠不存在', timestamp: Date.now() });
        return;
      }

      const userCultivation = db.prepare('SELECT realm_level FROM user_cultivation WHERE user_id = ?').get(userId) as { realm_level: number } | undefined;
      if (userCultivation && pet.required_realm > userCultivation.realm_level) {
        res.json({ code: 400, message: `境界不足，需要境界 ${pet.required_realm}`, timestamp: Date.now() });
        return;
      }

      const { withTransactionSync } = require('../models/database');
      const result = withTransactionSync(() => {
        const currency = (pet.price_currency || 'copper') as CurrencyType;
        if (!userRepository.deductCurrency(userId, pet.price, currency)) {
          return null;
        }
        const newPet = petRepository.addPet(userId, petId, customName);
        taskService.onBuy(userId);
        return { pet: newPet, currency: userRepository.getCurrency(userId) };
      });

      if (!result) {
        res.json({ code: 400, message: `${getCurrencyName((pet.price_currency || 'copper') as CurrencyType)}不足`, timestamp: Date.now() });
        return;
      }

      res.json({
        code: 0,
        message: '购买成功',
        data: result,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 购买药材
  buyHerb(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const herbId = req.params.herbId;
      const quantity = Math.min(Math.max(1, parseInt(req.body.quantity) || 1), 99);

      const herb = herbRepository.findById(herbId);
      if (!herb) {
        res.json({ code: 400, message: '药材不存在', timestamp: Date.now() });
        return;
      }

      const { withTransactionSync } = require('../models/database');
      const result = withTransactionSync(() => {
        const currency = (herb.price_currency || 'copper') as CurrencyType;
        const totalPrice = herb.price * quantity;
        if (!userRepository.deductCurrency(userId, totalPrice, currency)) {
          return null;
        }
        herbRepository.addHerb(userId, herbId, quantity);
        taskService.onBuy(userId);
        return { herb, quantity, currency: userRepository.getCurrency(userId) };
      });

      if (!result) {
        res.json({ code: 400, message: `${getCurrencyName((herb.price_currency || 'copper') as CurrencyType)}不足`, timestamp: Date.now() });
        return;
      }

      res.json({
        code: 0,
        message: '购买成功',
        data: result,
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 每日签到领取铜钱
  checkin(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const today = new Date().toISOString().split('T')[0];

      const existingCheckin = checkinRepository.findByUserAndDate(userId, today);
      if (existingCheckin) {
        res.status(400).json({
          code: 400,
          message: '今日已签到',
          data: { currency: userRepository.getCurrency(userId) },
          timestamp: Date.now(),
        });
        return;
      }

      const lastCheckin = checkinRepository.findLastCheckin(userId);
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

      const { withTransactionSync } = require('../models/database');
      withTransactionSync(() => {
        checkinRepository.create(userId, today, totalBonus, streakDays);
        userRepository.addCopper(userId, totalBonus);
        taskService.onCheckin(userId);
      });

      res.json({
        code: 0,
        message: '签到成功',
        data: {
          bonus: totalBonus,
          base_bonus: baseBonus,
          streak_bonus: streakBonus,
          streak_days: streakDays,
          currency: userRepository.getCurrency(userId),
        },
        timestamp: Date.now(),
      });
    } catch (error) {
      next(error);
    }
  }

  // 获取签到信息
  getCheckinStatus(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const today = new Date().toISOString().split('T')[0];

      const todayCheckin = checkinRepository.findByUserAndDate(userId, today);
      const currentStreak = checkinRepository.getStreak(userId);
      const recentCheckins = checkinRepository.findByUser(userId, 7);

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
    } catch (error) {
      next(error);
    }
  }
}

export const itemController = new ItemController();
