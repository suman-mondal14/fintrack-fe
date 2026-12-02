/**
 * Dashboard Service - Connects frontend with expense-tracker-be /api/dashboard
 * Powers all analytics, charts, financial summaries, and monthly trends
 */

window.DashboardService = {
  /**
   * Fetch macro summary cards (Income, Expenses, Net Savings, Savings Rate, Active SIPs)
   * @param {number} year (optional, defaults to current year)
   * @param {number} month (optional, defaults to current month: 1-12)
   * @returns {Promise<Object>} { success, data: { period, totalMonthlyIncome, totalMonthlyExpenses, totalSavings, savingsRate, activeInvestmentsTotal, transactionCount, hasFinancialProfile } }
   */
  async getSummary(year, month) {
    if (!window.AuthService || !window.AuthService.isAuthenticated()) {
      return null;
    }

    const params = new URLSearchParams();
    if (year) params.append('year', year);
    if (month) params.append('month', month);

    const queryString = params.toString();
    const endpoint = queryString ? `/dashboard/summary?${queryString}` : '/dashboard/summary';

    return await window.ApiClient.get(endpoint);
  },

  /**
   * Fetch 12-month continuous aggregated expenses for Bar/Area charts
   * @param {number} year
   * @returns {Promise<Object>} { success, year, yearlyTotal, data: [ { monthIndex, month, year, totalAmount, count } ] }
   */
  async getExpensesByMonth(year) {
    if (!window.AuthService || !window.AuthService.isAuthenticated()) {
      return null;
    }

    const targetYear = year || new Date().getFullYear();
    return await window.ApiClient.get(`/dashboard/expenses-by-month?year=${targetYear}`);
  },

  /**
   * Fetch expenses grouped by year for long-term tracking
   * @returns {Promise<Object>} { success, count, data: [ { year, totalAmount, count } ] }
   */
  async getExpensesByYear() {
    if (!window.AuthService || !window.AuthService.isAuthenticated()) {
      return null;
    }

    return await window.ApiClient.get('/dashboard/expenses-by-year');
  },

  /**
   * Fetch category breakdown with amounts and percentages for Donut/Distribution charts
   * @param {string} period 'month' | 'year' | 'all'
   * @param {number} year
   * @param {number} month
   * @returns {Promise<Object>} { success, period, totalExpense, data: [ { category, totalAmount, count, percentage } ] }
   */
  async getCategoryBreakdown(period = 'month', year, month) {
    if (!window.AuthService || !window.AuthService.isAuthenticated()) {
      return null;
    }

    const params = new URLSearchParams();
    params.append('period', period);
    if (year) params.append('year', year);
    if (month) params.append('month', month);

    return await window.ApiClient.get(`/dashboard/category-breakdown?${params.toString()}`);
  },

  /**
   * Fetch latest recent transactions
   * @param {number} limit (default 10)
   * @returns {Promise<Object>} { success, count, transactions: [...] }
   */
  async getRecentTransactions(limit = 10) {
    if (!window.AuthService || !window.AuthService.isAuthenticated()) {
      return { success: false, count: 0, transactions: [] };
    }

    return await window.ApiClient.get(`/dashboard/recent-transactions?limit=${limit}`);
  },

  /**
   * Fetch 12-month aggregated savings (Income - Expenses) for Bar/Area charts
   * @param {number} year
   * @returns {Promise<Object>} { success, year, yearlyIncome, yearlyExpenses, yearlySavings, data: [ { monthIndex, month, year, income, expense, savings, savingsRate } ] }
   */
  async getSavingsByMonth(year) {
    if (!window.AuthService || !window.AuthService.isAuthenticated()) {
      return null;
    }

    const targetYear = year || new Date().getFullYear();
    return await window.ApiClient.get(`/dashboard/savings-by-month?year=${targetYear}`);
  },

  /**
   * Fetch savings grouped by year for long-term multi-year trends
   * @returns {Promise<Object>} { success, data: [ { year, income, expense, savings, savingsRate } ] }
   */
  async getSavingsByYear() {
    if (!window.AuthService || !window.AuthService.isAuthenticated()) {
      return null;
    }

    return await window.ApiClient.get('/dashboard/savings-by-year');
  },

  /**
   * Fetch day-by-day aggregated expenses for a specific month
   * @param {number} year
   * @param {number} month (1-12)
   * @returns {Promise<Object>} { success, year, month, daysInMonth, monthTotal, data: [ { day, date, totalAmount, count } ] }
   */
  async getExpensesByDay(year, month) {
    if (!window.AuthService || !window.AuthService.isAuthenticated()) {
      return null;
    }

    const now = new Date();
    const params = new URLSearchParams({
      year: year || now.getFullYear(),
      month: month || (now.getMonth() + 1)
    });

    return await window.ApiClient.get(`/dashboard/expenses-by-day?${params.toString()}`);
  }
};

