/**
 * Central State Store & In-Memory Financial Computations
 * Financial plans are managed in-memory and synchronized strictly with MongoDB via API.
 */

window.AppState = {
  profile: null,
  expenses: [],
  listeners: [],

  init() {
    // 1. Initialize empty in-memory profile from clean config
    this.profile = JSON.parse(JSON.stringify(window.AppConfig.DEFAULT_PROFILE));

    // 2. Pre-fill basic personal details if authenticated session exists in sessionStorage
    const authUser = window.StorageService ? window.StorageService.getAuthUser() : null;
    if (authUser) {
      this.profile.personal = {
        name: authUser.name || '',
        email: authUser.email || '',
        phone: authUser.phone || ''
      };
    }

    // 3. In-memory expenses
    this.expenses = [];
  },

  subscribe(listener) {
    if (typeof listener === 'function') {
      this.listeners.push(listener);
    }
  },

  notify() {
    this.listeners.forEach(fn => {
      try {
        fn(this);
      } catch (err) {
        console.error('State listener error:', err);
      }
    });
  },

  // ---------------- Financial Computations (In-Memory) ---------------- //

  /**
   * Combined monthly allotted pool for Pocket Money + Wish Shopping + Bills
   */
  getAllottedPool() {
    const alloc = this.profile?.allocations || {};
    const pocket = Number(alloc.pocketMoney) || 0;
    const wish = Number(alloc.wishShopping) || 0;
    const bills = Number(alloc.bills) || 0;
    return pocket + wish + bills;
  },

  /**
   * Total spent from all recorded expenses
   */
  getTotalSpent() {
    return this.expenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  },

  /**
   * Remaining balance in the combined pool
   */
  getRemainingPool() {
    return this.getAllottedPool() - this.getTotalSpent();
  },

  /**
   * Total of all fixed EMIs
   */
  getTotalEmis() {
    if (!Array.isArray(this.profile?.emis)) return 0;
    return this.profile.emis.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  },

  /**
   * Total of Investments & Savings
   */
  getTotalInvestmentsSavings() {
    const inv = this.profile?.investmentsSavings || {};
    return (Number(inv.investments) || 0) + (Number(inv.savings) || 0);
  },

  /**
   * Total committed money (Fixed EMIs + Investments + Savings)
   */
  getTotalCommitted() {
    return this.getTotalEmis() + this.getTotalInvestmentsSavings();
  },

  /**
   * Overall remaining unallocated surplus (Income - Committed - Allotted Pool)
   */
  getUnallocatedSurplus() {
    const income = Number(this.profile?.income) || 0;
    return income - (this.getTotalCommitted() + this.getAllottedPool());
  },

  /**
   * Get spent amount for a specific category
   */
  getSpentByCategory(categoryKey) {
    return this.expenses
      .filter(item => item.category === categoryKey)
      .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  },

  // ---------------- State Mutation Actions ---------------- //

  addExpense(data) {
    const newExpense = {
      id: window.AppUtils.generateId('exp'),
      title: data.title.trim(),
      amount: Math.abs(Number(data.amount)),
      category: data.category || 'other',
      date: data.date || window.AppUtils.getTodayDateString(),
      note: data.note ? data.note.trim() : ''
    };

    // Prepend to show latest on top in runtime memory
    this.expenses.unshift(newExpense);
    this.notify();
    return newExpense;
  },

  deleteExpense(id) {
    const index = this.expenses.findIndex(item => item.id === id);
    if (index !== -1) {
      const removed = this.expenses.splice(index, 1)[0];
      this.notify();
      return removed;
    }
    return null;
  },

  updateProfile(updatedData) {
    this.profile = {
      ...this.profile,
      ...updatedData
    };
    this.notify();
    return this.profile;
  },

  resetDefaults() {
    this.profile = JSON.parse(JSON.stringify(window.AppConfig.DEFAULT_PROFILE));
    this.expenses = [];
    this.notify();
  }
};
