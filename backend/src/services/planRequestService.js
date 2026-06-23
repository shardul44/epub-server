import { PlanRequestModel } from '../models/PlanRequest.js';
import { PlanModel } from '../models/Plan.js';
import { OrganizationModel } from '../models/Organization.js';
import { OrganizationSubscriptionModel } from '../models/OrganizationSubscription.js';

const ADDON_DELTAS = {
  'pages-2000': { pdfPageQuota: 2000, label: '2,000 Extra Pages', quantityType: 'pages', defaultQuantity: 2000 },
  'seats-5': { memberSeatLimit: 5, label: '5 Extra Seats', quantityType: 'seats', defaultQuantity: 5 },
};

const QUOTA_REQUEST_KEY = 'quota-request';

function isQuotaRequestRow(row) {
  return row.addon_key === QUOTA_REQUEST_KEY || row.request_type === 'quota';
}

function isKnownAddonKey(key) {
  return key != null && key !== '' && key in ADDON_DELTAS;
}

function parseLegacyQuotaText(memberNote) {
  const text = String(memberNote || '');
  const pagesMatch = text.match(/requested\s+pages?\s*:\s*(\d+)/i);
  const seatsMatch = text.match(/requested\s+seats?\s*:\s*(\d+)/i);
  if (!pagesMatch && !seatsMatch) return null;
  return {
    requestedPages: pagesMatch ? Math.max(0, Math.floor(Number(pagesMatch[1]) || 0)) : 0,
    requestedSeats: seatsMatch ? Math.max(0, Math.floor(Number(seatsMatch[1]) || 0)) : 0,
    approvedPages: null,
    approvedSeats: null,
  };
}

function parseAddonQuantity(memberNote) {
  if (!memberNote) return null;
  const m = String(memberNote).match(/requested\s+quantity\s*:\s*(\d+)/i);
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.floor(n);
}

function parseQuotaPayload(memberNote) {
  if (!memberNote) {
    return { requestedPages: 0, requestedSeats: 0, approvedPages: null, approvedSeats: null };
  }
  try {
    const parsed = JSON.parse(String(memberNote));
    if (parsed && typeof parsed === 'object') {
      const requestedPages = Math.max(0, Math.floor(Number(parsed.requestedPages) || 0));
      const requestedSeats = Math.max(0, Math.floor(Number(parsed.requestedSeats) || 0));
      const approvedPages =
        parsed.approvedPages != null
          ? Math.max(0, Math.floor(Number(parsed.approvedPages) || 0))
          : null;
      const approvedSeats =
        parsed.approvedSeats != null
          ? Math.max(0, Math.floor(Number(parsed.approvedSeats) || 0))
          : null;
      return { requestedPages, requestedSeats, approvedPages, approvedSeats };
    }
  } catch {
    /* fall through */
  }
  const legacy = parseLegacyQuotaText(memberNote);
  if (legacy) return legacy;
  return { requestedPages: 0, requestedSeats: 0, approvedPages: null, approvedSeats: null };
}

function buildQuotaRequestLabel(requestedPages, requestedSeats) {
  const parts = [];
  if (requestedPages > 0) {
    parts.push(`${requestedPages.toLocaleString('en-US')} Extra Pages`);
  }
  if (requestedSeats > 0) {
    parts.push(`${requestedSeats.toLocaleString('en-US')} Extra Seats`);
  }
  return parts.join(' + ');
}

function addDaysIso(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Applies page/seat increments to an organization. Only call from approve(). */
async function applyOrganizationQuotaIncrements(orgId, { pagesToApply, seatsToApply }) {
  const org = await OrganizationModel.findById(orgId);
  if (!org) {
    const err = new Error('Organization not found');
    err.code = 'NOT_FOUND';
    throw err;
  }
  const updates = {};
  if (pagesToApply > 0) {
    const base = org.pdf_page_quota != null ? Number(org.pdf_page_quota) : 0;
    updates.pdfPageQuota = base + pagesToApply;
  }
  if (seatsToApply > 0) {
    const base = org.member_seat_limit != null ? Number(org.member_seat_limit) : 0;
    updates.memberSeatLimit = base + seatsToApply;
  }
  if (Object.keys(updates).length) {
    await OrganizationModel.update(orgId, updates);
  }
}

function toDto(row) {
  if (!row) return null;
  return {
    id: row.id,
    organizationId: row.organization_id,
    organizationName: row.organization_name ?? null,
    requestedByUserId: row.requested_by_user_id,
    requesterName: row.requester_name ?? null,
    requesterEmail: row.requester_email ?? null,
    requesterRole: row.requester_role ?? null,
    requestType: row.request_type,
    status: row.status,
    planId: row.plan_id ?? null,
    planName: row.plan_name ?? null,
    addonKey: row.addon_key ?? null,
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
  static getAddonMeta(key) {
    return ADDON_DELTAS[key] ?? null;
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
      addonKey: null,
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

  static async createQuotaRequest({ organizationId, userId, requestedPages, requestedSeats }) {
    const pages = Math.max(0, Math.floor(Number(requestedPages) || 0));
    const seats = Math.max(0, Math.floor(Number(requestedSeats) || 0));
    if (pages <= 0 && seats <= 0) {
      const err = new Error('Please enter pages, seats, or both.');
      err.code = 'INVALID_QUOTA';
      throw err;
    }
    const dup = await PlanRequestModel.findPendingDuplicate({
      organizationId,
      addonKey: QUOTA_REQUEST_KEY,
    });
    if (dup) {
      const err = new Error('A pending seat and page request already exists');
      err.code = 'DUPLICATE';
      throw err;
    }
    const quotaPayload = { requestedPages: pages, requestedSeats: seats };
    const row = await PlanRequestModel.create({
      organizationId,
      requestedByUserId: userId,
      requestType: 'addon',
      addonKey: QUOTA_REQUEST_KEY,
      requestLabel: buildQuotaRequestLabel(pages, seats),
      memberNote: JSON.stringify(quotaPayload),
    });
    return toDto(row);
  }

  static async createAddonRequest({ organizationId, userId, addonKey, memberNote }) {
    const meta = ADDON_DELTAS[addonKey];
    if (!meta) {
      const err = new Error('Unknown add-on');
      err.code = 'INVALID_ADDON';
      throw err;
    }
    const dup = await PlanRequestModel.findPendingDuplicate({
      organizationId,
      requestType: 'addon',
      planId: null,
      addonKey,
    });
    if (dup) {
      const err = new Error('A pending request for this add-on already exists');
      err.code = 'DUPLICATE';
      throw err;
    }
    const requestedQuantity = parseAddonQuantity(memberNote);
    let requestLabel = meta.label;
    if (meta.quantityType === 'pages' && requestedQuantity) {
      requestLabel = `${requestedQuantity.toLocaleString('en-US')} Extra Pages`;
    } else if (meta.quantityType === 'seats' && requestedQuantity) {
      requestLabel = `${requestedQuantity.toLocaleString('en-US')} Extra Seats`;
    }

    const row = await PlanRequestModel.create({
      organizationId,
      requestedByUserId: userId,
      requestType: 'addon',
      addonKey,
      requestLabel,
      memberNote,
    });
    return toDto(row);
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

  static async approve(id, { reviewerUserId, adminNote, approvedPages, approvedSeats }) {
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
    let quotaApprovalMeta = null;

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
    } else if (isQuotaRequestRow(row)) {
      const { requestedPages, requestedSeats } = parseQuotaPayload(row.member_note);
      const pagesToApply =
        approvedPages != null
          ? Math.max(0, Math.floor(Number(approvedPages) || 0))
          : requestedPages;
      const seatsToApply =
        approvedSeats != null
          ? Math.max(0, Math.floor(Number(approvedSeats) || 0))
          : requestedSeats;
      await applyOrganizationQuotaIncrements(orgId, { pagesToApply, seatsToApply });
      quotaApprovalMeta = {
        requestLabel: buildQuotaRequestLabel(pagesToApply, seatsToApply),
        memberNote: JSON.stringify({
          requestedPages,
          requestedSeats,
          approvedPages: pagesToApply,
          approvedSeats: seatsToApply,
        }),
      };
    } else if (isKnownAddonKey(row.addon_key)) {
      const org = await OrganizationModel.findById(orgId);
      const updates = {};
      const meta = ADDON_DELTAS[row.addon_key];
      const requestedQuantity = parseAddonQuantity(row.member_note);
      if (meta.pdfPageQuota) {
        const increment = requestedQuantity || meta.defaultQuantity || meta.pdfPageQuota;
        const base = org.pdf_page_quota != null ? Number(org.pdf_page_quota) : 0;
        updates.pdfPageQuota = base + increment;
      }
      if (meta.memberSeatLimit) {
        const increment = requestedQuantity || meta.defaultQuantity || meta.memberSeatLimit;
        const base = org.member_seat_limit != null ? Number(org.member_seat_limit) : 0;
        updates.memberSeatLimit = base + increment;
      }
      if (Object.keys(updates).length) {
        await OrganizationModel.update(orgId, updates);
      }
    } else if (row.request_type === 'addon' || row.request_type === 'quota' || row.addon_key) {
      const err = new Error('Unknown add-on on request');
      err.code = 'INVALID_ADDON';
      throw err;
    }

    const updated = await PlanRequestModel.updateStatus(id, {
      status: 'approved',
      adminNote,
      reviewedByUserId: reviewerUserId,
      ...(quotaApprovalMeta
        ? {
            requestLabel: quotaApprovalMeta.requestLabel,
            memberNote: quotaApprovalMeta.memberNote,
          }
        : {}),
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
    // Reject never applies quota changes or persists approvedPages/approvedSeats.
    const updated = await PlanRequestModel.updateStatus(id, {
      status: 'rejected',
      adminNote,
      reviewedByUserId: reviewerUserId,
    });
    return toDto(updated);
  }
}
