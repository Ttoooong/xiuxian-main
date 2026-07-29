import request from 'supertest';
import { Express } from 'express';
import { createTestUser, getTestToken } from './database';

export interface TestUser {
  id: string;
  username: string;
  nickname: string;
  token: string;
}

export async function registerAndLogin(
  app: Express,
  userData: {
    username?: string;
    nickname?: string;
    phone?: string;
    email?: string;
    password?: string;
  } = {}
): Promise<TestUser> {
  const testUser = await createTestUser(userData);
  const token = getTestToken(testUser.id);

  return {
    ...testUser,
    token,
  };
}

export function authHeader(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
  };
}

export async function makeAuthenticatedRequest(
  app: Express,
  method: 'get' | 'post' | 'put' | 'patch' | 'delete',
  path: string,
  token: string,
  data?: any
): Promise<any> {
  const req = request(app)[method](path).set('Authorization', `Bearer ${token}`);

  if (data) {
    req.send(data);
  }

  return req;
}
