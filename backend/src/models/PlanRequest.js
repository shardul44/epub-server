import pool from '../config/database.js';

export class PlanRequestModel {
  /** Creates plan_requests if missing (migrations/014_plan_requests.sql). */
  static async ensureSchema() {
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS plan_requests (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        organization_id BIGINT NOT NULL,
        requested_by_user_id BIGINT NOT NULL,
        request_type ENUM('upgrade', 'addon') NOT NULL,
        status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
        plan_id BIGINT NULL,
        addon_key VARCHAR(64) NULL,
        request_label VARCHAR(255) NOT NULL,
        member_note TEXT NULL,
        admin_note TEXT NULL,
        reviewed_by_user_id BIGINT NULL,
        reviewed_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_plan_requests_status (status),
        INDEX idx_plan_requests_org (organization_id),
        INDEX idx_plan_requests_created (created_at),
        CONSTRAINT fk_plan_requests_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
        CONSTRAINT fk_plan_requests_user FOREIGN KEY (requested_by_user_id) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_plan_requests_plan FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE SET NULL,
        CONSTRAINT fk_plan_requests_reviewer FOREIGN KEY (reviewed_by_user_id) REFERENCES users(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    try {
      await pool.execute(
        `ALTER TABLE plan_requests
         ADD COLUMN addon_key VARCHAR(64) NULL COMMENT 'e.g. pages-500, seats-5' AFTER plan_id`,
      );
    } catch (e) {
      if (e.code !== 'ER_DUP_FIELDNAME') throw e;
    }
    await this.ensureRequestTypeEnum();
  }

  /** Align request_type ENUM with application ('addon' + legacy 'quota') and backfill bad rows. */
  static async ensureRequestTypeEnum() {
    try {
      await pool.execute(
        `ALTER TABLE plan_requests
         MODIFY COLUMN request_type ENUM('upgrade', 'addon', 'quota') NOT NULL`,
      );
    } catch (e) {
      if (e.code !== 'ER_PARSE_ERROR' && e.code !== 'ER_UNSUPPORTED_PS') {
        console.warn('[PlanRequestModel] ensureRequestTypeEnum alter:', e.message);
      }
    }
    await pool.execute(
      `UPDATE plan_requests
       SET request_type = 'addon'
       WHERE addon_key = 'quota-request'
         AND (request_type = '' OR request_type IS NULL)`,
    );
    await pool.execute(
      `UPDATE plan_requests
       SET request_type = 'addon'
       WHERE (request_type = '' OR request_type IS NULL)
         AND addon_key IS NOT NULL
         AND addon_key != ''
         AND addon_key != 'quota-request'`,
    );
    await pool.execute(
      `UPDATE plan_requests
       SET addon_key = 'quota-request'
       WHERE request_type = 'quota'
         AND (addon_key IS NULL OR addon_key = '')`,
    );
  }

  static async create({
    organizationId,
    requestedByUserId,
    requestType,
    planId = null,
    addonKey = null,
    requestLabel,
    memberNote = null,
  }) {
    const [result] = await pool.execute(
      `INSERT INTO plan_requests
        (organization_id, requested_by_user_id, request_type, plan_id, addon_key, request_label, member_note)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        organizationId,
        requestedByUserId,
        requestType,
        planId,
        addonKey,
        requestLabel,
        memberNote,
      ],
    );
    return this.findById(result.insertId);
  }

  static async findById(id) {
    const [rows] = await pool.execute(
      `SELECT pr.*,
              o.name AS organization_name,
              u.name AS requester_name,
              u.email AS requester_email,
              u.role AS requester_role,
              p.name AS plan_name
       FROM plan_requests pr
       JOIN organizations o ON o.id = pr.organization_id
       JOIN users u ON u.id = pr.requested_by_user_id
       LEFT JOIN plans p ON p.id = pr.plan_id
       WHERE pr.id = ?`,
      [id],
    );
    return rows[0] || null;
  }

  static async findPendingDuplicate({ organizationId, requestType, planId, addonKey }) {
    if (addonKey) {
      const [rows] = await pool.execute(
        `SELECT id FROM plan_requests
         WHERE organization_id = ? AND status = 'pending' AND addon_key <=> ?
         LIMIT 1`,
        [organizationId, addonKey],
      );
      return rows[0] || null;
    }
    const [rows] = await pool.execute(
      `SELECT id FROM plan_requests
       WHERE organization_id = ? AND request_type = ? AND status = 'pending'
         AND (plan_id <=> ?) AND (addon_key <=> ?)
       LIMIT 1`,
      [organizationId, requestType, planId, addonKey ?? null],
    );
    return rows[0] || null;
  }

  static async countPending() {
    const [rows] = await pool.execute(
      `SELECT COUNT(*) AS n FROM plan_requests WHERE status = 'pending'`,
    );
    return Number(rows[0]?.n ?? 0);
  }

  static async findAll({ status } = {}) {
    let sql = `SELECT pr.*,
                      o.name AS organization_name,
                      u.name AS requester_name,
                      u.email AS requester_email,
                      u.role AS requester_role,
                      p.name AS plan_name
               FROM plan_requests pr
               JOIN organizations o ON o.id = pr.organization_id
               JOIN users u ON u.id = pr.requested_by_user_id
               LEFT JOIN plans p ON p.id = pr.plan_id`;
    const params = [];
    if (status) {
      sql += ' WHERE pr.status = ?';
      params.push(status);
    }
    sql += ' ORDER BY pr.created_at DESC';
    const [rows] = await pool.execute(sql, params);
    return rows;
  }

  static async findByOrganizationId(organizationId, { limit = 20 } = {}) {
    const lim = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
    const [rows] = await pool.execute(
      `SELECT pr.*, p.name AS plan_name
       FROM plan_requests pr
       LEFT JOIN plans p ON p.id = pr.plan_id
       WHERE pr.organization_id = ?
       ORDER BY pr.created_at DESC
       LIMIT ${lim}`,
      [organizationId],
    );
    return rows;
  }

  static async updateStatus(id, { status, adminNote, reviewedByUserId, requestLabel, memberNote }) {
    const sets = [
      'status = ?',
      'admin_note = ?',
      'reviewed_by_user_id = ?',
      'reviewed_at = CURRENT_TIMESTAMP',
    ];
    const params = [status, adminNote ?? null, reviewedByUserId ?? null];
    if (requestLabel != null) {
      sets.push('request_label = ?');
      params.push(requestLabel);
    }
    if (memberNote != null) {
      sets.push('member_note = ?');
      params.push(memberNote);
    }
    params.push(id);
    await pool.execute(
      `UPDATE plan_requests SET ${sets.join(', ')} WHERE id = ?`,
      params,
    );
    return this.findById(id);
  }
}
