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
  getRoles(userId: string): Role[] {
    const stmt = db.prepare(`
      SELECT r.* FROM roles r
      JOIN user_roles ur ON r.id = ur.role_id
      WHERE ur.user_id = ?
    `);
    return stmt.all(userId) as Role[];
  }

  getPermissions(userId: string): Permission[] {
    const stmt = db.prepare(`
      SELECT DISTINCT p.* FROM permissions p
      JOIN role_permissions rp ON p.id = rp.permission_id
      JOIN user_roles ur ON rp.role_id = ur.role_id
      WHERE ur.user_id = ?
    `);
    return stmt.all(userId) as Permission[];
  }

  hasPermission(userId: string, permission: string): boolean {
    const stmt = db.prepare(`
      SELECT 1 FROM permissions p
      JOIN role_permissions rp ON p.id = rp.permission_id
      JOIN user_roles ur ON rp.role_id = ur.role_id
      WHERE ur.user_id = ? AND p.name = ?
      LIMIT 1
    `);
    const result = stmt.get(userId, permission);
    return result !== null;
  }

  hasRole(userId: string, roleName: string): boolean {
    const stmt = db.prepare(`
      SELECT 1 FROM roles r
      JOIN user_roles ur ON r.id = ur.role_id
      WHERE ur.user_id = ? AND r.name = ?
      LIMIT 1
    `);
    const result = stmt.get(userId, roleName);
    return result !== null;
  }

  assignRole(userId: string, roleId: string): void {
    const existing = db.prepare('SELECT 1 FROM user_roles WHERE user_id = ? AND role_id = ?').get(userId, roleId);
    if (!existing) {
      db.prepare('INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)').run(userId, roleId);
    }
  }

  removeRole(userId: string, roleId: string): void {
    db.prepare('DELETE FROM user_roles WHERE user_id = ? AND role_id = ?').run(userId, roleId);
  }

  createRole(name: string, description?: string): Role {
    const id = uuidv4();
    const now = new Date().toISOString();
    db.prepare('INSERT INTO roles (id, name, description, created_at) VALUES (?, ?, ?, ?)')
      .run(id, name, description || null, now);

    const stmt = db.prepare('SELECT * FROM roles WHERE id = ?');
    return stmt.get(id) as Role;
  }

  createPermission(name: string, description?: string): Permission {
    const id = uuidv4();
    const now = new Date().toISOString();
    db.prepare('INSERT INTO permissions (id, name, description, created_at) VALUES (?, ?, ?, ?)')
      .run(id, name, description || null, now);

    const stmt = db.prepare('SELECT * FROM permissions WHERE id = ?');
    return stmt.get(id) as Permission;
  }

  grantPermission(roleId: string, permissionId: string): void {
    const existing = db.prepare('SELECT 1 FROM role_permissions WHERE role_id = ? AND permission_id = ?')
      .get(roleId, permissionId);
    if (!existing) {
      db.prepare('INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?)')
        .run(roleId, permissionId);
    }
  }

  revokePermission(roleId: string, permissionId: string): void {
    db.prepare('DELETE FROM role_permissions WHERE role_id = ? AND permission_id = ?')
      .run(roleId, permissionId);
  }

  getAllRoles(): Role[] {
    const stmt = db.prepare('SELECT * FROM roles ORDER BY name');
    return stmt.all() as Role[];
  }

  getAllPermissions(): Permission[] {
    const stmt = db.prepare('SELECT * FROM permissions ORDER BY name');
    return stmt.all() as Permission[];
  }

  getRolePermissions(roleId: string): Permission[] {
    const stmt = db.prepare(`
      SELECT p.* FROM permissions p
      JOIN role_permissions rp ON p.id = rp.permission_id
      WHERE rp.role_id = ?
    `);
    return stmt.all(roleId) as Permission[];
  }

  initDefaultRoles(): void {
    const existingRoles = this.getAllRoles();
    if (existingRoles.length > 0) return;

    const adminRole = this.createRole('admin', '管理员');
    const userRole = this.createRole('user', '普通用户');
    const vipRole = this.createRole('vip', 'VIP会员');

    const readPerm = this.createPermission('user:read', '读取用户信息');
    const writePerm = this.createPermission('user:write', '修改用户信息');
    const deletePerm = this.createPermission('user:delete', '删除用户');
    const adminPerm = this.createPermission('admin:all', '管理员所有权限');
    const vipPerm = this.createPermission('vip:content', 'VIP专属内容');

    this.grantPermission(userRole.id, readPerm.id);
    this.grantPermission(userRole.id, writePerm.id);
    this.grantPermission(vipRole.id, readPerm.id);
    this.grantPermission(vipRole.id, writePerm.id);
    this.grantPermission(vipRole.id, vipPerm.id);
    this.grantPermission(adminRole.id, readPerm.id);
    this.grantPermission(adminRole.id, writePerm.id);
    this.grantPermission(adminRole.id, deletePerm.id);
    this.grantPermission(adminRole.id, adminPerm.id);
    this.grantPermission(adminRole.id, vipPerm.id);
  }
}

export const rbacRepository = new RbacRepository();
