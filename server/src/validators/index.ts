import Joi from 'joi';

// 注册验证
export const registerSchema = Joi.object({
  username: Joi.string().alphanum().min(2).max(30).required().messages({
    'string.base': '用户名必须是字符串',
    'string.alphanum': '用户名只能包含字母和数字',
    'string.min': '用户名至少 {#limit} 个字符',
    'string.max': '用户名最多 {#limit} 个字符',
    'any.required': '用户名是必填项',
  }),
  password: Joi.string().min(6).max(100).required().messages({
    'string.base': '密码必须是字符串',
    'string.min': '密码至少 {#limit} 个字符',
    'string.max': '密码最多 {#limit} 个字符',
    'any.required': '密码是必填项',
  }),
  nickname: Joi.string().max(50).optional().messages({
    'string.base': '昵称必须是字符串',
    'string.max': '昵称最多 {#limit} 个字符',
  }),
  phone: Joi.string().pattern(/^1[3-9]\d{9}$/).optional().messages({
    'string.base': '手机号必须是字符串',
    'string.pattern.base': '手机号格式不正确',
  }),
  email: Joi.string().email().optional().messages({
    'string.base': '邮箱必须是字符串',
    'string.email': '邮箱格式不正确',
  }),
});

// 登录验证
export const loginSchema = Joi.object({
  username: Joi.string().required().messages({
    'string.base': '用户名必须是字符串',
    'any.required': '用户名是必填项',
  }),
  password: Joi.string().required().messages({
    'string.base': '密码必须是字符串',
    'any.required': '密码是必填项',
  }),
});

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
});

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
});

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
});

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
