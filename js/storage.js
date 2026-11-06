/**
 * Storage Service - Strict Security Session Storage
 * Financial plannings are NEVER stored in browser storage (managed strictly in MongoDB via API).
 * Browser storage (sessionStorage) is ONLY used for:
 *   1. JWT Auth Token (fintrack_auth_token_v1)
 *   2. Authenticated User Identity: { id, name, email, phone } (fintrack_auth_user_v1)
 */

window.StorageService = {
  // ---------------- Authentication Data (SessionStorage ONLY) ---------------- //

  getToken() {
    try {
      return sessionStorage.getItem(window.AppConfig.STORAGE_KEYS.AUTH_TOKEN) || null;
    } catch (e) {
      return null;
    }
  },

  setToken(token) {
    try {
      if (token) {
        sessionStorage.setItem(window.AppConfig.STORAGE_KEYS.AUTH_TOKEN, token);
      } else {
        sessionStorage.removeItem(window.AppConfig.STORAGE_KEYS.AUTH_TOKEN);
      }
      return true;
    } catch (e) {
      console.error('Failed to save auth token to sessionStorage:', e);
      return false;
    }
  },

  removeToken() {
    try {
      sessionStorage.removeItem(window.AppConfig.STORAGE_KEYS.AUTH_TOKEN);
      return true;
    } catch (e) {
      return false;
    }
  },

  getAuthUser() {
    try {
      const data = sessionStorage.getItem(window.AppConfig.STORAGE_KEYS.AUTH_USER);
      return data ? JSON.parse(data) : null;
    } catch (e) {
      return null;
    }
  },

  /**
   * Save user basic identity only: { id, name, email, phone }
   * Financial planning, salary, EMIs and allocations are NEVER saved here
   */
  setAuthUser(user) {
    try {
      if (user) {
        const sanitizedUser = {
          id: user.id || user._id || '',
          name: user.name || '',
          email: user.email || '',
          phone: user.phone || ''
        };
        sessionStorage.setItem(
          window.AppConfig.STORAGE_KEYS.AUTH_USER,
          JSON.stringify(sanitizedUser)
        );
      } else {
        sessionStorage.removeItem(window.AppConfig.STORAGE_KEYS.AUTH_USER);
      }
      return true;
    } catch (e) {
      console.error('Failed to save auth user to sessionStorage:', e);
      return false;
    }
  },

  removeAuthUser() {
    try {
      sessionStorage.removeItem(window.AppConfig.STORAGE_KEYS.AUTH_USER);
      return true;
    } catch (e) {
      return false;
    }
  },

  clearAuth() {
    this.removeToken();
    this.removeAuthUser();
    this.purgeFinancialStorage();
  },

  /**
   * Security cleaner: Purge any legacy financial profile or expense records
   * from both localStorage and sessionStorage so they never persist in client storage
   */
  purgeFinancialStorage() {
    const legacyKeys = [
      'fintrack_profile_v1',
      'fintrack_profile_v2',
      'fintrack_expenses_v1',
      'fintrack_expenses_v2',
      'fintrack_profile',
      'fintrack_expenses'
    ];

    legacyKeys.forEach(key => {
      try {
        localStorage.removeItem(key);
      } catch (e) {
        // ignore
      }
      try {
        sessionStorage.removeItem(key);
      } catch (e) {
        // ignore
      }
    });
  },

  // ---------------- Compatibility No-Ops ---------------- //
  // Ensured to never write financial data to browser storage

  saveProfile() {
    // Intentionally no-op: financial data belongs in MongoDB database, not browser storage
    return true;
  },

  getProfile() {
    return null;
  },

  saveExpenses() {
    // Intentionally no-op
    return true;
  },

  getExpenses() {
    return [];
  },

  resetAll() {
    this.clearAuth();
    this.purgeFinancialStorage();
    return true;
  }
};

// Immediately execute security purge on startup
window.StorageService.purgeFinancialStorage();
