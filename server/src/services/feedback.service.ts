import { feedbackRepository, UserFeedback, CreateFeedbackData } from '../models/feedback.repository';
import { userRepository } from '../models/user.repository';
import { ValidationError, NotFoundError, ForbiddenError, ConflictError } from '../utils/errors';

export interface FeedbackListResult {
  feedbacks: UserFeedback[];
  total: number;
}

export class FeedbackService {
  // 创建反馈
  async createFeedback(userId: string, data: CreateFeedbackData): Promise<UserFeedback> {
    // 验证反馈类型
    const validTypes = ['bug', 'suggestion', 'complaint', 'other'];
    if (!validTypes.includes(data.type)) {
      throw new ValidationError('无效的反馈类型');
    }

    // 验证内容长度
    if (!data.content || data.content.length < 10) {
      throw new ValidationError('反馈内容至少需要10个字符');
    }

    if (data.content.length > 1000) {
      throw new ValidationError('反馈内容不能超过1000个字符');
    }

    // 验证 images 字段
    if (data.images) {
      if (!Array.isArray(data.images)) {
        throw new ValidationError('images 必须是数组');
      }
      if (data.images.length > 5) {
        throw new ValidationError('最多上传5张图片');
      }
      for (const img of data.images) {
        if (typeof img !== 'string' || img.length > 500) {
          throw new ValidationError('图片 URL 格式不正确');
        }
      }
    }

    return await feedbackRepository.create(userId, data);
  }

  // 获取用户反馈列表
  async getUserFeedbacks(userId: string, limit: number = 20, offset: number = 0): Promise<FeedbackListResult> {
    const feedbacks = await feedbackRepository.findByUserId(userId, limit, offset);
    const total = await this.countUserFeedbacks(userId);

    return { feedbacks, total };
  }

  // 获取反馈详情
  async getFeedback(feedbackId: string, userId: string): Promise<UserFeedback> {
    const feedback = await feedbackRepository.findById(feedbackId);
    if (!feedback) {
      throw new NotFoundError('反馈不存在');
    }

    // 只能查看自己的反馈
    if (feedback.user_id !== userId) {
      throw new ForbiddenError('无权查看此反馈');
    }

    return feedback;
  }

  // 删除反馈
  async deleteFeedback(feedbackId: string, userId: string): Promise<{ success: boolean; message: string }> {
    const feedback = await feedbackRepository.findById(feedbackId);
    if (!feedback) {
      throw new NotFoundError('反馈不存在');
    }

    if (feedback.user_id !== userId) {
      throw new ForbiddenError('无权删除此反馈');
    }

    // 已处理的反馈不能删除
    if (feedback.status === 'resolved' || feedback.status === 'closed') {
      throw new ConflictError('已处理的反馈不能删除');
    }

    await feedbackRepository.delete(feedbackId, userId);
    return { success: true, message: '反馈已删除' };
  }

  // 获取反馈类型列表
  getFeedbackTypes(): { value: string; label: string }[] {
    return [
      { value: 'bug', label: 'Bug报告' },
      { value: 'suggestion', label: '功能建议' },
      { value: 'complaint', label: '投诉' },
      { value: 'other', label: '其他' },
    ];
  }

  // 统计用户反馈数量
  private async countUserFeedbacks(userId: string): Promise<number> {
    return await feedbackRepository.countByUserId(userId);
  }
}

export const feedbackService = new FeedbackService();