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

  submitAddon: ({ requestedPages, requestedSeats }, memberNote) =>
    api
      .post('/org/plan-requests', {
        requestType: 'addon',
        requestedPages: Number(requestedPages) || 0,
        requestedSeats: Number(requestedSeats) || 0,
        ...(memberNote ? { memberNote: String(memberNote) } : {}),
      })
      .then((r) => r.data?.data ?? r.data),

  listMine: () => api.get('/org/plan-requests').then((r) => r.data?.data ?? r.data),

  adminList: (params = {}) =>
    api.get('/admin/plan-requests', { params }).then((r) => r.data.data),

  adminPendingCount: () =>
    api.get('/admin/plan-requests/pending-count').then((r) => r.data.data?.count ?? 0),

  approve: (id, options = '') => {
    const body =
      typeof options === 'string'
        ? { adminNote: options || undefined }
        : {
            adminNote: options.adminNote || undefined,
            ...(options.approvedPages != null ? { approvedPages: options.approvedPages } : {}),
            ...(options.approvedSeats != null ? { approvedSeats: options.approvedSeats } : {}),
          };
    return api.post(`/admin/plan-requests/${id}/approve`, body).then((r) => r.data.data);
  },

  reject: (id, adminNote = '') =>
    api
      .post(`/admin/plan-requests/${id}/reject`, {
        adminNote: adminNote || undefined,
      })
      .then((r) => r.data.data),
};
