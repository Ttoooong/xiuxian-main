import { Request, Response, NextFunction } from 'express';
import { artifactRepository, petRepository, herbRepository } from '../models/item.repository';
import { userRepository } from '../models/user.repository';
import { checkinRepository } from '../models/checkin.repository';
import { taskService } from '../services/task.service';
import db from '../models/database';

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
      const quantity = parseInt(req.body.quantity) || 1;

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
      res.json({ code: 400, message: '灵宠不存在', timestamp: Date.now() });
    }
  }

  feedPet(req: Request, res: Response, next: NextFunction): void {
    try {
      const userId = req.userId!;
      const petId = req.params.petId;
      const exp = parseInt(req.body.exp) || 50;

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
      const quantity = parseInt(req.body.quantity) || 1;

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
      const quantity = parseInt(req.body.quantity) || 1;

      const herb = herbRepository.findById(herbId);
      if (!herb) {
        res.json({ code: 400, message: '药材不存在', timestamp: Date.now() });
        return;
      }

      const success = herbRepository.useHerb(userId, herbId, quantity);
      if (!success) {
        res.json({ code: 400, message: '药材数量不足', timestamp: Date.now() });
        return;
      }

      // 根据药材效果类型应用效果
      let effectDescription = '';
      const totalEffect = herb.effect_value * quantity;

      switch (herb.effect_type) {
        case 'qi_boost': {
          const cultivation = userRepository.getCultivation(userId);
          if (cultivation) {
            userRepository.updateCultivation(userId, {
              total_qi: cultivation.total_qi + totalEffect,
              current_qi: cultivation.current_qi + totalEffect,
            });
          }
          effectDescription = `真气 +${totalEffect}`;
          break;
        }
        case 'exp_boost': {
          // 灵宠经验或其他经验加成
          effectDescription = `经验 +${totalEffect}`;
          break;
        }
        default:
          effectDescription = '使用成功';
      }

      res.json({
        code: 0,
        message: `使用成功！${effectDescription}`,
        data: {
          herb_id: herbId,
          quantity_used: quantity,
          effect_type: herb.effect_type,
          effect_value: totalEffect,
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

      const currency = (artifact.price_currency || 'copper') as CurrencyType;
      if (!userRepository.deductCurrency(userId, artifact.price, currency)) {
        res.json({ code: 400, message: `${getCurrencyName(currency)}不足`, timestamp: Date.now() });
        return;
      }

      artifactRepository.addArtifact(userId, artifactId, 1);
      taskService.onBuy(userId);

      res.json({
        code: 0,
        message: '购买成功',
        data: { artifact, currency: userRepository.getCurrency(userId) },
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

      const currency = (pet.price_currency || 'copper') as CurrencyType;
      if (!userRepository.deductCurrency(userId, pet.price, currency)) {
        res.json({ code: 400, message: `${getCurrencyName(currency)}不足`, timestamp: Date.now() });
        return;
      }

      const newPet = petRepository.addPet(userId, petId, customName);
      taskService.onBuy(userId);

      res.json({
        code: 0,
        message: '购买成功',
        data: { pet: newPet, currency: userRepository.getCurrency(userId) },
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
      const quantity = parseInt(req.body.quantity) || 1;

      const herb = herbRepository.findById(herbId);
      if (!herb) {
        res.json({ code: 400, message: '药材不存在', timestamp: Date.now() });
        return;
      }

      const currency = (herb.price_currency || 'copper') as CurrencyType;
      const totalPrice = herb.price * quantity;

      if (!userRepository.deductCurrency(userId, totalPrice, currency)) {
        res.json({ code: 400, message: `${getCurrencyName(currency)}不足`, timestamp: Date.now() });
        return;
      }

      herbRepository.addHerb(userId, herbId, quantity);
      taskService.onBuy(userId);

      res.json({
        code: 0,
        message: '购买成功',
        data: { herb, quantity, currency: userRepository.getCurrency(userId) },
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
        const lastDate = new Date(lastCheckin.checkin_date);
        const todayDate = new Date(today);
        const diffDays = Math.floor((todayDate.getTime() - lastDate.getTime()) / 86400000);

        if (diffDays === 1) {
          streakDays = lastCheckin.streak_days + 1;
        } else if (diffDays > 1) {
          streakDays = 1;
        }
      }

      const baseBonus = 30 + Math.floor(Math.random() * 71);
      const streakBonus = Math.min(streakDays * 10, 200);
      const totalBonus = baseBonus + streakBonus;

      userRepository.addCopper(userId, totalBonus);
      checkinRepository.create(userId, today, totalBonus, streakDays);
      taskService.onCheckin(userId);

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
