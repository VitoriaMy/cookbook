import { defineStore } from 'pinia';
import { accountApi } from '../api/account';
import { saveSession, sessionToken } from '../api/session';

export const useAccountStore = defineStore('account', {
  state: () => ({ profile: null, loginOpen: false, busy: false }),
  getters: {
    isSignedIn: (state) => !!state.profile,
  },
  actions: {
    async restore() {
      const token = sessionToken();
      if (!token) {
        this.profile = null;
        return;
      }
      try {
        const profile = await accountApi.current();
        if (token === sessionToken()) this.profile = profile;
      } catch (error) {
        if (token !== sessionToken()) return;
        if (error.status === 401) saveSession('');
        this.profile = null;
      }
    },
    openLogin() {
      if (!this.isSignedIn) this.loginOpen = true;
    },
    async logIn(credentials) {
      this.busy = true;
      try {
        const { token, profile } = await accountApi.logIn(credentials);
        saveSession(token);
        this.profile = profile;
        this.loginOpen = false;
      } finally {
        this.busy = false;
      }
    },
    async update(profile) {
      const token = sessionToken();
      this.busy = true;
      try {
        const updated = await accountApi.update(profile);
        if (token === sessionToken()) this.profile = updated;
      } finally {
        this.busy = false;
      }
    },
    async logOut() {
      const token = sessionToken();
      this.busy = true;
      try {
        await accountApi.logOut();
      } catch (error) {
        if (error.status !== 401) throw error;
      } finally {
        this.busy = false;
      }
      if (token === sessionToken()) {
        saveSession('');
        this.profile = null;
      }
    },
  },
});
