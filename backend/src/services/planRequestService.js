import { PlanRequestModel } from '../models/PlanRequest.js';
import { PlanModel } from '../models/Plan.js';
import { OrganizationModel } from '../models/Organization.js';
import { OrganizationSubscriptionModel } from '../models/OrganizationSubscription.js';

const QUOTA_DELTAS = {
  'pages-2000': { pdfPageQuota: 2000, label: '2,000 Extra Pages', quantityType: 'pages', defaultQuantity: 2000 },
  'seats-5': { memberSeatLimit: 5, label: '5 Extra Seats', quantityType: 'seats', defaultQuantity: 5 },
  'pages-and-seats': {
    label: 'Extra Pages & Seats',
    quantityType: 'combined',
    defaultPages: 2000,
    defaultSeats: 5,
  },
};

function parseQuotaQuantity(memberNote) {
  if (!memberNote) return null;
  const m = String(memberNote).match(/requested\s+quantity\s*:\s*(\d+)/i);
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.floor(n);
}

function parseCombinedQuotaQuantities(memberNote) {
  if (!memberNote) return null;
  const text = String(memberNote);
  const pagesMatch = text.match(/requested\s+pages\s*:\s*(\d+)/i);
  const seatsMatch = text.match(/requested\s+seats\s*:\s*(\d+)/i);
  if (!pagesMatch || !seatsMatch) return null;
  const pages = Number(pagesMatch[1]);
  const seats = Number(seatsMatch[1]);
  if (!Number.isFinite(pages) || pages <= 0 || !Number.isFinite(seats) || seats <= 0) {
    return null;
  }
  return { pages: Math.floor(pages), seats: Math.floor(seats) };
}

function formatCombinedRequestLabel(pages, seats) {
  return `${pages.toLocaleString('en-US')} Extra Pages + ${seats.toLocaleString('en-US')} Extra Seats`;
}

function parsePositiveInt(value) {
  if (value == null || value === '') return null;
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

function addDaysIso(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function rowQuotaKey(row) {
  return row?.quota_key ?? row?.addon_key ?? null;
}

function isQuotaRequestType(type) {
  return type === 'quota' || type === 'addon';
}

function toDto(row) {
  if (!row) return null;
  const requestType = row.request_type === 'addon' ? 'quota' : row.request_type;
  return {
    id: row.id,
    organizationId: row.organization_id,
    organizationName: row.organization_name ?? null,
    requestedByUserId: row.requested_by_user_id,
    requesterName: row.requester_name ?? null,
    requesterEmail: row.requester_email ?? null,
    requesterRole: row.requester_role ?? null,
    requestType,
    status: row.status,
    planId: row.plan_id ?? null,
    planName: row.plan_name ?? null,
    quotaKey: rowQuotaKey(row),
    addonKey: rowQuotaKey(row),
    requestLabel: row.request_label,
    memberNote: row.member_note ?? null,
    adminNote: row.admin_note ?? null,
    reviewedByUserId: row.reviewed_by_user_id ?? null,
    reviewedAt: row.reviewed_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class PlanRequestService {
  static getQuotaMeta(key) {
    return QUOTA_DELTAS[key] ?? null;
  }

  /** @deprecated use getQuotaMeta */
  static getAddonMeta(key) {
    return PlanRequestService.getQuotaMeta(key);
  }

  static async createUpgradeRequest({ organizationId, userId, planId, memberNote }) {
    const plan = await PlanModel.findById(planId);
    if (!plan) {
      const err = new Error('Plan not found');
      err.code = 'NOT_FOUND';
      throw err;
    }
    const dup = await PlanRequestModel.findPendingDuplicate({
      organizationId,
      requestType: 'upgrade',
      planId: plan.id,
      quotaKey: null,
    });
    if (dup) {
      const err = new Error('A pending upgrade request for this plan already exists');
      err.code = 'DUPLICATE';
      throw err;
    }
    const row = await PlanRequestModel.create({
      organizationId,
      requestedByUserId: userId,
      requestType: 'upgrade',
      planId: plan.id,
      requestLabel: `Upgrade to ${plan.name}`,
      memberNote,
    });
    return toDto(row);
  }

  static async createQuotaRequest({ organizationId, userId, quotaKey, memberNote }) {
    const meta = QUOTA_DELTAS[quotaKey];
    if (!meta) {
      const err = new Error('Unknown quota type');
      err.code = 'INVALID_QUOTA';
      throw err;
    }
    const dup = await PlanRequestModel.findPendingDuplicate({
      organizationId,
      requestType: 'quota',
      planId: null,
      quotaKey,
    });
    if (dup) {
      const err = new Error('A pending request for this quota already exists');
      err.code = 'DUPLICATE';
      throw err;
    }
    let requestLabel = meta.label;
    if (meta.quantityType === 'pages') {
      const requestedQuantity = parseQuotaQuantity(memberNote);
      if (!requestedQuantity) {
        const err = new Error('Requested pages quantity is required');
        err.code = 'INVALID_QUANTITY';
        throw err;
      }
      requestLabel = `${requestedQuantity.toLocaleString('en-US')} Extra Pages`;
    } else if (meta.quantityType === 'seats') {
      const requestedQuantity = parseQuotaQuantity(memberNote);
      if (!requestedQuantity) {
        const err = new Error('Requested seats quantity is required');
        err.code = 'INVALID_QUANTITY';
        throw err;
      }
      requestLabel = `${requestedQuantity.toLocaleString('en-US')} Extra Seats`;
    } else if (meta.quantityType === 'combined') {
      const requested = parseCombinedQuotaQuantities(memberNote);
      if (!requested) {
        const err = new Error('Requested pages and seats quantities are required');
        err.code = 'INVALID_QUANTITY';
        throw err;
      }
      requestLabel = formatCombinedRequestLabel(requested.pages, requested.seats);
    }

    const row = await PlanRequestModel.create({
      organizationId,
      requestedByUserId: userId,
      requestType: 'quota',
      quotaKey,
      requestLabel,
      memberNote,
    });
    return toDto(row);
  }

  /** @deprecated use createQuotaRequest */
  static async createAddonRequest({ organizationId, userId, addonKey, memberNote }) {
    return PlanRequestService.createQuotaRequest({
      organizationId,
      userId,
      quotaKey: addonKey,
      memberNote,
    });
  }

  static async listForOrg(organizationId) {
    const rows = await PlanRequestModel.findByOrganizationId(organizationId);
    return rows.map(toDto);
  }

  static async listForAdmin({ status } = {}) {
    const rows = await PlanRequestModel.findAll({ status: status || undefined });
    return rows.map(toDto);
  }

  static async pendingCount() {
    return PlanRequestModel.countPending();
  }

  static async approve(id, { reviewerUserId, adminNote, approvedQuantity, approvedPages, approvedSeats }) {
    const row = await PlanRequestModel.findById(id);
    if (!row) {
      const err = new Error('Request not found');
      err.code = 'NOT_FOUND';
      throw err;
    }
    if (row.status !== 'pending') {
      const err = new Error('Request is no longer pending');
      err.code = 'INVALID_STATE';
      throw err;
    }

    const orgId = row.organization_id;
    let appliedRequestLabel = null;

    if (row.request_type === 'upgrade') {
      const plan = await PlanModel.findById(row.plan_id);
      if (!plan) {
        const err = new Error('Plan not found');
        err.code = 'NOT_FOUND';
        throw err;
      }
      const sub = await OrganizationSubscriptionModel.findByOrganizationId(orgId);
      const today = new Date().toISOString().slice(0, 10);
      const validFrom = sub?.valid_from ? String(sub.valid_from).slice(0, 10) : today;
      const validUntil = sub?.valid_until
        ? String(sub.valid_until).slice(0, 10)
        : addDaysIso(365);

      await OrganizationSubscriptionModel.upsertForOrganization(orgId, {
        planId: plan.id,
        status: 'active',
        validFrom,
        validUntil,
      });

      const org = await OrganizationModel.findById(orgId);
      const orgUpdates = {};
      if (plan.seat_limit != null) {
        const cur = org.member_seat_limit;
        if (cur == null || Number(cur) < Number(plan.seat_limit)) {
          orgUpdates.memberSeatLimit = Number(plan.seat_limit);
        }
      }
      if (plan.monthly_page_limit != null) {
        const cur = org.pdf_page_quota;
        if (cur == null || Number(cur) < Number(plan.monthly_page_limit)) {
          orgUpdates.pdfPageQuota = Number(plan.monthly_page_limit);
        }
      }
      if (Object.keys(orgUpdates).length) {
        await OrganizationModel.update(orgId, orgUpdates);
      }
    } else if (isQuotaRequestType(row.request_type)) {
      const key = rowQuotaKey(row);
      const meta = QUOTA_DELTAS[key];
      if (!meta) {
        const err = new Error('Unknown quota type on request');
        err.code = 'INVALID_QUOTA';
        throw err;
      }
      const org = await OrganizationModel.findById(orgId);
      const updates = {};

      if (meta.quantityType === 'combined') {
        const requested = parseCombinedQuotaQuantities(row.member_note);
        let pagesInc = requested?.pages ?? meta.defaultPages ?? 0;
        let seatsInc = requested?.seats ?? meta.defaultSeats ?? 0;
        const adminPages = parsePositiveInt(approvedPages);
        const adminSeats = parsePositiveInt(approvedSeats);
        if (approvedPages != null && approvedPages !== '' && adminPages == null) {
          const err = new Error('Approved pages must be a positive number');
          err.code = 'INVALID_QUANTITY';
          throw err;
        }
        if (approvedSeats != null && approvedSeats !== '' && adminSeats == null) {
          const err = new Error('Approved seats must be a positive number');
          err.code = 'INVALID_QUANTITY';
          throw err;
        }
        if (adminPages != null) pagesInc = adminPages;
        if (adminSeats != null) seatsInc = adminSeats;
        appliedRequestLabel = formatCombinedRequestLabel(pagesInc, seatsInc);
        const basePages = org.pdf_page_quota != null ? Number(org.pdf_page_quota) : 0;
        const baseSeats = org.member_seat_limit != null ? Number(org.member_seat_limit) : 0;
        updates.pdfPageQuota = basePages + pagesInc;
        updates.memberSeatLimit = baseSeats + seatsInc;
      } else {
        let increment = parseQuotaQuantity(row.member_note);
        if (approvedQuantity != null && approvedQuantity !== '') {
          const n = Math.floor(Number(approvedQuantity));
          if (!Number.isFinite(n) || n <= 0) {
            const err = new Error('Approved quantity must be a positive number');
            err.code = 'INVALID_QUANTITY';
            throw err;
          }
          increment = n;
        }
        if (increment == null) {
          increment = meta.defaultQuantity || meta.pdfPageQuota || meta.memberSeatLimit;
        }
        if (meta.pdfPageQuota) {
          appliedRequestLabel = `${increment.toLocaleString('en-US')} Extra Pages`;
          const base = org.pdf_page_quota != null ? Number(org.pdf_page_quota) : 0;
          updates.pdfPageQuota = base + increment;
        }
        if (meta.memberSeatLimit) {
          appliedRequestLabel = `${increment.toLocaleString('en-US')} Extra Seats`;
          const base = org.member_seat_limit != null ? Number(org.member_seat_limit) : 0;
          updates.memberSeatLimit = base + increment;
        }
      }

      if (Object.keys(updates).length) {
        await OrganizationModel.update(orgId, updates);
      }
    }

    const updated = await PlanRequestModel.updateStatus(id, {
      status: 'approved',
      adminNote,
      reviewedByUserId: reviewerUserId,
      requestLabel: appliedRequestLabel,
    });
    return toDto(updated);
  }

  static async reject(id, { reviewerUserId, adminNote }) {
    const row = await PlanRequestModel.findById(id);
    if (!row) {
      const err = new Error('Request not found');
      err.code = 'NOT_FOUND';
      throw err;
    }
    if (row.status !== 'pending') {
      const err = new Error('Request is no longer pending');
      err.code = 'INVALID_STATE';
      throw err;
    }
    const updated = await PlanRequestModel.updateStatus(id, {
      status: 'rejected',
      adminNote,
      reviewedByUserId: reviewerUserId,
    });
    return toDto(updated);
  }
}
