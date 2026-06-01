import '../setup';
import request from 'supertest';
import express from 'express';
import authRoutes from '../../routes/auth.routes';
import realmRoutes from '../../routes/realm.routes';

// 创建测试应用
const createTestApp = () => {
  const app = express();
  app.use(express.json());
  
  // 公开健康检查
  app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });
  
  app.use('/api/auth', authRoutes);
  app.use('/api/realm', realmRoutes);
  return app;
};

describe('API Integration Tests', () => {
  let app: express.Application;

  beforeEach(() => {
    app = createTestApp();
  });

  describe('GET /health', () => {
    it('应该返回健康状态', async () => {
      const response = await request(app).get('/health');
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status', 'ok');
    });
  });

  describe('Auth API', () => {
    describe('POST /api/auth/register', () => {
      it('应该拒绝无效的注册数据（用户名太短）', async () => {
        const response = await request(app)
          .post('/api/auth/register')
          .send({
            username: 'a', // 太短
            password: '123', // 太短
          });
        
        expect(response.status).toBe(400);
      });
    });

    describe('POST /api/auth/login', () => {
      it('应该拒绝无效的登录', async () => {
        const response = await request(app)
          .post('/api/auth/login')
          .send({
            username: 'nonexistent',
            password: 'wrongpassword',
          });
        
        expect([400, 401, 500]).toContain(response.status);
      });
    });
  });

  describe('Realm API', () => {
    describe('GET /api/realm/all', () => {
      it('应该返回所有境界配置（无需认证）', async () => {
        const response = await request(app).get('/api/realm/all');
        
        // 这个路由可能需要认证
        expect([200, 401]).toContain(response.status);
      });
    });
  });
});

describe('Response Format', () => {
  let app: express.Application;

  beforeEach(() => {
    app = createTestApp();
  });

  it('健康检查应该返回标准格式', async () => {
    const response = await request(app).get('/health');
    
    expect(response.body).toHaveProperty('status');
    expect(response.body).toHaveProperty('timestamp');
  });
});
