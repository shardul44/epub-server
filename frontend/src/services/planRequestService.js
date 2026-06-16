import api from './api';

export const planRequestService = {
  submitUpgrade: (planId, memberNote) =>
    api
      .post('/org/plan-requests', {
        requestType: 'upgrade',
        planId: Number(planId),
        ...(memberNote ? { memberNote: String(memberNote) } : {}),
      })
      .then((r) => r.data?.data ?? r.data),

  submitQuota: (quotaKey, memberNote) =>
    api
      .post('/org/plan-requests', {
        requestType: 'quota',
        quotaKey: String(quotaKey),
        ...(memberNote ? { memberNote: String(memberNote) } : {}),
      })
      .then((r) => r.data?.data ?? r.data),

  /** @deprecated use submitQuota */
  submitAddon: (quotaKey, memberNote) => planRequestService.submitQuota(quotaKey, memberNote),

  submitCombinedQuota: (pages, seats) =>
    api
      .post('/org/plan-requests', {
        requestType: 'quota',
        quotaKey: 'pages-and-seats',
        memberNote: `Requested pages: ${pages}, Requested seats: ${seats}`,
      })
      .then((r) => r.data?.data ?? r.data),

  /** @deprecated use submitCombinedQuota */
  submitCombinedAddon: (pages, seats) => planRequestService.submitCombinedQuota(pages, seats),

  listMine: () => api.get('/org/plan-requests').then((r) => r.data?.data ?? r.data),

  adminList: (params = {}) =>
    api.get('/admin/plan-requests', { params }).then((r) => r.data.data),

  adminPendingCount: () =>
    api.get('/admin/plan-requests/pending-count').then((r) => r.data.data?.count ?? 0),

  approve: (id, { adminNote, approvedQuantity, approvedPages, approvedSeats } = {}) =>
    api
      .post(`/admin/plan-requests/${id}/approve`, {
        adminNote,
        ...(approvedQuantity != null && approvedQuantity !== ''
          ? { approvedQuantity: Number(approvedQuantity) }
          : {}),
        ...(approvedPages != null && approvedPages !== ''
          ? { approvedPages: Number(approvedPages) }
          : {}),
        ...(approvedSeats != null && approvedSeats !== ''
          ? { approvedSeats: Number(approvedSeats) }
          : {}),
      })
      .then((r) => r.data.data),

  reject: (id, adminNote) =>
    api.post(`/admin/plan-requests/${id}/reject`, { adminNote }).then((r) => r.data.data),
};
