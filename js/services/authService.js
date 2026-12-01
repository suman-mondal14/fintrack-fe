/**
 * Authentication Service - Connects frontend with expense-tracker-be auth API
 * Storage strictly saves JWT token and user identity { id, name, email, phone } in sessionStorage
 */

window.AuthService = {
  /**
   * Check if user is currently signed in with a JWT token
   * @returns {boolean}
   */
  isAuthenticated() {
    return Boolean(window.StorageService.getToken());
  },

  /**
   * Get current cached user from sessionStorage
   */
  getCurrentUser() {
    return window.StorageService.getAuthUser();
  },

  /**
   * Register a new user
   * @param {Object} data { name, email, phone, password }
   */
  async register({ name, email, phone, password }) {
    // 1. Client-side input validation
    if (!name || !email || !phone || !password) {
      throw new Error('Please fill in all required fields (Name, Email, Phone, Password).');
    }

    if (password.length < 6) {
      throw new Error('Password must be at least 6 characters long.');
    }

    // 2. Call backend POST /api/auth/register
    const response = await window.ApiClient.post('/auth/register', {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      password
    });

    // 3. Save token and user details to sessionStorage
    if (response.token && response.user) {
      window.StorageService.setToken(response.token);
      window.StorageService.setAuthUser({
        id: response.user.id || response.user._id,
        name: response.user.name,
        email: response.user.email,
        phone: response.user.phone,
        createdAt: response.user.createdAt
      });

      // 4. Synchronize into in-memory AppState personal details
      if (window.AppState && window.AppState.profile) {
        window.AppState.profile.personal = {
          name: response.user.name,
          phone: response.user.phone,
          email: response.user.email,
          createdAt: response.user.createdAt
        };
        window.AppState.notify();
      }
    }

    return response;
  },

  /**
   * Log in user with email and password
   * @param {Object} credentials { email, password }
   */
  async login({ email, password }) {
    if (!email || !password) {
      throw new Error('Please provide both email and password.');
    }

    // Call backend POST /api/auth/login
    const response = await window.ApiClient.post('/auth/login', {
      email: email.trim().toLowerCase(),
      password
    });

    // Save token and user details to sessionStorage
    if (response.token && response.user) {
      window.StorageService.setToken(response.token);
      window.StorageService.setAuthUser({
        id: response.user.id || response.user._id,
        name: response.user.name,
        email: response.user.email,
        phone: response.user.phone,
        createdAt: response.user.createdAt
      });

      // Synchronize into in-memory AppState personal details
      if (window.AppState && window.AppState.profile) {
        window.AppState.profile.personal = {
          name: response.user.name,
          phone: response.user.phone,
          email: response.user.email,
          createdAt: response.user.createdAt
        };
        window.AppState.notify();
      }
    }

    return response;
  },

  /**
   * Fetch authenticated user profile from GET /api/auth/profile
   */
  async fetchProfile() {
    if (!this.isAuthenticated()) {
      return null;
    }

    try {
      const response = await window.ApiClient.get('/auth/profile');
      if (response.success && response.user) {
        window.StorageService.setAuthUser({
          id: response.user.id || response.user._id,
          name: response.user.name,
          email: response.user.email,
          phone: response.user.phone,
          createdAt: response.user.createdAt
        });

        // Sync with in-memory AppState
        if (window.AppState && window.AppState.profile) {
          window.AppState.profile.personal = {
            name: response.user.name,
            phone: response.user.phone,
            email: response.user.email,
            createdAt: response.user.createdAt
          };
          window.AppState.notify();
        }

        return response.user;
      }
    } catch (err) {
      // If token expired or invalid, log out gracefully
      if (err.status === 401) {
        console.warn('Session expired or token invalid. Clearing auth.');
        this.logout(false);
      }
      throw err;
    }

    return null;
  },

  /**
   * Update name and phone via PUT /api/auth/profile
   * @param {Object} data { name, phone }
   */
  async updateProfile({ name, phone }) {
    if (!this.isAuthenticated()) {
      throw new Error('You must be signed in to sync profile changes with the server.');
    }

    const payload = {};
    if (name) payload.name = name.trim();
    if (phone) payload.phone = phone.trim();

    const response = await window.ApiClient.put('/auth/profile', payload);

    if (response.success && response.user) {
      const existingCreatedAt =
        response.user.createdAt ||
        window.StorageService.getAuthUser()?.createdAt ||
        window.AppState?.profile?.personal?.createdAt;

      window.StorageService.setAuthUser({
        id: response.user.id || response.user._id,
        name: response.user.name,
        email: response.user.email,
        phone: response.user.phone,
        createdAt: existingCreatedAt
      });

      // Sync into in-memory AppState
      if (window.AppState && window.AppState.profile) {
        window.AppState.profile.personal = {
          ...window.AppState.profile.personal,
          name: response.user.name,
          phone: response.user.phone,
          createdAt: existingCreatedAt
        };
        window.AppState.notify();
      }

      return response.user;
    }

    return null;
  },

  /**
   * Verify user's current login password via POST /api/auth/verify-password
   * @param {string} password
   * @returns {Promise<Object>}
   */
  async verifyPassword(password) {
    if (!this.isAuthenticated()) {
      throw new Error('You must be signed in to verify your password.');
    }
    if (!password) {
      throw new Error('Please enter your password.');
    }
    return await window.ApiClient.post('/auth/verify-password', { password });
  },

  /**
   * Log out current user
   * @param {boolean} notifyUI whether to notify listeners
   */
  logout(notifyUI = true) {
    window.StorageService.clearAuth();
    if (notifyUI && window.AppState) {
      window.AppState.resetDefaults();
    }
  },

  /**
   * Get user account creation date
   * @returns {Date|null}
   */
  getAccountCreationDate() {
    const user = this.getCurrentUser();
    const createdStr = user?.createdAt || window.AppState?.profile?.personal?.createdAt;
    if (createdStr) {
      const d = new Date(createdStr);
      if (!isNaN(d.getTime())) return d;
    }
    return null;
  },

  /**
   * Get formatted month and year of account creation (e.g. "November 2026")
   * @returns {string}
   */
  getAccountCreationMonthLabel() {
    const d = this.getAccountCreationDate();
    if (!d) return 'account creation month';
    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    return `${monthNames[d.getMonth()]} ${d.getFullYear()}`;
  },

  /**
   * Check if a given year and month is on or after the user's account creation month
   * @param {number} year - full year (e.g. 2026)
   * @param {number} month - 1-12
   * @returns {boolean}
   */
  canNavigateToMonth(year, month) {
    const createdDate = this.getAccountCreationDate();
    if (!createdDate) return true;

    const minYear = createdDate.getFullYear();
    const minMonth = createdDate.getMonth() + 1;

    if (year < minYear) return false;
    if (year === minYear && month < minMonth) return false;
    return true;
  },

  /**
   * Check if user can navigate to previous month from currentYear/currentMonth
   * @param {number} currentYear
   * @param {number} currentMonth
   * @returns {boolean}
   */
  canGoPreviousMonth(currentYear, currentMonth) {
    let targetMonth = currentMonth - 1;
    let targetYear = currentYear;
    if (targetMonth === 0) {
      targetMonth = 12;
      targetYear -= 1;
    }
    return this.canNavigateToMonth(targetYear, targetMonth);
  }
};
