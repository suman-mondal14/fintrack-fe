/**
 * Financial Service - Connects frontend with expense-tracker-be /api/finances
 */

window.FinancialService = {
  /**
   * Fetch logged-in user's financial profile from GET /api/finances
   * @returns {Promise<Object|null>}
   */
  async getProfile() {
    if (!window.AuthService || !window.AuthService.isAuthenticated()) {
      return null;
    }

    try {
      const response = await window.ApiClient.get('/finances');
      if (response && response.success && response.profile) {
        this.syncToAppState(response.profile);
        return response.profile;
      }
    } catch (err) {
      // 404 means the user has not created a financial plan yet in MongoDB
      if (err.status === 404) {
        console.log('No financial profile found on server yet. Ready to create one.');
        return null;
      }
      throw err;
    }
    return null;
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

    const rawInvestments = Array.isArray(data.investments) ? data.investments : [];

    const mappedInvestments = rawInvestments.map(inv => ({
      title: (inv.title || 'Investment').trim(),
      amount: Number(inv.amount) || 0,
      frequency: (inv.frequency || 'Monthly').trim()
    }));

    const payload = {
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

