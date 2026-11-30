/**
 * Storage Service - Persistent Auth Storage (30-Day LocalStorage)
 * Financial plannings are NEVER stored in browser storage (managed strictly via API).
 * Browser storage (localStorage) is ONLY used for:
 *   1. JWT Auth Token (fintrack_auth_token_v1)
 *   2. Token Expiry Timestamp (fintrack_auth_expires_at_v1)
 *   3. Authenticated User Identity: { id, name, email, phone, createdAt } (fintrack_auth_user_v1)
 */

window.StorageService = {
  // ---------------- Authentication Data (LocalStorage for 30-Day Persistence) ---------------- //

  _getSessionDurationMs() {
    const days = Number(window.AppConfig?.AUTH_PERSIST_DAYS) || 30;
    return days * 24 * 60 * 60 * 1000;
  },

  _parseJwtExpMs(token) {
    try {
      const parts = String(token).split('.');
      if (parts.length !== 3) return null;
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
      const payload = JSON.parse(atob(padded));
      return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
    } catch (e) {
      return null;
    }
  },

  _isStoredSessionExpired(token) {
    const now = Date.now();
    const jwtExpMs = this._parseJwtExpMs(token);
    if (jwtExpMs !== null && now >= jwtExpMs) {
      return true;
    }

    try {
      const expiresAtRaw = localStorage.getItem(window.AppConfig.STORAGE_KEYS.AUTH_EXPIRES_AT);
      if (expiresAtRaw) {
        const expiresAt = Number(expiresAtRaw);
        if (!isNaN(expiresAt) && now >= expiresAt) {
          return true;
        }
      }
    } catch (e) {
      // ignore storage read error
    }

    return false;
  },

  getToken() {
    try {
      const tokenKey = window.AppConfig.STORAGE_KEYS.AUTH_TOKEN;
      let token = localStorage.getItem(tokenKey);

      // Migrate legacy sessionStorage token if present
      if (!token) {
        const legacySessionToken = sessionStorage.getItem(tokenKey);
        if (legacySessionToken) {
          this.setToken(legacySessionToken);
          sessionStorage.removeItem(tokenKey);
          token = legacySessionToken;
        }
      }

      if (!token) return null;

      if (this._isStoredSessionExpired(token)) {
        this.clearAuth();
        return null;
      }

      return token;
    } catch (e) {
      return null;
    }
  },

  setToken(token) {
    try {
      const tokenKey = window.AppConfig.STORAGE_KEYS.AUTH_TOKEN;
      const expiresKey = window.AppConfig.STORAGE_KEYS.AUTH_EXPIRES_AT;

      if (token) {
        const jwtExpMs = this._parseJwtExpMs(token);
        const fallbackExpMs = Date.now() + this._getSessionDurationMs();
        const expiresAt = jwtExpMs !== null ? Math.min(jwtExpMs, fallbackExpMs) : fallbackExpMs;

        localStorage.setItem(tokenKey, token);
        localStorage.setItem(expiresKey, String(expiresAt));
        sessionStorage.removeItem(tokenKey);
      } else {
        localStorage.removeItem(tokenKey);
        localStorage.removeItem(expiresKey);
        sessionStorage.removeItem(tokenKey);
      }
      return true;
    } catch (e) {
      console.error('Failed to save auth token to localStorage:', e);
      return false;
    }
  },

  removeToken() {
    try {
      const tokenKey = window.AppConfig.STORAGE_KEYS.AUTH_TOKEN;
      const expiresKey = window.AppConfig.STORAGE_KEYS.AUTH_EXPIRES_AT;
      localStorage.removeItem(tokenKey);
      localStorage.removeItem(expiresKey);
      sessionStorage.removeItem(tokenKey);
      return true;
    } catch (e) {
      return false;
    }
  },

  getAuthUser() {
    try {
      const userKey = window.AppConfig.STORAGE_KEYS.AUTH_USER;
      let data = localStorage.getItem(userKey);

      // Migrate legacy sessionStorage user if present
      if (!data) {
        const legacyUser = sessionStorage.getItem(userKey);
        if (legacyUser) {
          localStorage.setItem(userKey, legacyUser);
          sessionStorage.removeItem(userKey);
          data = legacyUser;
        }
      }

      return data ? JSON.parse(data) : null;
    } catch (e) {
      return null;
    }
  },

  /**
   * Save user basic identity only: { id, name, email, phone, createdAt }
   * Financial planning, salary, EMIs and allocations are NEVER saved here
   */
  setAuthUser(user) {
    try {
      const userKey = window.AppConfig.STORAGE_KEYS.AUTH_USER;
      if (user) {
        const sanitizedUser = {
          id: user.id || user._id || '',
          name: user.name || '',
          email: user.email || '',
          phone: user.phone || '',
          createdAt: user.createdAt || ''
        };
        localStorage.setItem(userKey, JSON.stringify(sanitizedUser));
        sessionStorage.removeItem(userKey);
      } else {
        localStorage.removeItem(userKey);
        sessionStorage.removeItem(userKey);
      }
      return true;
    } catch (e) {
      console.error('Failed to save auth user to localStorage:', e);
      return false;
    }
  },

  removeAuthUser() {
    try {
      const userKey = window.AppConfig.STORAGE_KEYS.AUTH_USER;
      localStorage.removeItem(userKey);
      sessionStorage.removeItem(userKey);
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
