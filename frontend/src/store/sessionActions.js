/**
 * sessionActions — global reset signal for user-specific Redux slices.
 *
 * Dispatched on logout and before a new login so UI state from the previous
 * account (focused job, workflow IDs, filters, etc.) cannot leak across sessions.
 */
import { createAction } from '@reduxjs/toolkit';

export const resetUserData = createAction('session/resetUserData');
