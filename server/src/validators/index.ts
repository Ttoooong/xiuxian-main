import Joi from 'joi';

// 密码强度校验：至少8位，含字母和数字
const passwordPattern = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

// 注册验证（手机号注册）
export const registerSchema = Joi.object({
  phone: Joi.string().pattern(/^1[3-9]\d{9}$/).required().messages({
    'string.base': '手机号必须是字符串',
    'string.pattern.base': '手机号格式不正确',
    'any.required': '手机号是必填项',
  }),
  password: Joi.string().min(8).max(100).pattern(passwordPattern).required().messages({
    'string.base': '密码必须是字符串',
    'string.min': '密码至少 {#limit} 个字符',
    'string.max': '密码最多 {#limit} 个字符',
    'string.pattern.base': '密码必须包含字母和数字',
    'any.required': '密码是必填项',
  }),
  code: Joi.string().length(6).optional().messages({
    'string.base': '验证码必须是字符串',
    'string.length': '验证码必须是6位',
  }),
  nickname: Joi.string().max(50).optional().messages({
    'string.base': '昵称必须是字符串',
    'string.max': '昵称最多 {#limit} 个字符',
  }),
  username: Joi.string().alphanum().min(2).max(30).optional().messages({
    'string.base': '用户名必须是字符串',
    'string.alphanum': '用户名只能包含字母和数字',
  }),
  email: Joi.string().email().optional().messages({
    'string.base': '邮箱必须是字符串',
    'string.email': '邮箱格式不正确',
  }),
}).options({ stripUnknown: true });

// 登录验证（手机号登录）
export const loginSchema = Joi.object({
  phone: Joi.string().pattern(/^1[3-9]\d{9}$/).required().messages({
    'string.base': '手机号必须是字符串',
    'string.pattern.base': '手机号格式不正确',
    'any.required': '手机号是必填项',
  }),
  password: Joi.string().required().messages({
    'string.base': '密码必须是字符串',
    'any.required': '密码是必填项',
  }),
}).options({ stripUnknown: true });

// 健康数据验证
export const healthDataSchema = Joi.object({
  date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().messages({
    'string.pattern.base': '日期格式不正确，应为 YYYY-MM-DD',
  }),
  steps: Joi.number().integer().min(0).max(1000000).optional().messages({
    'number.base': '步数必须是数字',
    'number.integer': '步数必须是整数',
    'number.min': '步数不能为负数',
    'number.max': '步数超出合理范围',
  }),
  running_distance: Joi.number().min(0).max(1000).optional().messages({
    'number.base': '跑步距离必须是数字',
    'number.min': '跑步距离不能为负数',
    'number.max': '跑步距离超出合理范围',
  }),
  cycling_distance: Joi.number().min(0).max(5000).optional().messages({
    'number.base': '骑行距离必须是数字',
    'number.min': '骑行距离不能为负数',
    'number.max': '骑行距离超出合理范围',
  }),
  exercise_duration: Joi.number().integer().min(0).max(1440).optional().messages({
    'number.base': '运动时长必须是数字',
    'number.integer': '运动时长必须是整数',
    'number.min': '运动时长不能为负数',
    'number.max': '运动时长超出合理范围（最多24小时）',
  }),
  calories: Joi.number().integer().min(0).max(50000).optional().messages({
    'number.base': '消耗热量必须是数字',
    'number.integer': '消耗热量必须是整数',
    'number.min': '消耗热量不能为负数',
    'number.max': '消耗热量超出合理范围',
  }),
  sleep_hours: Joi.number().min(0).max(24).optional().messages({
    'number.base': '睡眠时长必须是数字',
    'number.min': '睡眠时长不能为负数',
    'number.max': '睡眠时长不能超过24小时',
  }),
}).options({ stripUnknown: true });

// 用户更新验证
export const updateUserSchema = Joi.object({
  nickname: Joi.string().max(50).optional().messages({
    'string.base': '昵称必须是字符串',
    'string.max': '昵称最多 {#limit} 个字符',
  }),
  avatar: Joi.string().uri().max(255).optional().messages({
    'string.base': '头像必须是字符串',
    'string.uri': '头像必须是有效的 URL',
    'string.max': '头像 URL 最多 {#limit} 个字符',
  }),
  phone: Joi.string().pattern(/^1[3-9]\d{9}$/).optional().allow(null).messages({
    'string.base': '手机号必须是字符串',
    'string.pattern.base': '手机号格式不正确',
  }),
  email: Joi.string().email().optional().allow(null).messages({
    'string.base': '邮箱必须是字符串',
    'string.email': '邮箱格式不正确',
  }),
}).options({ stripUnknown: true });

// 短信重置密码验证
export const resetPasswordSchema = Joi.object({
  phone: Joi.string().pattern(/^1[3-9]\d{9}$/).required().messages({
    'string.pattern.base': '手机号格式不正确',
    'any.required': '手机号是必填项',
  }),
  code: Joi.string().length(6).required().messages({
    'string.length': '验证码必须是6位',
    'any.required': '验证码是必填项',
  }),
  new_password: Joi.string().min(8).max(100).pattern(passwordPattern).required().messages({
    'string.min': '新密码至少 {#limit} 个字符',
    'string.max': '新密码最多 {#limit} 个字符',
    'string.pattern.base': '新密码必须包含字母和数字',
    'any.required': '新密码是必填项',
  }),
}).options({ stripUnknown: true });

// 刷新令牌验证
export const refreshTokenSchema = Joi.object({
  refreshToken: Joi.string().min(10).max(2000).required().messages({
    'string.base': '刷新令牌必须是字符串',
    'string.min': '刷新令牌格式不正确',
    'string.max': '刷新令牌格式不正确',
    'any.required': '缺少刷新令牌',
  }),
}).options({ stripUnknown: true });

// 排行榜查询验证
export const leaderboardQuerySchema = Joi.object({
  type: Joi.string().valid('xian', 'daily', 'weekly', 'monthly').default('xian').messages({
    'any.only': '排行榜类型必须是 xian、daily、weekly 或 monthly',
  }),
  date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().messages({
    'string.pattern.base': '日期格式不正确，应为 YYYY-MM-DD',
  }),
  startDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional().messages({
    'string.pattern.base': '日期格式不正确，应为 YYYY-MM-DD',
  }),
  year: Joi.number().integer().min(2020).max(2100).optional().messages({
    'number.base': '年份必须是数字',
    'number.integer': '年份必须是整数',
    'number.min': '年份不能早于2020年',
    'number.max': '年份不能晚于2100年',
  }),
  month: Joi.number().integer().min(1).max(12).optional().messages({
    'number.base': '月份必须是数字',
    'number.integer': '月份必须是整数',
    'number.min': '月份最小为1',
    'number.max': '月份最大为12',
  }),
  limit: Joi.number().integer().min(1).max(500).default(100).messages({
    'number.base': 'limit 必须是数字',
    'number.integer': 'limit 必须是整数',
    'number.min': 'limit 最小为1',
    'number.max': 'limit 最大为500',
  }),
  offset: Joi.number().integer().min(0).max(10000).default(0).messages({
    'number.base': 'offset 必须是数字',
    'number.integer': 'offset 必须是整数',
    'number.min': 'offset 最小为0',
    'number.max': 'offset 最大为10000',
  }),
}).options({ stripUnknown: true });

// 好友请求验证
export const sendRequestByUsernameSchema = Joi.object({
  username: Joi.string().min(2).max(30).required().messages({
    'string.base': '用户名必须是字符串',
    'string.min': '用户名至少 {#limit} 个字符',
    'string.max': '用户名最多 {#limit} 个字符',
    'any.required': '用户名是必填项',
  }),
}).options({ stripUnknown: true });

// 创建宗门验证
export const createSectSchema = Joi.object({
  name: Joi.string().min(2).max(20).required().messages({
    'string.base': '宗门名称必须是字符串',
    'string.min': '宗门名称至少 {#limit} 个字符',
    'string.max': '宗门名称最多 {#limit} 个字符',
    'any.required': '宗门名称是必填项',
  }),
  description: Joi.string().max(200).optional().allow('').messages({
    'string.base': '宗门描述必须是字符串',
    'string.max': '宗门描述最多 {#limit} 个字符',
  }),
}).options({ stripUnknown: true });

// 购买丹药验证
export const buyPillSchema = Joi.object({
  quantity: Joi.number().integer().min(1).max(99).default(1).messages({
    'number.base': '数量必须是数字',
    'number.integer': '数量必须是整数',
    'number.min': '数量至少为 {#limit}',
    'number.max': '数量最多为 {#limit}',
  }),
}).options({ stripUnknown: true });

// 发送消息验证
export const sendMessageSchema = Joi.object({
  content: Joi.string().min(1).max(5000).required().messages({
    'string.base': '消息内容必须是字符串',
    'string.min': '消息不能为空',
    'string.max': '消息最多 {#limit} 个字符',
    'any.required': '消息内容是必填项',
  }),
  type: Joi.string().valid('text', 'image').default('text').messages({
    'any.only': '消息类型必须是 text 或 image',
  }),
}).options({ stripUnknown: true });

// 创建私聊会话验证
export const createPrivateRoomSchema = Joi.object({
  friend_id: Joi.string().uuid().required().messages({
    'string.base': '好友ID必须是字符串',
    'string.uuid': '好友ID格式不正确',
    'any.required': '缺少 friend_id',
  }),
}).options({ stripUnknown: true });

// 发布宗门公告验证
export const createAnnouncementSchema = Joi.object({
  title: Joi.string().min(1).max(100).required().messages({
    'string.base': '标题必须是字符串',
    'string.min': '标题不能为空',
    'string.max': '标题最多 {#limit} 个字符',
    'any.required': '标题是必填项',
  }),
  content: Joi.string().min(1).max(2000).required().messages({
    'string.base': '内容必须是字符串',
    'string.min': '内容不能为空',
    'string.max': '内容最多 {#limit} 个字符',
    'any.required': '内容是必填项',
  }),
  pinned: Joi.boolean().default(false),
}).options({ stripUnknown: true });

// 创建天劫验证
export const createTrialSchema = Joi.object({
  trial_type_id: Joi.string().required().messages({
    'string.base': '天劫类型ID必须是字符串',
    'any.required': '请选择天劫类型',
  }),
}).options({ stripUnknown: true });

// 天劫行动验证
export const trialActionSchema = Joi.object({
  action: Joi.string().valid('attack', 'defend', 'meditate', 'use_item', 'special_skill', 'sacrifice_qi', 'channel_power', 'use_artifact', 'call_pet', 'pray').required().messages({
    'string.base': '行动必须是字符串',
    'any.only': '无效的行动',
    'any.required': '请选择行动',
  }),
}).options({ stripUnknown: true });

// 跳过天劫验证
export const skipTrialSchema = Joi.object({}).options({ stripUnknown: true });

// 添加渡劫准备加成验证
export const addPreparationSchema = Joi.object({
  trial_id: Joi.string().required().messages({
    'any.required': '缺少 trial_id',
  }),
  preparation_type: Joi.string().valid('meditation', 'exercise', 'pill', 'artifact').required().messages({
    'any.required': '缺少 preparation_type',
    'any.only': '无效的准备类型',
  }),
  bonus_type: Joi.string().valid('attack', 'defense', 'hp').required().messages({
    'any.required': '缺少 bonus_type',
    'any.only': '无效的加成类型',
  }),
  bonus_value: Joi.number().integer().min(1).max(100).default(10).messages({
    'number.base': '加成值必须是数字',
    'number.integer': '加成值必须是整数',
    'number.min': '加成值至少为 {#limit}',
    'number.max': '加成值最多为 {#limit}',
  }),
}).options({ stripUnknown: true });

// 冥想记录验证
export const meditationSchema = Joi.object({
  duration_minutes: Joi.number().integer().min(1).max(480).required().messages({
    'number.base': '冥想时长必须是数字',
    'number.integer': '冥想时长必须是整数',
    'number.min': '冥想时长至少为 {#limit} 分钟',
    'number.max': '冥想时长最多为 {#limit} 分钟',
    'any.required': '请提供冥想时长',
  }),
}).options({ stripUnknown: true });

// 同步进度验证
export const syncProgressSchema = Joi.object({
  steps: Joi.number().integer().min(0).max(1000000).optional(),
  sleep_hours: Joi.number().min(0).max(24).optional(),
  exercise_duration: Joi.number().integer().min(0).max(1440).optional(),
}).options({ stripUnknown: true });

// 管理员：创建角色验证
export const createRoleSchema = Joi.object({
  name: Joi.string().min(2).max(50).required().messages({
    'string.base': '角色名必须是字符串',
    'string.min': '角色名至少 {#limit} 个字符',
    'string.max': '角色名最多 {#limit} 个字符',
    'any.required': 'name 是必填字段',
  }),
  description: Joi.string().max(200).optional().allow(''),
}).options({ stripUnknown: true });

// 管理员：创建权限验证
export const createPermissionSchema = Joi.object({
  name: Joi.string().min(2).max(50).required().messages({
    'string.base': '权限名必须是字符串',
    'string.min': '权限名至少 {#limit} 个字符',
    'string.max': '权限名最多 {#limit} 个字符',
    'any.required': 'name 是必填字段',
  }),
  description: Joi.string().max(200).optional().allow(''),
}).options({ stripUnknown: true });

// 管理员：分配角色验证
export const assignRoleSchema = Joi.object({
  roleId: Joi.string().required().messages({
    'string.base': '角色ID必须是字符串',
    'any.required': 'roleId 是必填字段',
  }),
}).options({ stripUnknown: true });

// 管理员：授予权限验证
export const grantPermissionSchema = Joi.object({
  permissionId: Joi.string().required().messages({
    'string.base': '权限ID必须是字符串',
    'any.required': 'permissionId 是必填字段',
  }),
}).options({ stripUnknown: true });

// VIP购买验证
export const purchaseVipSchema = Joi.object({
  level: Joi.number().integer().min(1).max(3).required().messages({
    'number.base': 'VIP等级必须是数字',
    'number.integer': 'VIP等级必须是整数',
    'number.min': 'VIP等级最小为 {#limit}',
    'number.max': 'VIP等级最大为 {#limit}',
    'any.required': '请选择VIP等级',
  }),
}).options({ stripUnknown: true });

// 用户设置更新验证
export const updateSettingsSchema = Joi.object({
  notification_enabled: Joi.number().integer().valid(0, 1).optional(),
  tribulation_reminder: Joi.number().integer().valid(0, 1).optional(),
  friend_request_notify: Joi.number().integer().valid(0, 1).optional(),
  sect_invite_notify: Joi.number().integer().valid(0, 1).optional(),
  marketing_push: Joi.number().integer().valid(0, 1).optional(),
  language: Joi.string().max(10).optional(),
  theme: Joi.string().max(20).optional(),
  onboarding_completed: Joi.number().integer().valid(0, 1).optional(),
}).options({ stripUnknown: true });

// 灵宠喂养验证
export const feedPetSchema = Joi.object({
  exp: Joi.number().integer().min(1).max(1000).default(50).messages({
    'number.base': '经验值必须是数字',
    'number.integer': '经验值必须是整数',
    'number.min': '经验值至少为 {#limit}',
    'number.max': '经验值最多为 {#limit}',
  }),
}).options({ stripUnknown: true });

// 购买灵宠验证
export const buyPetSchema = Joi.object({
  name: Joi.string().max(50).optional().allow('').messages({
    'string.base': '昵称必须是字符串',
    'string.max': '昵称最多 {#limit} 个字符',
  }),
}).options({ stripUnknown: true });

// 管理员：获得灵宠验证
export const obtainPetSchema = Joi.object({
  name: Joi.string().max(50).optional().allow('').messages({
    'string.base': '昵称必须是字符串',
    'string.max': '昵称最多 {#limit} 个字符',
  }),
}).options({ stripUnknown: true });

// 购买/使用药材验证
export const herbQuantitySchema = Joi.object({
  quantity: Joi.number().integer().min(1).max(99).default(1).messages({
    'number.base': '数量必须是数字',
    'number.integer': '数量必须是整数',
    'number.min': '数量至少为 {#limit}',
    'number.max': '数量最多为 {#limit}',
  }),
}).options({ stripUnknown: true });

// 管理员：添加物品验证
export const adminAddItemSchema = Joi.object({
  quantity: Joi.number().integer().min(1).max(10000).default(1).messages({
    'number.base': '数量必须是数字',
    'number.integer': '数量必须是整数',
    'number.min': '数量至少为 {#limit}',
    'number.max': '数量最多为 {#limit}',
  }),
}).options({ stripUnknown: true });

// 验证中间件工厂
export function validate(schema: Joi.Schema) {
  return (req: any, res: any, next: any) => {
    const { error, value } = schema.validate(req.body, { abortEarly: false });
    
    if (error) {
      const messages = error.details.map((detail: any) => detail.message);
      return res.status(400).json({
        code: 400,
        message: '数据验证失败',
        errors: messages,
        timestamp: Date.now(),
      });
    }
    
    req.body = value;
    next();
  };
}

// 查询参数验证中间件
export function validateQuery(schema: Joi.Schema) {
  return (req: any, res: any, next: any) => {
    const { error, value } = schema.validate(req.query, { abortEarly: false });
    
    if (error) {
      const messages = error.details.map((detail: any) => detail.message);
      return res.status(400).json({
        code: 400,
        message: '参数验证失败',
        errors: messages,
        timestamp: Date.now(),
      });
    }
    
    req.query = value;
    next();
  };
}
