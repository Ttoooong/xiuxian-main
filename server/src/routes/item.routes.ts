import { Router } from 'express';
import { itemController } from '../controllers/item.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { requireAdmin } from '../middleware/rbac.middleware';
import { validate, feedPetSchema, buyPetSchema, obtainPetSchema, herbQuantitySchema, adminAddItemSchema } from '../validators';

const router = Router();

// ==================== 法宝 API ====================

// 获取所有法宝（商城）
router.get('/artifacts', authMiddleware, itemController.getAllArtifacts.bind(itemController));

// 获取用户法宝
router.get('/artifacts/mine', authMiddleware, itemController.getUserArtifacts.bind(itemController));

// 获取已装备法宝
router.get('/artifacts/equipped', authMiddleware, itemController.getEquippedArtifacts.bind(itemController));

// 装备/卸下法宝
router.post('/artifacts/:artifactId/toggle', authMiddleware, itemController.toggleEquipArtifact.bind(itemController));

// 获取法宝加成
router.get('/artifacts/bonus', authMiddleware, itemController.getArtifactBonus.bind(itemController));

// 管理员：添加法宝给用户
router.post('/artifacts/:artifactId/add', authMiddleware, requireAdmin, validate(adminAddItemSchema), itemController.addArtifact.bind(itemController));

// ==================== 灵宠 API ====================

// 获取所有灵宠（商城）
router.get('/pets', authMiddleware, itemController.getAllPets.bind(itemController));

// 获取用户灵宠
router.get('/pets/mine', authMiddleware, itemController.getUserPets.bind(itemController));

// 获得灵宠（管理员接口）
router.post('/pets/:petId/obtain', authMiddleware, requireAdmin, validate(obtainPetSchema), itemController.obtainPet.bind(itemController));

// 喂养灵宠
router.post('/pets/:petId/feed', authMiddleware, validate(feedPetSchema), itemController.feedPet.bind(itemController));

// 获取灵宠加成
router.get('/pets/bonus', authMiddleware, itemController.getPetBonus.bind(itemController));

// ==================== 药材 API ====================

// 获取所有药材
router.get('/herbs', authMiddleware, itemController.getAllHerbs.bind(itemController));

// 获取用户药材
router.get('/herbs/mine', authMiddleware, itemController.getUserHerbs.bind(itemController));

// 管理员：添加药材给用户
router.post('/herbs/:herbId/add', authMiddleware, requireAdmin, validate(adminAddItemSchema), itemController.addHerb.bind(itemController));

// ==================== 货币相关 ====================

// 获取货币余额
router.get('/currency', authMiddleware, itemController.getCurrency.bind(itemController));

// 获取灵石余额（兼容旧接口）
router.get('/stones', authMiddleware, itemController.getStones.bind(itemController));

// 购买法宝
router.post('/artifacts/:artifactId/buy', authMiddleware, itemController.buyArtifact.bind(itemController));

// 购买灵宠
router.post('/pets/:petId/buy', authMiddleware, validate(buyPetSchema), itemController.buyPet.bind(itemController));

// 购买药材
router.post('/herbs/:herbId/buy', authMiddleware, validate(herbQuantitySchema), itemController.buyHerb.bind(itemController));

// 使用药材
router.post('/herbs/:herbId/use', authMiddleware, validate(herbQuantitySchema), itemController.useHerb.bind(itemController));

// 每日签到领取铜钱
router.post('/checkin', authMiddleware, itemController.checkin.bind(itemController));

// 获取签到信息
router.get('/checkin/status', authMiddleware, itemController.getCheckinStatus.bind(itemController));

export default router;
