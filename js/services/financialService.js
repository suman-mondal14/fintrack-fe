/**
 * Financial Service - Connects frontend with expense-tracker-be /api/finances
 */

window.FinancialService = {
  /**
   * Fetch detailed monthly plan response including hasProfile flag
   * @param {string} [month] - Optional YYYY-MM string (e.g. "2026-11")
   * @returns {Promise<Object>} { success, hasProfile, month, profile, message }
   */
  async getMonthPlan(month) {
    if (!window.AuthService || !window.AuthService.isAuthenticated()) {
      return { success: false, hasProfile: false, profile: null };
    }

    try {
      const url = month ? `/finances?month=${encodeURIComponent(month)}` : '/finances';
      const response = await window.ApiClient.get(url);
      if (response && response.success) {
        if (response.profile) {
          this.syncToAppState(response.profile);
        }
        return {
          success: true,
          hasProfile: response.hasProfile ?? !!response.profile,
          month: response.month || month,
          profile: response.profile || null,
          message: response.message || ''
        };
      }
    } catch (err) {
      if (err.status === 404) {
        return { success: true, hasProfile: false, profile: null, message: 'No financial plan found' };
      }
      console.warn('getMonthPlan error:', err.message);
    }
    return { success: false, hasProfile: false, profile: null };
  },

  /**
   * Fetch logged-in user's financial profile from GET /api/finances
   * @param {string} [month] - Optional YYYY-MM string (e.g. "2026-11"). Defaults to current month on backend.
   * @returns {Promise<Object|null>}
   */
  async getProfile(month) {
    const res = await this.getMonthPlan(month);
    return res?.profile || null;
  },

  /**
   * Fetch all monthly plans with pagination
   * @param {number} [page=1]
   * @param {number} [limit=12]
   * @param {string|number} [year]
   * @returns {Promise<Object>}
   */
  async getProfileHistory(page = 1, limit = 12, year) {
    if (!window.AuthService || !window.AuthService.isAuthenticated()) {
      return { success: false, plans: [], total: 0 };
    }

    const query = new URLSearchParams({ page, limit });
    if (year) query.append('year', year);

    return await window.ApiClient.get(`/finances/history?${query.toString()}`);
  },

  /**
   * Save or update financial plan via POST /api/finances
   * Matches FinancialProfile schema in expense-tracker-be
   * @param {Object} data
   * @returns {Promise<Object>}
   */
  async saveProfile(data) {
    if (!window.AuthService || !window.AuthService.isAuthenticated()) {
      throw new Error('You must be signed in to save your financial plan to the cloud.');
    }

    const currentMonthDefault = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    const targetMonth = (data.month || currentMonthDefault).trim();

    const rawInvestments = Array.isArray(data.investments) ? data.investments : [];

    const mappedInvestments = rawInvestments.map(inv => ({
      title: (inv.title || 'Investment').trim(),
      amount: Number(inv.amount) || 0,
      frequency: (inv.frequency || 'Monthly').trim()
    }));

    const payload = {
      month: targetMonth,
      monthlyIncome: Number(data.monthlyIncome) || 0,
      pocketMoneyAllocation: Number(data.pocketMoneyAllocation) || 0,
      emis: Array.isArray(data.emis) ? data.emis.map(e => ({
        title: (e.title || 'EMI').trim(),
        amount: Number(e.amount) || 0,
        dueDate: (e.dueDate || '5th of month').trim()
      })) : [],
      investments: mappedInvestments,
      wishExpenses: Array.isArray(data.wishExpenses) ? data.wishExpenses.map(w => ({
        title: (w.title || 'Wish Item').trim(),
        estimatedAmount: Number(w.estimatedAmount) || 0,
        priority: ['Low', 'Medium', 'High'].includes(w.priority) ? w.priority : 'Medium'
      })) : []
    };

    const response = await window.ApiClient.post('/finances', payload);

    if (response && response.success && response.profile) {
      this.syncToAppState(response.profile);
      return response.profile;
    }

    throw new Error(response.message || 'Failed to save financial profile');
  },

  /**
   * Synchronize backend FinancialProfile object with local AppState
   * Keeps Dashboard calculations and badges reactive in real time
   * @param {Object} profile
   */
  syncToAppState(profile) {
    if (!profile || !window.AppState || !window.AppState.profile) return;

    const investmentsList = Array.isArray(profile.investments) ? profile.investments : [];

    const totalWish = (profile.wishExpenses || []).reduce((sum, item) => sum + (Number(item.estimatedAmount) || 0), 0);
    const totalInvestments = investmentsList.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

    window.AppState.profile = {
      ...window.AppState.profile,
      month: profile.month || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`,
      income: Number(profile.monthlyIncome) || 0,
      emis: profile.emis || [],
      investments: investmentsList,
      wishExpenses: profile.wishExpenses || [],
      allocations: {
        ...window.AppState.profile.allocations,
        pocketMoney: Number(profile.pocketMoneyAllocation) || 0,
        wishShopping: totalWish
      },
      investmentsSavings: {
        ...window.AppState.profile.investmentsSavings,
        investments: totalInvestments
      }
    };

    window.AppState.notify();
  }
};

