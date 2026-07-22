/**
 * orgTeamSlice.js — Redux UI state for Org Team page.
 *
 * Server data (members, activities) lives in React Query (useOrgTeamQuery).
 * This slice owns only UI state:
 *   - search          — member search string
 *   - roleFilter      — 'all' | 'org_admin' | 'member'
 *   - editingMemberId — id of the member being edited
 *   - error           — last mutation error
 */
import { createSlice } from '@reduxjs/toolkit';
import { resetUserData } from '../../store/sessionActions';

const initialState = {
  search:          '',
  roleFilter:      'all',
  editingMemberId: null,
  error:           '',
};

const orgTeamSlice = createSlice({
  name: 'orgTeam',
  initialState,
  reducers: {
    setSearch(state, action)          { state.search          = action.payload; },
    setRoleFilter(state, action)      { state.roleFilter      = action.payload; },
    closeModal(state)                 { state.editingMemberId = null; },
    openEditModal(state, action)      { state.editingMemberId = action.payload; },
    setError(state, action)           { state.error           = action.payload; },
    clearError(state)                 { state.error           = ''; },
    resetOrgTeamUI()                  { return initialState; },
  },
  extraReducers: (builder) => {
    builder.addCase(resetUserData, () => initialState);
  },
});

export const {
  setSearch,
  setRoleFilter,
  closeModal,
  openEditModal,
  setError,
  clearError,
  resetOrgTeamUI,
} = orgTeamSlice.actions;

export const selectOTSearch          = (s) => s.orgTeam.search;
export const selectOTRoleFilter      = (s) => s.orgTeam.roleFilter;
export const selectOTEditingMemberId = (s) => s.orgTeam.editingMemberId;
export const selectOTError           = (s) => s.orgTeam.error;

export default orgTeamSlice.reducer;
