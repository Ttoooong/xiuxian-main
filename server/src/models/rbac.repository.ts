import db from './database';
import { v4 as uuidv4 } from 'uuid';

export interface Role {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
}

export interface Permission {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
}

export class RbacRepository {
  async getRoles(userId: string): Promise<Role[]> {
    return await db.all(
      `SELECT r.* FROM roles r
       JOIN user_roles ur ON r.id = ur.role_id
       WHERE ur.user_id = ?`,
      [userId]
    ) as Role[];
  }

  async getPermissions(userId: string): Promise<Permission[]> {
    return await db.all(
      `SELECT DISTINCT p.* FROM permissions p
       JOIN role_permissions rp ON p.id = rp.permission_id
       JOIN user_roles ur ON rp.role_id = ur.role_id
       WHERE ur.user_id = ?`,
      [userId]
    ) as Permission[];
  }

  async hasPermission(userId: string, permission: string): Promise<boolean> {
    const result = await db.get(
      `SELECT 1 FROM permissions p
       JOIN role_permissions rp ON p.id = rp.permission_id
       JOIN user_roles ur ON rp.role_id = ur.role_id
       WHERE ur.user_id = ? AND p.name = ?
       LIMIT 1`,
      [userId, permission]
    );
    return result !== null;
  }

  async hasRole(userId: string, roleName: string): Promise<boolean> {
    const result = await db.get(
      `SELECT 1 FROM roles r
       JOIN user_roles ur ON r.id = ur.role_id
       WHERE ur.user_id = ? AND r.name = ?
       LIMIT 1`,
      [userId, roleName]
    );
    return result !== null;
  }

  async assignRole(userId: string, roleId: string): Promise<void> {
    const existing = await db.get(
      'SELECT 1 FROM user_roles WHERE user_id = ? AND role_id = ?',
      [userId, roleId]
    );
    if (!existing) {
      await db.run(
        'INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)',
        [userId, roleId]
      );
    }
  }

  async removeRole(userId: string, roleId: string): Promise<void> {
    await db.run('DELETE FROM user_roles WHERE user_id = ? AND role_id = ?', [userId, roleId]);
  }

  async createRole(name: string, description?: string): Promise<Role> {
    const id = uuidv4();
    const now = new Date().toISOString();
    await db.run(
      'INSERT INTO roles (id, name, description, created_at) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE name = name',
      [id, name, description || null, now]
    );
    return (await db.get('SELECT * FROM roles WHERE id = ?', [id])) as Role;
  }

  async createPermission(name: string, description?: string): Promise<Permission> {
    const id = uuidv4();
    const now = new Date().toISOString();
    await db.run(
      'INSERT INTO permissions (id, name, description, created_at) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE name = name',
      [id, name, description || null, now]
    );
    return (await db.get('SELECT * FROM permissions WHERE id = ?', [id])) as Permission;
  }

  async grantPermission(roleId: string, permissionId: string): Promise<void> {
    const existing = await db.get(
      'SELECT 1 FROM role_permissions WHERE role_id = ? AND permission_id = ?',
      [roleId, permissionId]
    );
    if (!existing) {
      await db.run(
        'INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)',
        [roleId, permissionId]
      );
    }
  }

  async revokePermission(roleId: string, permissionId: string): Promise<void> {
    await db.run('DELETE FROM role_permissions WHERE role_id = ? AND permission_id = ?', [roleId, permissionId]);
  }

  async getAllRoles(): Promise<Role[]> {
    return await db.all('SELECT * FROM roles ORDER BY name') as Role[];
  }

  async getAllPermissions(): Promise<Permission[]> {
    return await db.all('SELECT * FROM permissions ORDER BY name') as Permission[];
  }

  async getRolePermissions(roleId: string): Promise<Permission[]> {
    return await db.all(
      `SELECT p.* FROM permissions p
       JOIN role_permissions rp ON p.id = rp.permission_id
       WHERE rp.role_id = ?`,
      [roleId]
    ) as Permission[];
  }

  async initDefaultRoles(): Promise<void> {
    const existingRoles = await this.getAllRoles();
    if (existingRoles.length > 0) return;

    const adminRole = await this.createRole('admin', '管理员');
    const userRole = await this.createRole('user', '普通用户');
    const vipRole = await this.createRole('vip', 'VIP会员');

    const readPerm = await this.createPermission('user:read', '读取用户信息');
    const writePerm = await this.createPermission('user:write', '修改用户信息');
    const deletePerm = await this.createPermission('user:delete', '删除用户');
    const adminPerm = await this.createPermission('admin:all', '管理员所有权限');
    const vipPerm = await this.createPermission('vip:content', 'VIP专属内容');

    await this.grantPermission(userRole.id, readPerm.id);
    await this.grantPermission(userRole.id, writePerm.id);
    await this.grantPermission(vipRole.id, readPerm.id);
    await this.grantPermission(vipRole.id, writePerm.id);
    await this.grantPermission(vipRole.id, vipPerm.id);
    await this.grantPermission(adminRole.id, readPerm.id);
    await this.grantPermission(adminRole.id, writePerm.id);
    await this.grantPermission(adminRole.id, deletePerm.id);
    await this.grantPermission(adminRole.id, adminPerm.id);
    await this.grantPermission(adminRole.id, vipPerm.id);
  }
}

export const rbacRepository = new RbacRepository();
