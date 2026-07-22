/**
 * authAPI — raw API calls for authentication.
 * Kept separate from the slice so the slice stays pure Redux logic.
 */
import api from '../../services/api';

/**
 * POST /auth/login
 * @param {{ email: string, password: string }} credentials
 * @returns {Promise<{ token: string, user: object }>}
 */
export const loginRequest = ({ email, password }) =>
  api.post('/auth/login', { email, password }).then((res) => res.data);

/**
 * GET /auth/me — fetch the currently authenticated user.
 * @returns {Promise<object>}
 */
export const fetchMeRequest = () =>
  api.get('/auth/me').then((res) => res.data?.data ?? res.data);

/**
 * POST /auth/me/avatar — upload or replace the current user's profile logo.
 * @param {File} file
 * @returns {Promise<object>} updated user
 */
export const uploadMyAvatarRequest = (file) => {
  const formData = new FormData();
  formData.append('avatar', file);
  return api.post('/auth/me/avatar', formData).then((res) => res.data?.data ?? res.data);
};

/**
 * DELETE /auth/me/avatar — remove the current user's profile logo.
 * @returns {Promise<object>} updated user
 */
export const removeMyAvatarRequest = () =>
  api.delete('/auth/me/avatar').then((res) => res.data?.data ?? res.data);
