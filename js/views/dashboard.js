/**
 * Dashboard View Controller - Powered by Backend Analytics & Charts
 * Full integration with /api/dashboard and /api/expenses
 * Interactive SVG Charts, Macro Metric Cards & Mobile-App Responsive UX
 */

window.DashboardView = {
  container: null,
  selectedYear: new Date().getFullYear(),
  selectedMonth: new Date().getMonth() + 1, // 1-12
  categoryPeriod: 'month', // 'month' | 'year'
  trendsViewMode: 'monthly', // 'monthly' | 'yearly'
  yearlyTrendsData: null,
  savingsTrendsViewMode: 'monthly', // 'monthly' | 'yearly'
  monthlySavingsData: null,
  yearlySavingsData: null,
  currentMonthPlan: null,
  hasMonthPlan: false,
  summaryData: null,
  monthlyTrendsData: null,
  categoryData: null,
  expensesList: [],
  isLoading: false,
  filterCategory: 'all',
  filterType: 'all',
  filterPaymentMethod: 'all',
  searchQuery: '',
  selectedScreenshotFile: null,
  previewDataUrl: null,
  isAnalyzingScreenshot: false,
  extractedExpenseResult: null,
  activeEntryTab: 'upload', // 'upload' | 'manual'

  getContainer() {
    if (!this.container) {
      this.container = document.getElementById('dashboard-view');
    }
    return this.container;
  },

  async init() {
    this.getContainer();
    await this.loadDashboardData();
  },

  /**
   * Fetch all dashboard datasets concurrently from expense-tracker-be
   */
  async loadDashboardData() {
    if (!window.AuthService || !window.AuthService.isAuthenticated()) {
      return;
    }

    try {
      this.isLoading = true;
      const container = this.getContainer();
      if (container && !this.summaryData) {
        container.innerHTML = `
          <div class="dashboard-loading-state" style="display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 380px; gap: 1rem; color: var(--text-secondary);">
            <div class="spinner" style="width: 36px; height: 36px;"></div>
            <p style="font-size: 0.95rem; font-weight: 500;">Loading live analytics & graphs...</p>
          </div>
        `;
      }

      if (window.AuthService && !window.AuthService.getAccountCreationDate()) {
        await window.AuthService.fetchProfile().catch(() => null);
      }

      const targetMonthStr = `${this.selectedYear}-${String(this.selectedMonth).padStart(2, '0')}`;
      const [summaryRes, trendsRes, categoryRes, expensesRes, planRes, savingsRes] = await Promise.allSettled([
        window.DashboardService.getSummary(this.selectedYear, this.selectedMonth),
        window.DashboardService.getExpensesByMonth(this.selectedYear),
        window.DashboardService.getCategoryBreakdown(this.categoryPeriod, this.selectedYear, this.selectedMonth),
        window.ExpenseService.getExpenses({
          limit: 50,
          category: this.filterCategory,
          type: this.filterType,
          paymentMethod: this.filterPaymentMethod,
          search: this.searchQuery
        }),
        window.FinancialService.getMonthPlan(targetMonthStr),
        window.DashboardService.getSavingsByMonth(this.selectedYear)
      ]);

      if (summaryRes.status === 'fulfilled' && summaryRes.value?.success) {
        this.summaryData = summaryRes.value.data;
      } else {
        this.summaryData = null;
      }

      if (trendsRes.status === 'fulfilled' && trendsRes.value?.success) {
        this.monthlyTrendsData = trendsRes.value.data || [];
      } else {
        this.monthlyTrendsData = [];
      }

      if (categoryRes.status === 'fulfilled' && categoryRes.value?.success) {
        this.categoryData = categoryRes.value.data || [];
      } else {
        this.categoryData = [];
      }

      if (expensesRes.status === 'fulfilled' && expensesRes.value?.success) {
        this.expensesList = expensesRes.value.expenses || [];
      } else {
        this.expensesList = [];
      }

      if (planRes.status === 'fulfilled' && planRes.value?.success) {
        this.hasMonthPlan = planRes.value.hasProfile;
        this.currentMonthPlan = planRes.value.profile;
      } else {
        this.hasMonthPlan = false;
        this.currentMonthPlan = null;
      }

      // Savings Data Handling with local fallback
      if (savingsRes.status === 'fulfilled' && savingsRes.value?.success) {
        this.monthlySavingsData = savingsRes.value.data || [];
      } else {
        const plannedIncome = Number(this.currentMonthPlan?.monthlyIncome) || Number(this.summaryData?.totalMonthlyIncome) || 0;
        const now = new Date();
        const currentYear = now.getFullYear();
        const currentMonth = now.getMonth() + 1;

        this.monthlySavingsData = (this.monthlyTrendsData || []).map(m => {
          const monthNum = m.monthIndex;
          const isBeforeCreation = window.AuthService ? !window.AuthService.canNavigateToMonth(this.selectedYear, monthNum) : false;
          const isFuture = (this.selectedYear > currentYear) || (this.selectedYear === currentYear && monthNum > currentMonth);
          const isCurrent = (this.selectedYear === currentYear && monthNum === currentMonth);
          const expense = Number(m.totalAmount) || 0;
          const hasExpenses = expense > 0;
          const hasPlan = this.hasMonthPlan && isCurrent;

          // If before account creation or month has no plan and no expenses and not current: zero out
          if (isBeforeCreation || (!hasPlan && !hasExpenses && !isCurrent)) {
            return {
              monthIndex: monthNum,
              month: m.month,
              year: this.selectedYear,
              income: 0,
              expense: 0,
              savings: 0,
              savingsRate: 0,
              count: 0,
              isBeforeCreation,
              isFuture
            };
          }

          const savings = plannedIncome - expense;
          const savingsRate = plannedIncome > 0 ? Number(((savings / plannedIncome) * 100).toFixed(1)) : 0;
          return {
            monthIndex: monthNum,
            month: m.month,
            year: this.selectedYear,
            income: plannedIncome,
            expense,
            savings,
            savingsRate,
            count: m.count || 0,
            isBeforeCreation: false
          };
        });
      }

      // If multi-year mode is active, fetch fresh yearly expense & savings aggregates
      if (this.trendsViewMode === 'yearly') {
        const yRes = await window.DashboardService.getExpensesByYear().catch(() => null);
        if (yRes?.success) this.yearlyTrendsData = yRes.data || [];
      }
      if (this.savingsTrendsViewMode === 'yearly') {
        const ysRes = await window.DashboardService.getSavingsByYear().catch(() => null);
        if (ysRes?.success) this.yearlySavingsData = ysRes.data || [];
      }
    } catch (err) {
      console.warn('Dashboard data fetch note:', err.message);
    } finally {
      this.isLoading = false;
      this.render();
    }
  },

  render() {
    const container = this.getContainer();
    if (!container) return;

    // Macro figures from MongoDB backend summary
    const summary = this.summaryData || {};
    const totalIncome = Number(summary.totalMonthlyIncome) || 0;
    const totalExpenses = Number(summary.totalMonthlyExpenses) || 0;
    const totalSavings = Number(summary.totalSavings) || 0;
    const savingsRate = Number(summary.savingsRate) || 0;
    const activeInvestments = Number(summary.activeInvestmentsTotal) || 0;
    const transactionCount = Number(summary.transactionCount) || 0;
    const hasFinancialProfile = summary.hasFinancialProfile ?? false;

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    const currentMonthName = monthNames[this.selectedMonth - 1] || 'Current Month';

    // Savings badge status
    const isSurplus = totalSavings >= 0;
    const savingsColor = isSurplus ? '#10b981' : '#f43f5e';
    const savingsBadgeClass = isSurplus ? 'badge-success' : 'badge-danger';
    const savingsBadgeText = isSurplus ? `+ ₹${Math.abs(totalSavings).toLocaleString('en-IN')} Saved` : `- Over by ₹${Math.abs(totalSavings).toLocaleString('en-IN')}`;

    // Detailed allocations from current month's financial plan
    const plan = this.currentMonthPlan;
    const plannedIncome = Number(plan?.monthlyIncome) || totalIncome;
    const plannedPocket = Number(plan?.pocketMoneyAllocation) || 0;
    const plannedEmis = (plan?.emis || []).reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const plannedInvestments = (plan?.investments || []).reduce((s, i) => s + (Number(i.amount) || 0), 0);
    const wishList = plan?.wishExpenses || [];
    const plannedWishes = wishList.reduce((s, w) => s + (Number(w.estimatedAmount) || 0), 0);
    const wishCount = wishList.length;
    const wishTitles = wishList.map(w => (w.title || '').toLowerCase().trim()).filter(Boolean);

    // Real-time spent breakdown by explicit type and smart category mapping
    const rawPocket = (this.expensesList || []).reduce((sum, exp) => {
      if (exp.type === 'Pocket Money') return sum + (Number(exp.amount) || 0);
      if (!exp.type) {
        const cat = (exp.category || '').toLowerCase();
        if (cat.includes('pocket') || cat.includes('dining') || cat.includes('food') || cat.includes('grocery') || cat.includes('transport') || cat.includes('personal') || cat.includes('bill') || cat.includes('health') || cat.includes('education')) {
          return sum + (Number(exp.amount) || 0);
        }
      }
      return sum;
    }, 0);
    const pocketSpent = Math.round(rawPocket * 100) / 100;

    const rawWish = (this.expensesList || []).reduce((sum, exp) => {
      if (exp.type === 'Wish') return sum + (Number(exp.amount) || 0);
      if (!exp.type) {
        const cat = (exp.category || '').toLowerCase();
        const notes = (exp.notes || '').toLowerCase();
        const title = (exp.title || '').toLowerCase();

        const isWishCategory = cat.includes('wish') || cat.includes('shopping') || cat.includes('entertainment');
        const isTitleMatch = wishTitles.some(wt => wt.length >= 2 && (title.includes(wt) || notes.includes(wt)));
        const hasWishKeyword = notes.includes('wish') || title.includes('wish');

        if (isWishCategory || isTitleMatch || hasWishKeyword) {
          return sum + (Number(exp.amount) || 0);
        }
      }
      return sum;
    }, 0);
    const wishSpent = Math.round(rawWish * 100) / 100;

    const rawEmi = (this.expensesList || []).reduce((sum, exp) => {
      if (exp.type === 'EMI') return sum + (Number(exp.amount) || 0);
      if (!exp.type) {
        const cat = (exp.category || '').toLowerCase();
        const notes = (exp.notes || '').toLowerCase();
        if (exp.isAutoDebit || cat.includes('emi') || cat.includes('loan') || notes.includes('auto-debit') || notes.includes('mandate')) {
          return sum + (Number(exp.amount) || 0);
        }
      }
      return sum;
    }, 0);
    const emiSpent = Math.round(rawEmi * 100) / 100;

    const rawInvestment = (this.expensesList || []).reduce((sum, exp) => {
      if (exp.type === 'Investment') return sum + (Number(exp.amount) || 0);
      return sum;
    }, 0);
    const investmentSpent = Math.round(rawInvestment * 100) / 100;

    // Pocket Money progress & limits
    const isPocketOver = plannedPocket > 0 && pocketSpent > plannedPocket;
    const pocketPercent = plannedPocket > 0 ? Math.min(Math.round((pocketSpent / plannedPocket) * 100), 100) : (pocketSpent > 0 ? 100 : 0);
    const remainingPocket = Math.round(Math.max(0, plannedPocket - pocketSpent) * 100) / 100;

    // Wish Expenses progress & limits
    const isWishOver = plannedWishes > 0 && wishSpent > plannedWishes;
    const wishPercent = plannedWishes > 0 ? Math.min(Math.round((wishSpent / plannedWishes) * 100), 100) : (wishSpent > 0 ? 100 : 0);
    const remainingWish = Math.round(Math.max(0, plannedWishes - wishSpent) * 100) / 100;

    const emiPercent = plannedEmis > 0 ? Math.min(Math.round((emiSpent / plannedEmis) * 100), 100) : (plannedEmis > 0 ? 0 : 100);

    // Spending Ratios across types: Pocket Money vs Wish vs Fixed EMIs
    const totalTrackedExpenses = Math.round((pocketSpent + wishSpent + emiSpent + investmentSpent || totalExpenses) * 100) / 100;
    const pocketRatio = totalTrackedExpenses > 0 ? Math.round((pocketSpent / totalTrackedExpenses) * 100) : 0;
    const wishRatio = totalTrackedExpenses > 0 ? Math.round((wishSpent / totalTrackedExpenses) * 100) : 0;
    const emiRatio = totalTrackedExpenses > 0 ? Math.round((emiSpent / totalTrackedExpenses) * 100) : 0;
    const invRatio = totalTrackedExpenses > 0 ? Math.max(0, 100 - pocketRatio - wishRatio - emiRatio) : 0;

    // Combined Pocket Money & Wish Expenses (Single Flexible Spending Pool)
    const plannedFlexible = plannedPocket + plannedWishes;
    const flexibleSpent = Math.round((pocketSpent + wishSpent) * 100) / 100;
    const isFlexibleOver = plannedFlexible > 0 && flexibleSpent > plannedFlexible;
    const flexiblePercent = plannedFlexible > 0 ? Math.min(Math.round((flexibleSpent / plannedFlexible) * 100), 100) : (flexibleSpent > 0 ? 100 : 0);
    const remainingFlexible = Math.round(Math.max(0, plannedFlexible - flexibleSpent) * 100) / 100;
    const flexibleUnallocatedPercent = Math.max(0, 100 - flexiblePercent);

    // Segment ratios for the multi-segment pool bar (relative to plannedFlexible)
    const poolPocketSpentPct = plannedFlexible > 0 ? Math.min(Math.round((pocketSpent / plannedFlexible) * 100), 100) : 0;
    const poolWishSpentPct = plannedFlexible > 0 ? Math.min(Math.round((wishSpent / plannedFlexible) * 100), Math.max(0, 100 - poolPocketSpentPct)) : 0;
    const poolUnallocatedPct = Math.max(0, 100 - poolPocketSpentPct - poolWishSpentPct);

    // Calculate allocation percentage ratios
    const expensePercent = totalIncome > 0 ? Math.min(Math.round((totalExpenses / totalIncome) * 100), 100) : 0;
    const investmentPercent = totalIncome > 0 ? Math.min(Math.round((activeInvestments / totalIncome) * 100), 100) : 0;
    const savingsPercent = totalIncome > 0 ? Math.max(0, 100 - expensePercent - investmentPercent) : 0;

    // Account creation date restriction
    const canGoPrev = window.AuthService ? window.AuthService.canGoPreviousMonth(this.selectedYear, this.selectedMonth) : true;
    const creationMonthLabel = window.AuthService ? window.AuthService.getAccountCreationMonthLabel() : '';

    container.innerHTML = `
      <div class="dashboard-wrapper">

        <!-- 1. TOP MOBILE-FRIENDLY PERIOD SELECTOR & ACTIONS -->
        <div class="dashboard-top-bar">
          <div class="period-navigator">
            <button
              type="button"
              class="btn-icon period-arrow ${!canGoPrev ? 'disabled' : ''}"
              id="btn-prev-month"
              title="${!canGoPrev ? `Account created in ${creationMonthLabel}. Cannot navigate to earlier months.` : 'Previous Month'}"
              ${!canGoPrev ? 'disabled' : ''}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <polyline points="15 18 9 12 15 6"></polyline>
              </svg>
            </button>
            <div class="period-current-badge">
              <span class="period-month font-semibold">${currentMonthName}</span>
              <span class="period-year font-mono">${this.selectedYear}</span>
            </div>
            <button type="button" class="btn-icon period-arrow" id="btn-next-month" title="Next Month">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <polyline points="9 18 15 12 9 6"></polyline>
              </svg>
            </button>
          </div>

          <div class="dashboard-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-refresh-dashboard" title="Refresh Live Data">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="23 4 23 10 17 10"></polyline>
                <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
              </svg>
              <span>Refresh</span>
            </button>

            <button type="button" class="btn btn-primary btn-sm" id="btn-quick-add-trigger">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
              <span>Add Expense</span>
            </button>
          </div>
        </div>

        ${!hasFinancialProfile && totalIncome === 0 ? `
          <!-- ONBOARDING PROMPT IF CLOUD FINANCIAL PLAN NOT SET -->
          <div class="plan-onboarding-callout">
            <div class="plan-onboarding-left">
              <div class="plan-onboarding-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="10"></circle>
                  <line x1="12" y1="16" x2="12" y2="12"></line>
                  <line x1="12" y1="8" x2="12.01" y2="8"></line>
                </svg>
              </div>
              <div class="plan-onboarding-text">
                <h4>No Financial Plan Configured Yet</h4>
                <p>Set up your monthly salary, fixed EMIs, and budget allocations in Profile to activate live cloud savings rate & automated analytics.</p>
              </div>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="btn-goto-profile-setup">
              Set Up Financial Plan &rarr;
            </button>
          </div>
        ` : ''}

        <!-- 2. FINTECH APP METRIC CARDS (5 KEY MACRO CARDS) -->
        <section class="fintech-metrics-grid">
          <!-- Card 1: Monthly Inflow -->
          <div class="card metric-tile">
            <div class="metric-tile-header">
              <span class="metric-label">Monthly Inflow / Salary</span>
              <div class="metric-icon-bubble income">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <line x1="12" y1="1" x2="12" y2="23"></line>
                  <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                </svg>
              </div>
            </div>
            <div class="metric-tile-value text-success">${window.AppUtils.formatCurrency(totalIncome)}</div>
            <div class="metric-tile-subtext">Total monthly earnings</div>
          </div>

          <!-- Card 2: Total Outflow -->
          <div class="card metric-tile">
            <div class="metric-tile-header">
              <span class="metric-label">Monthly Outflow / Spent</span>
              <div class="metric-icon-bubble expense">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <rect x="2" y="5" width="20" height="14" rx="2"></rect>
                  <line x1="2" y1="10" x2="22" y2="10"></line>
                </svg>
              </div>
            </div>
            <div class="metric-tile-value text-danger">${window.AppUtils.formatCurrency(totalExpenses)}</div>
            <div class="metric-tile-subtext">${transactionCount} tracked transaction${transactionCount === 1 ? '' : 's'}</div>
          </div>

          <!-- Card 3: Net Monthly Savings -->
          <div class="card metric-tile">
            <div class="metric-tile-header">
              <span class="metric-label">Net Monthly Savings</span>
              <div class="metric-icon-bubble savings">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                </svg>
              </div>
            </div>
            <div class="metric-tile-value" style="color: ${savingsColor};">
              ${window.AppUtils.formatCurrency(totalSavings)}
            </div>
            <div class="metric-tile-subtext">
              <span class="badge ${savingsBadgeClass}" style="font-size: 0.725rem;">${savingsBadgeText}</span>
            </div>
          </div>

          <!-- Card 4: Savings Rate Ring -->
          <div class="card metric-tile">
            <div class="metric-tile-header">
              <span class="metric-label">Savings Rate</span>
              <div class="metric-icon-bubble rate">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <circle cx="12" cy="12" r="10"></circle>
                  <path d="M16 12l-4-4-4 4M12 8v8"></path>
                </svg>
              </div>
            </div>
            <div class="metric-tile-value font-mono" style="color: var(--primary-600);">
              ${savingsRate}%
            </div>
            <div class="metric-tile-subtext">${savingsRate >= 20 ? '🌟 Excellent saving discipline' : '💡 Aim for 20%+ target'}</div>
          </div>

          <!-- Card 5: Active Investments -->
          <div class="card metric-tile">
            <div class="metric-tile-header">
              <span class="metric-label">Active Investments</span>
              <div class="metric-icon-bubble investments">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                </svg>
              </div>
            </div>
            <div class="metric-tile-value text-primary">${window.AppUtils.formatCurrency(activeInvestments)}</div>
            <div class="metric-tile-subtext">Post Office, RDs & Mutual Funds</div>
          </div>
        </section>

        <!-- 3. MONTH-WISE FINANCIAL PLAN & BUDGET ALLOCATION VISUALIZATION -->
        <section class="card budget-allocation-card">
          <div class="allocation-card-header">
            <div class="allocation-card-title-group">
              <div class="allocation-badge-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                </svg>
              </div>
              <div>
                <h3 class="card-title font-bold">Monthly Financial Plan & Budget Allocation</h3>
                <p class="card-subtitle">Live plan vs real-time spending for ${currentMonthName} ${this.selectedYear}</p>
              </div>
            </div>
            <div class="allocation-card-actions">
              ${this.hasMonthPlan
                ? `<span class="badge badge-success font-medium">● Plan Configured (${this.selectedYear}-${String(this.selectedMonth).padStart(2, '0')})</span>`
                : `<button type="button" class="btn btn-secondary btn-sm" id="btn-configure-month-plan" style="border-color: var(--primary-300); color: var(--primary-700);">
                     <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                     Configure Plan for ${currentMonthName}
                   </button>`
              }
            </div>
          </div>

          <!-- Allocation Buckets 5-Tile Grid -->
          <div class="allocation-buckets-grid">
            <!-- Bucket 1: Pocket Money Allowance -->
            <div class="allocation-bucket-item">
              <div class="bucket-top">
                <div class="bucket-label-wrap">
                  <span class="bucket-dot" style="background-color: ${isPocketOver ? '#f43f5e' : (pocketPercent > 70 ? '#f59e0b' : '#10b981')};"></span>
                  <span class="bucket-name">Pocket Money Allowance</span>
                </div>
                <span class="bucket-percent font-mono ${isPocketOver ? 'text-danger font-bold' : ''}">${pocketPercent}% spent</span>
              </div>
              <div class="bucket-progress-bar">
                <div class="bucket-progress-fill" style="width: ${pocketPercent}%; background: ${isPocketOver ? '#f43f5e' : (pocketPercent > 70 ? '#f59e0b' : '#10b981')};"></div>
              </div>
              <div class="bucket-figures">
                <span class="figure-main font-mono">${window.AppUtils.formatCurrency(pocketSpent)} <small>/ ${window.AppUtils.formatCurrency(plannedPocket)}</small></span>
                <span class="figure-hint ${isPocketOver ? 'text-danger font-semibold' : 'text-success'}">
                  ${isPocketOver ? `Over by ${window.AppUtils.formatCurrency(pocketSpent - plannedPocket)}` : `${window.AppUtils.formatCurrency(remainingPocket)} left`}
                </span>
              </div>
            </div>

            <!-- Bucket 2: Wish & Lifestyle Expenses -->
            <div class="allocation-bucket-item">
              <div class="bucket-top">
                <div class="bucket-label-wrap">
                  <span class="bucket-dot" style="background-color: ${isWishOver ? '#f43f5e' : (wishPercent > 70 ? '#f59e0b' : '#8b5cf6')};"></span>
                  <span class="bucket-name">Wish & Lifestyle</span>
                </div>
                <span class="bucket-percent font-mono ${isWishOver ? 'text-danger font-bold' : ''}">${wishPercent}% spent</span>
              </div>
              <div class="bucket-progress-bar">
                <div class="bucket-progress-fill" style="width: ${wishPercent}%; background: ${isWishOver ? '#f43f5e' : (wishPercent > 70 ? '#f59e0b' : '#8b5cf6')};"></div>
              </div>
              <div class="bucket-figures">
                <span class="figure-main font-mono">${window.AppUtils.formatCurrency(wishSpent)} <small>/ ${window.AppUtils.formatCurrency(plannedWishes)}</small></span>
                <span class="figure-hint ${isWishOver ? 'text-danger font-semibold' : 'text-secondary'}">
                  ${isWishOver ? `Over by ${window.AppUtils.formatCurrency(wishSpent - plannedWishes)}` : `${window.AppUtils.formatCurrency(remainingWish)} left`}
                </span>
              </div>
            </div>

            <!-- Bucket 3: Fixed EMIs Commitment -->
            <div class="allocation-bucket-item">
              <div class="bucket-top">
                <div class="bucket-label-wrap">
                  <span class="bucket-dot" style="background-color: #6366f1;"></span>
                  <span class="bucket-name">Fixed Loan EMIs</span>
                </div>
                <span class="bucket-percent font-mono">${(plan?.emis || []).length} mandate${(plan?.emis || []).length === 1 ? '' : 's'}</span>
              </div>
              <div class="bucket-progress-bar">
                <div class="bucket-progress-fill" style="width: ${emiPercent}%; background: linear-gradient(90deg, #818cf8, #6366f1);"></div>
              </div>
              <div class="bucket-figures">
                <span class="figure-main font-mono">${window.AppUtils.formatCurrency(plannedEmis)}</span>
                <span class="figure-hint text-secondary font-mono">${emiSpent > 0 ? `Debited: ${window.AppUtils.formatCurrency(emiSpent)}` : 'Mandates Active'}</span>
              </div>
            </div>

            <!-- Bucket 4: Investments & Wealth -->
            <div class="allocation-bucket-item">
              <div class="bucket-top">
                <div class="bucket-label-wrap">
                  <span class="bucket-dot" style="background-color: #8b5cf6;"></span>
                  <span class="bucket-name">Investments & Wealth (SIPs/RD)</span>
                </div>
                <span class="bucket-percent font-mono">${(plan?.investments || []).length} plan${(plan?.investments || []).length === 1 ? '' : 's'}</span>
              </div>
              <div class="bucket-progress-bar">
                <div class="bucket-progress-fill" style="width: ${plannedInvestments > 0 ? 100 : 0}%; background: linear-gradient(90deg, #c084fc, #8b5cf6);"></div>
              </div>
              <div class="bucket-figures">
                <span class="figure-main font-mono">${window.AppUtils.formatCurrency(plannedInvestments)}</span>
                <span class="figure-hint text-primary">Monthly wealth building</span>
              </div>
            </div>

            <!-- Bucket 5: Liquid Savings & Surplus -->
            <div class="allocation-bucket-item">
              <div class="bucket-top">
                <div class="bucket-label-wrap">
                  <span class="bucket-dot" style="background-color: #10b981;"></span>
                  <span class="bucket-name">Net Liquid Savings</span>
                </div>
                <span class="bucket-percent font-mono text-success">${savingsRate}% rate</span>
              </div>
              <div class="bucket-progress-bar">
                <div class="bucket-progress-fill" style="width: ${Math.max(0, Math.min(savingsRate, 100))}%; background: linear-gradient(90deg, #34d399, #10b981);"></div>
              </div>
              <div class="bucket-figures">
                <span class="figure-main font-mono" style="color: ${totalSavings >= 0 ? '#10b981' : '#f43f5e'};">${window.AppUtils.formatCurrency(totalSavings)}</span>
                <span class="figure-hint ${totalSavings >= 0 ? 'text-success' : 'text-danger'}">${totalSavings >= 0 ? 'Retained in bank' : 'Deficit Alert'}</span>
              </div>
            </div>
          </div>

          <!-- Ratio Progress Bar inside Allocation Card -->
          <div style="margin-top: 1.25rem; padding-top: 1.25rem; border-top: 1px dashed var(--border-light);">
            <div class="ratio-bar-header" style="margin-bottom: 0.65rem;">
              <span style="font-size: 0.85rem; font-weight: 600; color: var(--text-secondary);">
                Income Allocation Ratio: Expenses (${expensePercent}%) + Wealth Investments (${investmentPercent}%) + Savings (${savingsPercent}%)
              </span>
              <span class="badge ${isSurplus ? 'badge-success' : 'badge-danger'}">
                ${isSurplus ? '● Budget Balanced' : '● Deficit Alert'}
              </span>
            </div>
            <div class="ratio-progress-bar" style="margin-bottom: 0.5rem;">
              <div class="ratio-segment expense-seg" style="width: ${expensePercent}%;" title="Expenses: ${expensePercent}%"></div>
              <div class="ratio-segment inv-seg" style="width: ${investmentPercent}%;" title="Investments: ${investmentPercent}%"></div>
              <div class="ratio-segment savings-seg" style="width: ${savingsPercent}%;" title="Savings: ${savingsPercent}%"></div>
            </div>
            <div class="ratio-legend">
              <div class="ratio-legend-item">
                <span class="dot" style="background-color: #f43f5e;"></span>
                <span>Expenses: <strong>${window.AppUtils.formatCurrency(totalExpenses)}</strong></span>
              </div>
              <div class="ratio-legend-item">
                <span class="dot" style="background-color: #8b5cf6;"></span>
                <span>Investments: <strong>${window.AppUtils.formatCurrency(activeInvestments)}</strong></span>
              </div>
              <div class="ratio-legend-item">
                <span class="dot" style="background-color: #10b981;"></span>
                <span>Net Savings: <strong>${window.AppUtils.formatCurrency(totalSavings)}</strong></span>
              </div>
            </div>
          </div>
        </section>

        <!-- 3B. FLEXIBLE SPENDING & WISH GOALS POOL CARD -->
        <section class="card flexible-pool-card">
          <div class="flexible-pool-header">
            <div class="pool-title-group">
              <div class="pool-badge-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <path d="M20 12V8H6a2 2 0 0 1-2-2c0-1.1.9-2 2-2h12v4"></path>
                  <path d="M4 6v12c0 1.1.9 2 2 2h14v-4"></path>
                  <circle cx="18" cy="12" r="2"></circle>
                </svg>
              </div>
              <div>
                <h3 class="card-title font-bold">Flexible Spending & Wish Goals Pool</h3>
                <p class="card-subtitle">Combined discretionary pool: Pocket Money (${window.AppUtils.formatCurrency(plannedPocket)}) + Wish Goals (${window.AppUtils.formatCurrency(plannedWishes)})</p>
              </div>
            </div>
            <div class="pool-header-badges">
              <span class="badge ${isFlexibleOver ? 'badge-danger' : 'badge-primary'} font-mono font-bold" style="font-size: 0.85rem; padding: 0.35rem 0.85rem;">
                Total Pool: ${window.AppUtils.formatCurrency(plannedFlexible)}
              </span>
            </div>
          </div>

          <!-- 3 KPI Metric Tiles -->
          <div class="pool-kpi-grid">
            <!-- KPI 1: Total Flexible Budget -->
            <div class="pool-kpi-tile budget-tile">
              <div class="kpi-top">
                <span class="kpi-label">Total Flexible Budget</span>
                <span class="kpi-tag font-mono">100% Pool</span>
              </div>
              <div class="kpi-value font-mono font-bold text-primary">${window.AppUtils.formatCurrency(plannedFlexible)}</div>
              <div class="kpi-breakdown">
                <span>Pocket: <strong>${window.AppUtils.formatCurrency(plannedPocket)}</strong></span>
                <span class="divider">•</span>
                <span>Wish: <strong>${window.AppUtils.formatCurrency(plannedWishes)}</strong></span>
              </div>
            </div>

            <!-- KPI 2: Total Spent -->
            <div class="pool-kpi-tile spent-tile">
              <div class="kpi-top">
                <span class="kpi-label">Combined Spent</span>
                <span class="kpi-tag font-mono ${isFlexibleOver ? 'text-danger font-bold' : ''}">${flexiblePercent}% spent</span>
              </div>
              <div class="kpi-value font-mono font-bold ${isFlexibleOver ? 'text-danger' : 'text-amber'}">${window.AppUtils.formatCurrency(flexibleSpent)}</div>
              <div class="kpi-breakdown">
                <span>Pocket: <strong>${window.AppUtils.formatCurrency(pocketSpent)}</strong></span>
                <span class="divider">•</span>
                <span>Wish: <strong>${window.AppUtils.formatCurrency(wishSpent)}</strong></span>
              </div>
            </div>

            <!-- KPI 3: Total Unallocated / Left -->
            <div class="pool-kpi-tile remaining-tile">
              <div class="kpi-top">
                <span class="kpi-label">Unallocated / Left to Spend</span>
                <span class="kpi-tag font-mono text-success font-bold">${flexibleUnallocatedPercent}% left</span>
              </div>
              <div class="kpi-value font-mono font-bold ${isFlexibleOver ? 'text-danger' : 'text-success'}">
                ${isFlexibleOver ? `- ${window.AppUtils.formatCurrency(flexibleSpent - plannedFlexible)}` : window.AppUtils.formatCurrency(remainingFlexible)}
              </div>
              <div class="kpi-breakdown">
                <span>Pocket: <strong>${window.AppUtils.formatCurrency(remainingPocket)}</strong></span>
                <span class="divider">•</span>
                <span>Wish: <strong>${window.AppUtils.formatCurrency(remainingWish)}</strong></span>
              </div>
            </div>
          </div>

          <!-- Visual Segmented Pool Progress Bar -->
          <div class="pool-bar-container">
            <div class="pool-bar-header">
              <span class="pool-bar-title">Pool Distribution: Spent vs Unallocated</span>
              <span class="pool-bar-status ${isFlexibleOver ? 'text-danger font-bold' : 'text-success'} font-mono">
                ${isFlexibleOver ? `Deficit Alert: Over by ${window.AppUtils.formatCurrency(flexibleSpent - plannedFlexible)}` : `${window.AppUtils.formatCurrency(remainingFlexible)} Unallocated Balance`}
              </span>
            </div>
            <div class="pool-segmented-bar">
              <div class="pool-bar-seg seg-pocket-spent" style="width: ${poolPocketSpentPct}%;" title="Pocket Spent: ${window.AppUtils.formatCurrency(pocketSpent)} (${poolPocketSpentPct}%)"></div>
              <div class="pool-bar-seg seg-wish-spent" style="width: ${poolWishSpentPct}%;" title="Wish Spent: ${window.AppUtils.formatCurrency(wishSpent)} (${poolWishSpentPct}%)"></div>
              <div class="pool-bar-seg seg-unallocated" style="width: ${poolUnallocatedPct}%;" title="Unallocated: ${window.AppUtils.formatCurrency(remainingFlexible)} (${poolUnallocatedPct}%)"></div>
            </div>
            <div class="pool-legend-row">
              <div class="pool-legend-item">
                <span class="dot" style="background-color: #10b981;"></span>
                <span>Pocket Spent: <strong>${window.AppUtils.formatCurrency(pocketSpent)}</strong> <small class="text-muted font-mono">(${poolPocketSpentPct}%)</small></span>
              </div>
              <div class="pool-legend-item">
                <span class="dot" style="background-color: #8b5cf6;"></span>
                <span>Wish Spent: <strong>${window.AppUtils.formatCurrency(wishSpent)}</strong> <small class="text-muted font-mono">(${poolWishSpentPct}%)</small></span>
              </div>
              <div class="pool-legend-item">
                <span class="dot" style="background-color: #3b82f6;"></span>
                <span>Unallocated Pool: <strong>${window.AppUtils.formatCurrency(remainingFlexible)}</strong> <small class="text-muted font-mono">(${poolUnallocatedPct}%)</small></span>
              </div>
            </div>
          </div>

          <!-- Dual Detailed Sub-Cards (Pocket vs Wish) -->
          <div class="pool-sub-grid">
            <!-- Sub-Card 1: Pocket Money Allowance -->
            <div class="pool-sub-card pocket-card">
              <div class="sub-card-top">
                <div class="sub-card-title-wrap">
                  <span class="sub-dot dot-pocket"></span>
                  <div>
                    <h4 class="sub-card-title">Pocket Money Allowance</h4>
                    <p class="sub-card-subtitle">Daily cash, food, travel & personal essentials</p>
                  </div>
                </div>
                <span class="badge ${isPocketOver ? 'badge-danger' : 'badge-success'} font-mono">${pocketPercent}% used</span>
              </div>

              <div class="sub-card-stats-grid">
                <div class="sub-stat-box">
                  <span class="sub-stat-label">Budget</span>
                  <span class="sub-stat-val font-mono">${window.AppUtils.formatCurrency(plannedPocket)}</span>
                </div>
                <div class="sub-stat-box">
                  <span class="sub-stat-label">Spent</span>
                  <span class="sub-stat-val font-mono ${isPocketOver ? 'text-danger font-bold' : ''}">${window.AppUtils.formatCurrency(pocketSpent)}</span>
                </div>
                <div class="sub-stat-box highlight">
                  <span class="sub-stat-label">Unallocated</span>
                  <span class="sub-stat-val font-mono ${isPocketOver ? 'text-danger font-bold' : 'text-success font-bold'}">${window.AppUtils.formatCurrency(remainingPocket)}</span>
                </div>
              </div>

              <div class="sub-progress-bar">
                <div class="sub-progress-fill" style="width: ${pocketPercent}%; background: ${isPocketOver ? '#f43f5e' : '#10b981'};"></div>
              </div>

              <div class="sub-card-footer">
                <span class="text-muted">Status:</span>
                <span class="${isPocketOver ? 'text-danger font-semibold' : 'text-success font-medium'} font-mono">
                  ${isPocketOver ? `Over by ${window.AppUtils.formatCurrency(pocketSpent - plannedPocket)}` : `${window.AppUtils.formatCurrency(remainingPocket)} remaining to spend`}
                </span>
              </div>
            </div>

            <!-- Sub-Card 2: Wish & Lifestyle Goals -->
            <div class="pool-sub-card wish-card">
              <div class="sub-card-top">
                <div class="sub-card-title-wrap">
                  <span class="sub-dot dot-wish"></span>
                  <div>
                    <h4 class="sub-card-title">Wish & Lifestyle Goals</h4>
                    <p class="sub-card-subtitle">${wishCount} goal item${wishCount === 1 ? '' : 's'} (Amazon, Flipkart, gadgets, wishlist)</p>
                  </div>
                </div>
                <span class="badge ${isWishOver ? 'badge-danger' : 'badge-purple'} font-mono">${wishPercent}% used</span>
              </div>

              <div class="sub-card-stats-grid">
                <div class="sub-stat-box">
                  <span class="sub-stat-label">Budget</span>
                  <span class="sub-stat-val font-mono">${window.AppUtils.formatCurrency(plannedWishes)}</span>
                </div>
                <div class="sub-stat-box">
                  <span class="sub-stat-label">Spent</span>
                  <span class="sub-stat-val font-mono ${isWishOver ? 'text-danger font-bold' : ''}">${window.AppUtils.formatCurrency(wishSpent)}</span>
                </div>
                <div class="sub-stat-box highlight">
                  <span class="sub-stat-label">Unallocated</span>
                  <span class="sub-stat-val font-mono ${isWishOver ? 'text-danger font-bold' : 'text-secondary font-bold'}">${window.AppUtils.formatCurrency(remainingWish)}</span>
                </div>
              </div>

              <div class="sub-progress-bar">
                <div class="sub-progress-fill" style="width: ${wishPercent}%; background: ${isWishOver ? '#f43f5e' : '#8b5cf6'};"></div>
              </div>

              <div class="sub-card-footer">
                <span class="text-muted">Status:</span>
                <span class="${isWishOver ? 'text-danger font-semibold' : 'text-secondary font-medium'} font-mono">
                  ${isWishOver ? `Over by ${window.AppUtils.formatCurrency(wishSpent - plannedWishes)}` : `${window.AppUtils.formatCurrency(remainingWish)} unallocated for goals`}
                </span>
              </div>
            </div>
          </div>
        </section>

        <!-- 3B. EXPENSE PLAN SPENDING RATIO (POCKET MONEY VS WISH VS EMI) -->
        <section class="card spending-ratio-card">
          <div class="ratio-card-header">
            <div class="allocation-card-title-group">
              <div class="allocation-badge-icon" style="background: linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(139, 92, 246, 0.15) 100%); color: #059669;">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <path d="M21.21 15.89A10 10 0 1 1 8 2.83"></path>
                  <path d="M22 12A10 10 0 0 0 12 2v10z"></path>
                </svg>
              </div>
              <div>
                <h3 class="card-title font-bold">Expense Plan Spending Ratio</h3>
                <p class="card-subtitle">Real-time spend breakdown: Pocket Money vs Wish vs Fixed EMIs (${currentMonthName} ${this.selectedYear})</p>
              </div>
            </div>
            <div class="ratio-total-badge">
              <span class="badge badge-primary font-mono font-bold" style="font-size: 0.85rem; padding: 0.35rem 0.85rem;">
                Total Tracked Spend: ${window.AppUtils.formatCurrency(totalTrackedExpenses)}
              </span>
            </div>
          </div>

          <!-- Multi-Segment Spending Ratio Bar -->
          <div class="spending-ratio-bar-wrapper">
            <div class="spending-ratio-progress-bar">
              <div class="ratio-segment ratio-pocket" style="width: ${pocketRatio}%;" title="Pocket Money: ${pocketRatio}% (${window.AppUtils.formatCurrency(pocketSpent)})"></div>
              <div class="ratio-segment ratio-wish" style="width: ${wishRatio}%;" title="Wish: ${wishRatio}% (${window.AppUtils.formatCurrency(wishSpent)})"></div>
              <div class="ratio-segment ratio-emi" style="width: ${emiRatio}%;" title="Fixed EMIs: ${emiRatio}% (${window.AppUtils.formatCurrency(emiSpent)})"></div>
              ${invRatio > 0 ? `<div class="ratio-segment ratio-inv" style="width: ${invRatio}%;" title="Investments: ${invRatio}% (${window.AppUtils.formatCurrency(investmentSpent)})"></div>` : ''}
            </div>
          </div>

          <!-- 3 Breakdown Columns -->
          <div class="ratio-breakdown-grid">
            <!-- Column 1: Pocket Money -->
            <div class="ratio-breakdown-col pocket-col">
              <div class="col-header">
                <div class="col-pill pocket-pill">
                  <span class="col-dot pocket-dot"></span>
                  <span class="col-title font-semibold">Pocket Money</span>
                </div>
                <span class="col-ratio font-mono font-bold text-success">${pocketRatio}%</span>
              </div>
              <div class="col-amount font-mono">${window.AppUtils.formatCurrency(pocketSpent)}</div>
              <div class="col-budget-bar">
                <div class="col-budget-fill" style="width: ${pocketPercent}%; background: ${isPocketOver ? '#f43f5e' : '#10b981'};"></div>
              </div>
              <div class="col-footer">
                <span>Plan: ${window.AppUtils.formatCurrency(plannedPocket)}</span>
                <span class="${isPocketOver ? 'text-danger font-semibold' : 'text-success'}">
                  ${isPocketOver ? `Over by ${window.AppUtils.formatCurrency(pocketSpent - plannedPocket)}` : `${window.AppUtils.formatCurrency(remainingPocket)} left`}
                </span>
              </div>
              <div class="col-tags">
                <span>Food & Swiggy</span><span>Petrol & Travel</span><span>Apna Mart</span><span>Person UPI</span>
              </div>
            </div>

            <!-- Column 2: Wish Expenses -->
            <div class="ratio-breakdown-col wish-col">
              <div class="col-header">
                <div class="col-pill wish-pill">
                  <span class="col-dot wish-dot"></span>
                  <span class="col-title font-semibold">Wish & Lifestyle</span>
                </div>
                <span class="col-ratio font-mono font-bold" style="color: #8b5cf6;">${wishRatio}%</span>
              </div>
              <div class="col-amount font-mono">${window.AppUtils.formatCurrency(wishSpent)}</div>
              <div class="col-budget-bar">
                <div class="col-budget-fill" style="width: ${wishPercent}%; background: ${isWishOver ? '#f43f5e' : '#8b5cf6'};"></div>
              </div>
              <div class="col-footer">
                <span>Plan: ${window.AppUtils.formatCurrency(plannedWishes)}</span>
                <span class="${isWishOver ? 'text-danger font-semibold' : 'text-secondary'}">
                  ${isWishOver ? `Over by ${window.AppUtils.formatCurrency(wishSpent - plannedWishes)}` : `${window.AppUtils.formatCurrency(remainingWish)} left`}
                </span>
              </div>
              <div class="col-tags">
                <span>Amazon</span><span>Flipkart</span><span>Movies (BMS/District)</span><span>E-Commerce</span>
              </div>
            </div>

            <!-- Column 3: Fixed EMIs -->
            <div class="ratio-breakdown-col emi-col">
              <div class="col-header">
                <div class="col-pill emi-pill">
                  <span class="col-dot emi-dot"></span>
                  <span class="col-title font-semibold">Fixed Loan EMIs</span>
                </div>
                <span class="col-ratio font-mono font-bold" style="color: #6366f1;">${emiRatio}%</span>
              </div>
              <div class="col-amount font-mono">${window.AppUtils.formatCurrency(emiSpent)}</div>
              <div class="col-budget-bar">
                <div class="col-budget-fill" style="width: ${emiPercent}%; background: #6366f1;"></div>
              </div>
              <div class="col-footer">
                <span>Plan: ${window.AppUtils.formatCurrency(plannedEmis)}</span>
                <span class="text-secondary font-mono">${(plan?.emis || []).length} active mandate${(plan?.emis || []).length === 1 ? '' : 's'}</span>
              </div>
              <div class="col-tags">
                <span>Auto-Mandates</span><span>Home/Personal Loan</span><span>Scheduled</span>
              </div>
            </div>
          </div>
        </section>

        <!-- 4. VISUAL CHARTS SECTION (MONTH-WISE & YEAR-WISE COMPARISONS) -->
        <section class="charts-grid">
          <!-- CHART 1: 12-Month vs Multi-Year Expense Trends -->
          <div class="card chart-card">
            <div class="chart-card-header">
              <div>
                <h3 class="card-title" id="trend-chart-title">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                    <line x1="18" y1="20" x2="18" y2="10"></line>
                    <line x1="12" y1="20" x2="12" y2="4"></line>
                    <line x1="6" y1="20" x2="6" y2="14"></line>
                  </svg>
                  <span>${this.trendsViewMode === 'monthly' ? `12-Month Expense Trends (${this.selectedYear})` : 'Multi-Year Expense Comparison'}</span>
                </h3>
                <p class="card-subtitle" id="trend-chart-subtitle">${this.trendsViewMode === 'monthly' ? 'Monthly expense aggregate from MongoDB' : 'Year-over-year expense totals'}</p>
              </div>

              <div class="flex items-center gap-2 flex-wrap">
                <span class="badge badge-primary font-mono" id="yearly-total-badge">
                  Yearly: ₹0
                </span>

                <!-- Period Pill Switcher for Chart 1: Month-wise vs Year-wise -->
                <div class="chart-period-tabs">
                  <button type="button" class="tab-pill ${this.trendsViewMode === 'monthly' ? 'active' : ''}" data-trend-mode="monthly">12 Months</button>
                  <button type="button" class="tab-pill ${this.trendsViewMode === 'yearly' ? 'active' : ''}" data-trend-mode="yearly">Multi-Year</button>
                </div>
              </div>
            </div>

            <div class="chart-canvas-area" id="monthly-trend-chart-container">
              <!-- Rendered by window.AppCharts.renderMonthlyBarChart or renderYearlyBarChart -->
            </div>
          </div>

          <!-- CHART 2: 12-Month vs Multi-Year Savings Trends -->
          <div class="card chart-card savings-chart-card">
            <div class="chart-card-header">
              <div>
                <h3 class="card-title text-success" id="savings-chart-title">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                  </svg>
                  <span>${this.savingsTrendsViewMode === 'monthly' ? `12-Month Savings Trends (${this.selectedYear})` : 'Multi-Year Savings Comparison'}</span>
                </h3>
                <p class="card-subtitle" id="savings-chart-subtitle">${this.savingsTrendsViewMode === 'monthly' ? 'Net monthly liquid surplus & savings rate' : 'Year-over-year net retained surplus'}</p>
              </div>

              <div class="flex items-center gap-2 flex-wrap">
                <span class="badge badge-success font-mono" id="savings-yearly-badge">
                  Net Saved: ₹0
                </span>

                <!-- Period Pill Switcher for Chart 2: Savings 12 Months vs Multi-Year -->
                <div class="chart-period-tabs">
                  <button type="button" class="tab-pill ${this.savingsTrendsViewMode === 'monthly' ? 'active' : ''}" data-savings-mode="monthly">12 Months</button>
                  <button type="button" class="tab-pill ${this.savingsTrendsViewMode === 'yearly' ? 'active' : ''}" data-savings-mode="yearly">Multi-Year</button>
                </div>
              </div>
            </div>

            <div class="chart-canvas-area" id="monthly-savings-chart-container">
              <!-- Rendered by window.AppCharts.renderSavingsBarChart or renderYearlySavingsBarChart -->
            </div>
          </div>

          <!-- CHART 3: Category Breakdown Donut -->
          <div class="card chart-card category-breakdown-card">
            <div class="chart-card-header">
              <div>
                <h3 class="card-title">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                    <circle cx="12" cy="12" r="10"></circle>
                    <path d="M12 2a10 10 0 0 1 10 10h-10z"></path>
                  </svg>
                  Spending by Category
                </h3>
                <p class="card-subtitle">Breakdown distribution & percentage shares</p>
              </div>

              <!-- Period Pill Switcher -->
              <div class="chart-period-tabs">
                <button type="button" class="tab-pill ${this.categoryPeriod === 'month' ? 'active' : ''}" data-cat-period="month">Month</button>
                <button type="button" class="tab-pill ${this.categoryPeriod === 'year' ? 'active' : ''}" data-cat-period="year">Year</button>
              </div>
            </div>

            <div class="chart-canvas-area" id="category-donut-chart-container">
              <!-- Rendered by window.AppCharts.renderCategoryDonutChart -->
            </div>
          </div>
        </section>

        <!-- 5. MAIN CONTENT: QUICK ADD EXPENSE FORM + CLOUD TRANSACTIONS -->
        <div class="dashboard-layout-grid">
          <!-- QUICK ADD EXPENSE: AI SCREENSHOT OR MANUAL ENTRY -->
          <div class="card" id="add-expense-card">
            <div class="card-header flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 class="card-title text-primary">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
                  </svg>
                  Quick Add Expense
                </h3>
                <p class="card-subtitle">AI screenshot upload or manual entry to MongoDB</p>
              </div>

              <!-- Mode Switcher Tabs -->
              <div class="expense-entry-tabs">
                <button type="button" class="entry-tab-btn ${this.activeEntryTab === 'upload' ? 'active' : ''}" id="tab-quick-upload" data-tab="upload" title="Upload screenshot from GPay, PhonePe, Paytm or bill">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                    <circle cx="8.5" cy="8.5" r="1.5"></circle>
                    <polyline points="21 15 16 10 5 21"></polyline>
                  </svg>
                  <span>AI Screenshot</span>
                </button>
                <button type="button" class="entry-tab-btn ${this.activeEntryTab === 'manual' ? 'active' : ''}" id="tab-manual-entry" data-tab="manual" title="Fill expense details manually">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                    <path d="M12 5v14M5 12h14"></path>
                  </svg>
                  <span>Manual Form</span>
                </button>
              </div>
            </div>

            <!-- PANEL 1: AI SCREENSHOT QUICK UPLOAD -->
            <div id="panel-screenshot-upload" class="expense-panel ${this.activeEntryTab === 'upload' ? '' : 'hidden'}">
              <!-- 5-SECOND SUCCESS NOTIFICATION BANNER -->
              <div class="upload-success-toast hidden" id="upload-success-toast">
                <div class="success-toast-content">
                  <div class="success-icon-mini">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                      <polyline points="20 6 9 17 4 12"></polyline>
                    </svg>
                  </div>
                  <div class="success-toast-text">
                    <strong id="success-toast-title">Expense Added Successfully!</strong>
                    <span id="success-toast-details">Added to MongoDB</span>
                  </div>
                </div>
                <span class="success-toast-badge" id="success-toast-badge">5s</span>
              </div>

              <div class="screenshot-dropzone" id="screenshot-dropzone">
                <input
                  type="file"
                  id="screenshot-file-input"
                  accept="image/png, image/jpeg, image/jpg, image/webp"
                  style="display: none;"
                />

                <!-- IDLE STATE: Upload Button & Drag-and-Drop Area -->
                <div class="dropzone-idle ${this.selectedScreenshotFile || this.isAnalyzingScreenshot ? 'hidden' : ''}" id="dropzone-idle">
                  <div class="dropzone-icon">
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <rect x="3" y="3" width="18" height="18" rx="3" ry="3"></rect>
                      <circle cx="8.5" cy="8.5" r="1.5"></circle>
                      <polyline points="21 15 16 10 5 21"></polyline>
                    </svg>
                  </div>
                  <div class="dropzone-text">
                    <div class="dropzone-title">Upload Payment Screenshot</div>
                    <div class="dropzone-subtitle">Drop GPay, PhonePe, Paytm, or bill receipt image here, or tap to choose</div>
                  </div>
                  <button type="button" class="btn btn-secondary btn-sm" id="btn-select-file">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                      <polyline points="17 8 12 3 7 8"></polyline>
                      <line x1="12" y1="3" x2="12" y2="15"></line>
                    </svg>
                    <span id="btn-select-file-text">${this._hasUploadedBefore ? 'Upload Another Screenshot' : 'Choose Screenshot'}</span>
                  </button>
                  <div class="dropzone-hint">Supports PNG, JPG, WEBP up to 10MB • Auto-extracted via Gemini Vision</div>
                </div>

                <!-- PREVIEW STATE: File chosen, displays image & info with action button -->
                <div class="dropzone-preview ${this.selectedScreenshotFile && !this.isAnalyzingScreenshot ? '' : 'hidden'}" id="dropzone-preview">
                  <div class="preview-card">
                    <div class="preview-img-wrap">
                      <img id="preview-image" src="${this.previewDataUrl || ''}" alt="Payment Screenshot Preview" />
                    </div>
                    <div class="preview-meta">
                      <div class="preview-filename font-semibold" id="preview-filename">${this.selectedScreenshotFile ? window.AppUtils.escapeHtml(this.selectedScreenshotFile.name) : ''}</div>
                      <div class="preview-filesize font-mono text-muted" id="preview-filesize">${this.selectedScreenshotFile ? (this.selectedScreenshotFile.size / 1024).toFixed(1) + ' KB' : ''}</div>
                      <div class="preview-ready-pill badge badge-primary">Ready to scan & store</div>
                    </div>
                    <button type="button" class="btn-icon delete-btn" id="btn-remove-preview" title="Remove image">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                      </svg>
                    </button>
                  </div>

                  <!-- ACTION BUTTON TO STORE BY API CALL -->
                  <button type="button" class="btn btn-primary" id="btn-extract-store-expense" style="width: 100%; justify-content: center; margin-top: 1rem;">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
                    </svg>
                    <span>Extract & Store Expense via AI</span>
                  </button>
                </div>

                <!-- LOADING STATE: While Gemini Vision AI is analyzing and saving to DB -->
                <div class="dropzone-loading ${this.isAnalyzingScreenshot ? '' : 'hidden'}" id="dropzone-loading">
                  <div class="spinner" style="width: 38px; height: 38px;"></div>
                  <div class="loading-title">Analyzing Screenshot with Gemini AI...</div>
                  <div class="loading-subtitle">Extracting merchant, amount, category, and payment method...</div>
                </div>
              </div>
            </div>

            <!-- PANEL 2: MANUAL FORM -->
            <div id="panel-manual-entry" class="expense-panel ${this.activeEntryTab === 'manual' ? '' : 'hidden'}">
              <form id="dashboard-expense-form">
                <div class="form-group">
                  <label class="form-label" for="expense-title">Expense Title / Description *</label>
                  <input
                    type="text"
                    id="expense-title"
                    name="title"
                    class="form-input"
                    placeholder="e.g. Swiggy Dinner, Amazon Shoes, Wifi Bill"
                    required
                  />
                </div>

                <div class="grid-cols-2">
                  <div class="form-group">
                    <label class="form-label" for="expense-amount">Amount (₹) *</label>
                    <div class="input-affix-wrapper">
                      <span class="affix-prefix">₹</span>
                      <input
                        type="number"
                        id="expense-amount"
                        name="amount"
                        class="form-input font-mono font-semibold"
                        placeholder="0.00"
                        min="0.01"
                        step="any"
                        required
                      />
                    </div>
                  </div>

                  <div class="form-group">
                    <label class="form-label" for="expense-category">Category *</label>
                    <select id="expense-category" name="category" class="form-select">
                      <option value="Groceries">Groceries & Daily Essentials (Apna Mart, DMart, Blinkit)</option>
                      <option value="Food & Dining">Food & Dining (Swiggy, Zomato, Cafe)</option>
                      <option value="Entertainment">Entertainment & OTT (BookMyShow, Movies, Netflix)</option>
                      <option value="Wish Shopping">Wishlist & Goal Purchase (Electronics, Gadgets, Wish Items)</option>
                      <option value="Shopping">Shopping & Lifestyle (Amazon, Flipkart, Myntra)</option>
                      <option value="Bills & Utilities">Bills & Utilities (Electricity, Wi-Fi, Recharge)</option>
                      <option value="Transport">Transport & Fuel (Uber, Ola, Petrol, Metro)</option>
                      <option value="Health">Health & Medical (Pharmacy, Clinic, Doctor)</option>
                      <option value="Education">Education & Learning (Courses, Books, Tuition)</option>
                      <option value="Personal">Personal / P2P Transfer (Friends, Family)</option>
                      <option value="Others">Others</option>
                    </select>
                  </div>
                </div>

                <div class="grid-cols-2">
                  <div class="form-group">
                    <label class="form-label" for="expense-payment">Payment Method *</label>
                    <select id="expense-payment" name="paymentMethod" class="form-select">
                      <option value="UPI">UPI (GPay / PhonePe / Paytm)</option>
                      <option value="Cash">Cash</option>
                      <option value="Credit Card">Credit Card</option>
                      <option value="Debit Card">Debit Card</option>
                      <option value="Net Banking">Net Banking</option>
                      <option value="Others">Others</option>
                    </select>
                  </div>

                  <div class="form-group">
                    <label class="form-label" for="expense-type">Expense Type *</label>
                    <select id="expense-type" name="type" class="form-select font-semibold">
                      <option value="Pocket Money" selected>👜 Pocket Money (Food, Petrol, Personal, Grocery)</option>
                      <option value="Wish">✨ Wish (Shopping, Movies, Lifestyle)</option>
                    </select>
                  </div>
                </div>

                <div class="grid-cols-2">
                  <div class="form-group">
                    <label class="form-label" for="expense-date">Date</label>
                    <input
                      type="date"
                      id="expense-date"
                      name="date"
                      class="form-input"
                      value="${window.AppUtils.getTodayDateString()}"
                    />
                  </div>

                  <div class="form-group">
                    <label class="form-label" for="expense-notes">Notes / Store (Optional)</label>
                    <input
                      type="text"
                      id="expense-notes"
                      name="notes"
                      class="form-input"
                      placeholder="e.g. Flipkart discount deal, dinner with team"
                    />
                  </div>
                </div>

                <button type="submit" class="btn btn-primary" id="btn-submit-expense" style="width: 100%; justify-content: center;">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                    <path d="M12 5v14M5 12h14"></path>
                  </svg>
                  <span>Save Expense & Sync</span>
                </button>
              </form>
            </div>
          </div>

          <!-- RECENT TRANSACTIONS (MOBILE APP CARDS / LIST) -->
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
                  </svg>
                  Recent Transactions
                </h3>
                <p class="card-subtitle">Real-time entries saved to MongoDB</p>
              </div>
              <span class="badge badge-purple" id="expense-count-badge">${this.expensesList.length} Records</span>
            </div>

            <!-- Search & Filters -->
            <div class="expense-filter-bar">
              <input
                type="text"
                id="expense-search-input"
                class="form-input expense-search-input"
                placeholder="Search transactions..."
                value="${window.AppUtils.escapeHtml(this.searchQuery)}"
              />

              <div class="filter-selects-wrap">
                <select id="expense-category-filter" class="form-select filter-select">
                  <option value="all" ${this.filterCategory === 'all' ? 'selected' : ''}>All Categories</option>
                  <option value="Groceries" ${this.filterCategory === 'Groceries' ? 'selected' : ''}>Groceries</option>
                  <option value="Food & Dining" ${this.filterCategory === 'Food & Dining' ? 'selected' : ''}>Food & Dining</option>
                  <option value="Entertainment" ${this.filterCategory === 'Entertainment' ? 'selected' : ''}>Entertainment</option>
                  <option value="Wish Shopping" ${this.filterCategory === 'Wish Shopping' ? 'selected' : ''}>Wishlist Purchases</option>
                  <option value="Shopping" ${this.filterCategory === 'Shopping' ? 'selected' : ''}>Shopping</option>
                  <option value="Bills & Utilities" ${this.filterCategory === 'Bills & Utilities' ? 'selected' : ''}>Bills & Utilities</option>
                  <option value="Transport" ${this.filterCategory === 'Transport' ? 'selected' : ''}>Transport</option>
                  <option value="Health" ${this.filterCategory === 'Health' ? 'selected' : ''}>Health</option>
                  <option value="Education" ${this.filterCategory === 'Education' ? 'selected' : ''}>Education</option>
                  <option value="Personal" ${this.filterCategory === 'Personal' ? 'selected' : ''}>Personal</option>
                  <option value="Others" ${this.filterCategory === 'Others' ? 'selected' : ''}>Others</option>
                </select>

                <select id="expense-type-filter" class="form-select filter-select">
                  <option value="all" ${this.filterType === 'all' ? 'selected' : ''}>All Types</option>
                  <option value="Pocket Money" ${this.filterType === 'Pocket Money' ? 'selected' : ''}>Pocket Money</option>
                  <option value="Wish" ${this.filterType === 'Wish' ? 'selected' : ''}>Wish</option>
                  <option value="EMI" ${this.filterType === 'EMI' ? 'selected' : ''}>EMI</option>
                  <option value="Investment" ${this.filterType === 'Investment' ? 'selected' : ''}>Investment</option>
                </select>

                <select id="expense-payment-filter" class="form-select filter-select">
                  <option value="all" ${this.filterPaymentMethod === 'all' ? 'selected' : ''}>All Payment</option>
                  <option value="UPI" ${this.filterPaymentMethod === 'UPI' ? 'selected' : ''}>UPI</option>
                  <option value="Cash" ${this.filterPaymentMethod === 'Cash' ? 'selected' : ''}>Cash</option>
                  <option value="Credit Card" ${this.filterPaymentMethod === 'Credit Card' ? 'selected' : ''}>Credit Card</option>
                  <option value="Debit Card" ${this.filterPaymentMethod === 'Debit Card' ? 'selected' : ''}>Debit Card</option>
                  <option value="Net Banking" ${this.filterPaymentMethod === 'Net Banking' ? 'selected' : ''}>Net Banking</option>
                </select>
              </div>
            </div>

            <!-- Transaction Cards List -->
            <div class="transaction-list-container" id="transactions-container">
              ${this.renderTransactionCards(this.expensesList)}
            </div>
          </div>
        </div>

      </div>
    `;

    // Render interactive SVG charts
    this.renderCharts();

    // Bind event handlers
    this.bindEvents();
  },

  /**
   * Render dynamic charts into their containers
   */
  renderCharts() {
    const trendContainer = document.getElementById('monthly-trend-chart-container');
    const donutContainer = document.getElementById('category-donut-chart-container');
    const yearlyBadge = document.getElementById('yearly-total-badge');

    // 1. Monthly Trends or Multi-Year Bar Chart (Expenses)
    if (trendContainer && window.AppCharts) {
      if (this.trendsViewMode === 'monthly') {
        window.AppCharts.renderMonthlyBarChart(trendContainer, this.monthlyTrendsData, this.selectedMonth);

        const yearlySum = (this.monthlyTrendsData || []).reduce((acc, m) => acc + (Number(m.totalAmount) || 0), 0);
        if (yearlyBadge) {
          yearlyBadge.textContent = `Yearly: ${window.AppUtils.formatCurrency(yearlySum)}`;
        }
      } else {
        window.AppCharts.renderYearlyBarChart(trendContainer, this.yearlyTrendsData, this.selectedYear);

        const multiYearSum = (this.yearlyTrendsData || []).reduce((acc, y) => acc + (Number(y.totalAmount) || 0), 0);
        if (yearlyBadge) {
          yearlyBadge.textContent = `Total: ${window.AppUtils.formatCurrency(multiYearSum)}`;
        }
      }
    }

    // 2. Savings Trends or Multi-Year Bar Chart (Net Savings)
    const savingsContainer = document.getElementById('monthly-savings-chart-container');
    const savingsBadge = document.getElementById('savings-yearly-badge');
    if (savingsContainer && window.AppCharts) {
      if (this.savingsTrendsViewMode === 'monthly') {
        window.AppCharts.renderSavingsBarChart(savingsContainer, this.monthlySavingsData, this.selectedMonth);

        const yearlyNetSaved = (this.monthlySavingsData || [])
          .filter(m => !m.isBeforeCreation)
          .reduce((acc, m) => acc + (Number(m.savings) || 0), 0);
        if (savingsBadge) {
          const isSurplus = yearlyNetSaved >= 0;
          savingsBadge.textContent = `${isSurplus ? 'Net Saved' : 'Deficit'}: ${window.AppUtils.formatCurrency(Math.abs(yearlyNetSaved))}`;
          savingsBadge.className = `badge ${isSurplus ? 'badge-success' : 'badge-danger'} font-mono`;
        }
      } else {
        window.AppCharts.renderYearlySavingsBarChart(savingsContainer, this.yearlySavingsData, this.selectedYear);

        const multiYearSaved = (this.yearlySavingsData || []).reduce((acc, y) => acc + (Number(y.savings) || 0), 0);
        if (savingsBadge) {
          const isSurplus = multiYearSaved >= 0;
          savingsBadge.textContent = `${isSurplus ? 'Total Saved' : 'Total Deficit'}: ${window.AppUtils.formatCurrency(Math.abs(multiYearSaved))}`;
          savingsBadge.className = `badge ${isSurplus ? 'badge-success' : 'badge-danger'} font-mono`;
        }
      }
    }

    // 3. Category Donut Chart
    if (donutContainer && window.AppCharts) {
      const totalExpense = (this.categoryData || []).reduce((acc, c) => acc + (Number(c.totalAmount) || 0), 0);
      window.AppCharts.renderCategoryDonutChart(donutContainer, this.categoryData, totalExpense);
    }
  },

  /**
   * Render Extracted Data Results Card
   * @param {Object} result { title, amount, category, paymentMethod, date }
   */
  renderExtractedDataHtml(result) {
    if (!result) return '';
    const title = result.title || 'Payment';
    const amount = Number(result.amount) || 0;
    const category = result.category || 'Others';
    const paymentMethod = result.paymentMethod || 'UPI';
    const color = window.AppCharts ? window.AppCharts.getCategoryColor(category) : '#6366f1';

    return `
      <div class="success-banner">
        <div class="success-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
        </div>
        <div>
          <div class="success-title">Expense Stored Successfully!</div>
          <div class="success-subtitle">Extracted via Gemini Vision AI and saved to MongoDB</div>
        </div>
      </div>

      <div class="extracted-grid" style="margin-top: 0.75rem;">
        <div class="extracted-item">
          <span class="extracted-label">Merchant / Title</span>
          <span class="extracted-value font-semibold">${window.AppUtils.escapeHtml(title)}</span>
        </div>
        <div class="extracted-item">
          <span class="extracted-label">Amount</span>
          <span class="extracted-value font-mono font-bold" style="color: #f43f5e;">- ${window.AppUtils.formatCurrency(amount)}</span>
        </div>
        <div class="extracted-item">
          <span class="extracted-label">Category</span>
          <span class="extracted-chip" style="background-color: ${color}20; color: ${color}; border: 1px solid ${color}40;">
            ${window.AppUtils.escapeHtml(category)}
          </span>
        </div>
        <div class="extracted-item">
          <span class="extracted-label">Payment Method</span>
          <span class="extracted-chip badge badge-primary">${window.AppUtils.escapeHtml(paymentMethod)}</span>
        </div>
      </div>

      <div class="success-actions flex gap-2" style="margin-top: 1rem;">
        <button type="button" class="btn btn-secondary btn-sm" id="btn-upload-another" style="flex: 1; justify-content: center;">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="17 8 12 3 7 8"></polyline>
            <line x1="12" y1="3" x2="12" y2="15"></line>
          </svg>
          Upload Another Screenshot
        </button>
      </div>
    `;
  },

  /**
   * Render mobile-native transaction cards
   * @param {Array} expenses
   */
  renderTransactionCards(expenses = []) {
    if (!Array.isArray(expenses) || expenses.length === 0) {
      return `
        <div class="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" style="width: 44px; height: 44px; margin-bottom: 0.75rem; color: var(--text-muted);">
            <rect x="2" y="5" width="20" height="14" rx="2"></rect>
            <line x1="2" y1="10" x2="22" y2="10"></line>
          </svg>
          <h4 style="font-size: 1rem; margin-bottom: 0.25rem;">No Expenses Recorded Yet</h4>
          <p style="font-size: 0.85rem; color: var(--text-muted); max-width: 380px; margin-bottom: 1rem;">
            Your transaction collection is empty. Use the quick form to record your first expense and watch your spending charts update live.
          </p>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-inline-add-expense">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            Add New Expense
          </button>
        </div>
      `;
    }

    return `
      <div class="transaction-cards-wrap">
        ${expenses.map(exp => {
          const id = exp._id || exp.id;
          const category = exp.category || 'Others';
          const type = exp.type || 'Pocket Money';
          let typeClass = 'type-pocket';
          let typeIcon = '👜';
          if (type === 'Wish') {
            typeClass = 'type-wish';
            typeIcon = '✨';
          } else if (type === 'EMI') {
            typeClass = 'type-emi';
            typeIcon = '🏦';
          } else if (type === 'Investment') {
            typeClass = 'type-inv';
            typeIcon = '📈';
          }
          const color = window.AppCharts ? window.AppCharts.getCategoryColor(category) : '#6366f1';
          const paymentMethod = exp.paymentMethod || 'UPI';
          const dateStr = window.AppUtils.formatDate(exp.date);

          return `
            <div class="txn-card-item" data-expense-id="${id}">
              <div class="txn-card-left">
                <div class="txn-cat-badge" style="background-color: ${color}20; color: ${color}; border: 1px solid ${color}40;">
                  <span class="txn-cat-dot" style="background-color: ${color};"></span>
                </div>
                <div class="txn-meta">
                  <div class="txn-title">${window.AppUtils.escapeHtml(exp.title)}</div>
                  <div class="txn-submeta">
                    <span class="txn-type-chip ${typeClass}">${typeIcon} ${window.AppUtils.escapeHtml(type)}</span>
                    <span class="txn-category-chip">${window.AppUtils.escapeHtml(category)}</span>
                    <span class="txn-payment-chip">${window.AppUtils.escapeHtml(paymentMethod)}</span>
                    <span class="txn-date">${dateStr}</span>
                  </div>
                  ${exp.notes ? `<div class="txn-note">${window.AppUtils.escapeHtml(exp.notes)}</div>` : ''}
                </div>
              </div>

              <div class="txn-card-right">
                <div class="txn-amount font-mono">- ${window.AppUtils.formatCurrency(exp.amount)}</div>
                <button type="button" class="btn-icon delete-btn btn-delete-expense" data-id="${id}" title="Delete expense" aria-label="Delete">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                  </svg>
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  },

  bindEvents() {
    const container = this.getContainer();
    if (!container) return;

    // 1. Month Navigation
    const btnPrevMonth = document.getElementById('btn-prev-month');
    const btnNextMonth = document.getElementById('btn-next-month');

    if (btnPrevMonth) {
      btnPrevMonth.onclick = async () => {
        if (window.AuthService && !window.AuthService.canGoPreviousMonth(this.selectedYear, this.selectedMonth)) {
          const creationMonthLabel = window.AuthService.getAccountCreationMonthLabel();
          window.Toast.show('Month Restricted', `Your account was created in ${creationMonthLabel}. You cannot view earlier months.`, 'warning');
          return;
        }

        if (this.selectedMonth === 1) {
          this.selectedMonth = 12;
          this.selectedYear -= 1;
        } else {
          this.selectedMonth -= 1;
        }
        await this.loadDashboardData();
      };
    }

    if (btnNextMonth) {
      btnNextMonth.onclick = async () => {
        if (this.selectedMonth === 12) {
          this.selectedMonth = 1;
          this.selectedYear += 1;
        } else {
          this.selectedMonth += 1;
        }
        await this.loadDashboardData();
      };
    }

    // 2. Refresh Button
    const refreshBtn = document.getElementById('btn-refresh-dashboard');
    if (refreshBtn) {
      refreshBtn.onclick = async () => {
        window.Toast.show('Refreshing Live Data...', 'Connecting to MongoDB...', 'info', 1500);
        await this.loadDashboardData();
        window.Toast.show('Synced!', 'Live charts & analytics updated from backend.', 'success');
      };
    }

    // 3. Quick Add Jump Trigger
    const quickAddBtn = document.getElementById('btn-quick-add-trigger');
    const inlineAddBtn = document.getElementById('btn-inline-add-expense');
    const focusAddForm = () => {
      const titleInput = document.getElementById('expense-title');
      if (titleInput) {
        titleInput.focus();
        titleInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    };
    if (quickAddBtn) quickAddBtn.onclick = focusAddForm;
    if (inlineAddBtn) inlineAddBtn.onclick = focusAddForm;

    // 4. Onboarding & Month Plan Config Triggers
    const onboardingBtn = document.getElementById('btn-goto-profile-setup');
    const btnConfigureMonthPlan = document.getElementById('btn-configure-month-plan');

    const openProfileForMonth = async () => {
      if (window.ProfileView) {
        window.ProfileView.selectedYear = this.selectedYear;
        window.ProfileView.selectedMonth = this.selectedMonth;
        const monthStr = `${this.selectedYear}-${String(this.selectedMonth).padStart(2, '0')}`;
        await window.ProfileView.loadMonthPlan(monthStr);
        window.ProfileView.render();
      }
      if (window.AppNavigation) window.AppNavigation.navigate('profile');
    };

    if (onboardingBtn) onboardingBtn.onclick = openProfileForMonth;
    if (btnConfigureMonthPlan) btnConfigureMonthPlan.onclick = openProfileForMonth;

    // 4b. Chart 1 Trend Mode Toggle (12 Months vs Multi-Year)
    const trendPills = container.querySelectorAll('.tab-pill[data-trend-mode]');
    trendPills.forEach(pill => {
      pill.onclick = async () => {
        const mode = pill.getAttribute('data-trend-mode');
        if (mode && mode !== this.trendsViewMode) {
          this.trendsViewMode = mode;

          if (mode === 'yearly' && !this.yearlyTrendsData) {
            window.Toast.show('Loading Multi-Year Data...', 'Aggregating year-over-year expenses...', 'info', 1000);
            const yRes = await window.DashboardService.getExpensesByYear().catch(() => null);
            if (yRes?.success) this.yearlyTrendsData = yRes.data || [];
          }

          // Update chart title & subtitle
          const titleEl = document.getElementById('trend-chart-title');
          const subEl = document.getElementById('trend-chart-subtitle');
          if (titleEl) {
            const span = titleEl.querySelector('span');
            if (span) {
              span.textContent = mode === 'monthly'
                ? `12-Month Expense Trends (${this.selectedYear})`
                : 'Multi-Year Expense Comparison';
            }
          }
          if (subEl) {
            subEl.textContent = mode === 'monthly'
              ? 'Monthly expense aggregate from MongoDB'
              : 'Year-over-year expense totals';
          }

          trendPills.forEach(p => p.classList.toggle('active', p === pill));
          this.renderCharts();
        }
      };
    });

    // 4c. Chart 2 Savings Trend Mode Toggle (12 Months vs Multi-Year)
    const savingsPills = container.querySelectorAll('.tab-pill[data-savings-mode]');
    savingsPills.forEach(pill => {
      pill.onclick = async () => {
        const mode = pill.getAttribute('data-savings-mode');
        if (mode && mode !== this.savingsTrendsViewMode) {
          this.savingsTrendsViewMode = mode;

          if (mode === 'yearly') {
            const ysRes = await window.DashboardService.getSavingsByYear().catch(() => null);
            if (ysRes?.success) this.yearlySavingsData = ysRes.data || [];
          }

          // Update savings chart title & subtitle
          const titleEl = document.getElementById('savings-chart-title');
          const subEl = document.getElementById('savings-chart-subtitle');
          if (titleEl) {
            const span = titleEl.querySelector('span');
            if (span) {
              span.textContent = mode === 'monthly'
                ? `12-Month Savings Trends (${this.selectedYear})`
                : 'Multi-Year Savings Comparison';
            }
          }
          if (subEl) {
            subEl.textContent = mode === 'monthly'
              ? 'Net monthly liquid surplus & savings rate'
              : 'Year-over-year net retained surplus';
          }

          savingsPills.forEach(p => p.classList.toggle('active', p === pill));
          this.renderCharts();
        }
      };
    });

    // 5. Category Period Toggle (Month vs Year)
    const periodPills = container.querySelectorAll('.tab-pill[data-cat-period]');
    periodPills.forEach(pill => {
      pill.onclick = async () => {
        const period = pill.getAttribute('data-cat-period');
        if (period && period !== this.categoryPeriod) {
          this.categoryPeriod = period;
          const res = await window.DashboardService.getCategoryBreakdown(this.categoryPeriod, this.selectedYear, this.selectedMonth);
          if (res?.success) {
            this.categoryData = res.data || [];
            const donutContainer = document.getElementById('category-donut-chart-container');
            const total = (this.categoryData || []).reduce((acc, c) => acc + (Number(c.totalAmount) || 0), 0);
            if (donutContainer && window.AppCharts) {
              window.AppCharts.renderCategoryDonutChart(donutContainer, this.categoryData, total);
            }
          }
          periodPills.forEach(p => p.classList.toggle('active', p === pill));
        }
      };
    });

    // 6. Expense Form Submission (POST /api/expenses)
    const expenseForm = document.getElementById('dashboard-expense-form');
    const catSelect = document.getElementById('expense-category');
    const typeSelect = document.getElementById('expense-type');

    // Auto-sync Expense Type when Category changes (Shopping/Entertainment -> Wish, others -> Pocket Money)
    if (catSelect && typeSelect) {
      catSelect.onchange = () => {
        const val = catSelect.value;
        if (val === 'Shopping' || val === 'Wish Shopping' || val === 'Entertainment') {
          typeSelect.value = 'Wish';
        } else {
          typeSelect.value = 'Pocket Money';
        }
      };
    }

    if (expenseForm) {
      expenseForm.onsubmit = async (e) => {
        e.preventDefault();

        const title = expenseForm.elements['title'].value.trim();
        const rawAmount = parseFloat(expenseForm.elements['amount'].value);
        const amount = Math.round(rawAmount * 100) / 100;
        const category = expenseForm.elements['category'].value;
        const type = expenseForm.elements['type']?.value || ((category === 'Shopping' || category === 'Wish Shopping' || category === 'Entertainment') ? 'Wish' : 'Pocket Money');
        const paymentMethod = expenseForm.elements['paymentMethod'].value;
        const date = expenseForm.elements['date'].value;
        const notes = expenseForm.elements['notes']?.value.trim() || '';

        if (!title || isNaN(amount) || amount <= 0) {
          window.Toast.show('Invalid Amount', 'Please provide an expense title and positive amount.', 'warning');
          return;
        }

        const submitBtn = document.getElementById('btn-submit-expense');
        try {
          if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = `<span>Saving to MongoDB...</span>`;
          }

          const res = await window.ExpenseService.createExpense({
            title,
            amount,
            category,
            type,
            paymentMethod,
            date,
            notes
          });

          window.Toast.show('Expense Saved!', `Recorded ${window.AppUtils.formatCurrency(amount)} (${type}) for ${title}.`, 'success');

          // Reset form & focus
          expenseForm.reset();
          const dateInput = document.getElementById('expense-date');
          if (dateInput) dateInput.value = window.AppUtils.getTodayDateString();

          // Refresh dashboard data & charts live
          await this.loadDashboardData();
        } catch (err) {
          console.error('Create Expense Error:', err);
          window.Toast.show('Error', err.message || 'Failed to save expense to MongoDB.', 'error');
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = `
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <path d="M12 5v14M5 12h14"></path>
              </svg>
              <span>Save Expense & Sync</span>
            `;
          }
        }
      };
    }

    // 7. Delete Expense (DELETE /api/expenses/:id)
    this.bindDeleteButtons();

    // 8. Search & Filters
    const searchInput = document.getElementById('expense-search-input');
    const catFilter = document.getElementById('expense-category-filter');
    const typeFilter = document.getElementById('expense-type-filter');
    const payFilter = document.getElementById('expense-payment-filter');

    if (searchInput) {
      let debounceTimer = null;
      searchInput.oninput = (e) => {
        clearTimeout(debounceTimer);
        this.searchQuery = e.target.value;
        debounceTimer = setTimeout(() => this.filterAndRefreshExpensesList(), 300);
      };
    }

    if (catFilter) {
      catFilter.onchange = (e) => {
        this.filterCategory = e.target.value;
        this.filterAndRefreshExpensesList();
      };
    }

    if (typeFilter) {
      typeFilter.onchange = (e) => {
        this.filterType = e.target.value;
        this.filterAndRefreshExpensesList();
      };
    }

    if (payFilter) {
      payFilter.onchange = (e) => {
        this.filterPaymentMethod = e.target.value;
        this.filterAndRefreshExpensesList();
      };
    }

    // 9. AI Payment Screenshot Upload & Extraction
    this.bindScreenshotUploadEvents();
  },

  bindScreenshotUploadEvents() {
    const container = this.getContainer();
    if (!container) return;

    // 1. Tab Switching: AI Screenshot vs Manual Form
    const tabUpload = document.getElementById('tab-quick-upload');
    const tabManual = document.getElementById('tab-manual-entry');
    const panelUpload = document.getElementById('panel-screenshot-upload');
    const panelManual = document.getElementById('panel-manual-entry');

    const switchTab = (tab) => {
      this.activeEntryTab = tab;
      if (tabUpload) tabUpload.classList.toggle('active', tab === 'upload');
      if (tabManual) tabManual.classList.toggle('active', tab === 'manual');
      if (panelUpload) panelUpload.classList.toggle('hidden', tab !== 'upload');
      if (panelManual) panelManual.classList.toggle('hidden', tab !== 'manual');
    };

    if (tabUpload) tabUpload.onclick = () => switchTab('upload');
    if (tabManual) tabManual.onclick = () => switchTab('manual');

    // 2. File Selection & Drag-and-Drop
    const fileInput = document.getElementById('screenshot-file-input');
    const btnSelectFile = document.getElementById('btn-select-file');
    const dropzone = document.getElementById('screenshot-dropzone');
    const btnRemove = document.getElementById('btn-remove-preview');
    const btnExtractStore = document.getElementById('btn-extract-store-expense');
    const btnUploadAnother = document.getElementById('btn-upload-another');

    if (btnSelectFile && fileInput) {
      btnSelectFile.onclick = (e) => {
        e.stopPropagation();
        fileInput.click();
      };
    }

    if (dropzone && fileInput) {
      dropzone.onclick = (e) => {
        if (e.target.closest('#dropzone-idle') && !e.target.closest('button')) {
          fileInput.click();
        }
      };

      dropzone.ondragover = (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
      };

      dropzone.ondragleave = () => {
        dropzone.classList.remove('dragover');
      };

      dropzone.ondrop = (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
        const file = e.dataTransfer?.files?.[0];
        if (file) {
          this.handleSelectedFile(file);
        }
      };
    }

    if (fileInput) {
      fileInput.onchange = (e) => {
        const file = e.target.files?.[0];
        if (file) {
          this.handleSelectedFile(file);
        }
      };
    }

    if (btnRemove) {
      btnRemove.onclick = (e) => {
        e.stopPropagation();
        this.resetScreenshotUpload();
      };
    }

    // 3. Extract & Store Expense via Backend AI API Call
    if (btnExtractStore) {
      btnExtractStore.onclick = async () => {
        if (!this.selectedScreenshotFile) {
          window.Toast.show('No File', 'Please select a payment screenshot image first.', 'warning');
          return;
        }

        try {
          this.isAnalyzingScreenshot = true;
          this.updateDropzoneState('loading');

          const response = await window.ExpenseService.uploadScreenshot(this.selectedScreenshotFile);

          if (response && response.success) {
            const data = response.extractedData || response.expense || {};
            const title = data.title || response.expense?.title || 'Payment';
            const amount = Number(data.amount || response.expense?.amount) || 0;

            this.isAnalyzingScreenshot = false;
            this.selectedScreenshotFile = null;
            this.previewDataUrl = null;
            this._hasUploadedBefore = true;

            // Reset upload dropzone to idle state with upload button ready for another screenshot
            this.resetScreenshotUpload();

            // Update button label
            const selectBtnText = document.getElementById('btn-select-file-text');
            if (selectBtnText) selectBtnText.textContent = 'Upload Another Screenshot';

            // Show 5-second success notification banner in upload section
            this.showTemporarySuccess(
              'Expense Added Successfully!',
              `Recorded ${window.AppUtils.formatCurrency(amount)} for ${title} in MongoDB.`
            );

            // Toast notification for 5 seconds
            window.Toast.show(
              'Expense Stored!',
              `Recorded ${window.AppUtils.formatCurrency(amount)} for ${title} in MongoDB.`,
              'success',
              5000
            );

            // Live refresh of dashboard charts, summary metrics and transaction list
            await this.loadDashboardData();
          } else {
            throw new Error(response?.message || 'Failed to extract payment details.');
          }
        } catch (err) {
          console.error('Screenshot AI Extraction Error:', err);
          this.isAnalyzingScreenshot = false;
          this.updateDropzoneState('preview');
          window.Toast.show('Extraction Failed', err.message || 'Could not analyze screenshot. Try again or enter manually.', 'error', 5000);
        }
      };
    }

    if (btnUploadAnother) {
      btnUploadAnother.onclick = () => this.resetScreenshotUpload();
    }

    // 4. Clipboard paste support (e.g. Win+Shift+S snipped screenshot)
    if (!this._pasteBound && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      this._pasteBound = true;
      window.addEventListener('paste', (e) => {
        if (this.activeEntryTab !== 'upload') return;
        const items = e.clipboardData?.items;
        if (!items) return;
        for (let i = 0; i < items.length; i++) {
          if (items[i].type && items[i].type.startsWith('image/')) {
            const file = items[i].getAsFile();
            if (file) {
              this.handleSelectedFile(file);
              window.Toast.show('Image Pasted', 'Payment screenshot ready to scan & store.', 'info');
              break;
            }
          }
        }
      });
    }
  },

  showTemporarySuccess(title, details) {
    const toast = document.getElementById('upload-success-toast');
    const titleEl = document.getElementById('success-toast-title');
    const detailsEl = document.getElementById('success-toast-details');
    const badgeEl = document.getElementById('success-toast-badge');
    if (!toast) return;

    if (this._successTimer) {
      clearInterval(this._successTimer);
      this._successTimer = null;
    }

    if (titleEl) titleEl.textContent = title;
    if (detailsEl) detailsEl.textContent = details;

    toast.classList.remove('hidden');
    toast.style.opacity = '1';

    let secondsLeft = 5;
    if (badgeEl) badgeEl.textContent = `${secondsLeft}s`;

    this._successTimer = setInterval(() => {
      secondsLeft -= 1;
      if (badgeEl) badgeEl.textContent = `${secondsLeft}s`;
      if (secondsLeft <= 0) {
        clearInterval(this._successTimer);
        this._successTimer = null;
        toast.style.opacity = '0';
        setTimeout(() => {
          if (toast) toast.classList.add('hidden');
        }, 300);
      }
    }, 1000);
  },

  handleSelectedFile(file) {
    if (!file) return;

    // Dismiss any active temporary success toast
    if (this._successTimer) {
      clearInterval(this._successTimer);
      this._successTimer = null;
    }
    const successToast = document.getElementById('upload-success-toast');
    if (successToast) successToast.classList.add('hidden');

    // Validate image format
    const validTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
    if (file.type && !validTypes.includes(file.type.toLowerCase())) {
      window.Toast.show('Invalid File', 'Please upload a PNG, JPG, or WEBP image screenshot.', 'warning');
      return;
    }

    // Validate size (10MB limit matching backend)
    if (file.size > 10 * 1024 * 1024) {
      window.Toast.show('File Too Large', 'Screenshot must be under 10MB.', 'warning');
      return;
    }

    this.selectedScreenshotFile = file;
    this.extractedExpenseResult = null;

    const reader = new FileReader();
    reader.onload = (e) => {
      this.previewDataUrl = e.target.result;
      const previewImg = document.getElementById('preview-image');
      const filenameEl = document.getElementById('preview-filename');
      const filesizeEl = document.getElementById('preview-filesize');

      if (previewImg) previewImg.src = this.previewDataUrl;
      if (filenameEl) filenameEl.textContent = file.name;
      if (filesizeEl) filesizeEl.textContent = `${(file.size / 1024).toFixed(1)} KB`;

      this.updateDropzoneState('preview');
    };
    reader.readAsDataURL(file);
  },

  resetScreenshotUpload() {
    this.selectedScreenshotFile = null;
    this.previewDataUrl = null;
    this.extractedExpenseResult = null;
    this.isAnalyzingScreenshot = false;

    const fileInput = document.getElementById('screenshot-file-input');
    if (fileInput) fileInput.value = '';

    this.updateDropzoneState('idle');
  },

  updateDropzoneState(state) {
    const idleEl = document.getElementById('dropzone-idle');
    const previewEl = document.getElementById('dropzone-preview');
    const loadingEl = document.getElementById('dropzone-loading');

    if (idleEl) idleEl.classList.toggle('hidden', state !== 'idle');
    if (previewEl) previewEl.classList.toggle('hidden', state !== 'preview');
    if (loadingEl) loadingEl.classList.toggle('hidden', state !== 'loading');
  },

  async filterAndRefreshExpensesList() {
    const listContainer = document.getElementById('transactions-container');
    const badge = document.getElementById('expense-count-badge');

    try {
      const res = await window.ExpenseService.getExpenses({
        limit: 50,
        category: this.filterCategory,
        type: this.filterType,
        paymentMethod: this.filterPaymentMethod,
        search: this.searchQuery
      });

      if (res?.success) {
        this.expensesList = res.expenses || [];
        if (listContainer) {
          listContainer.innerHTML = this.renderTransactionCards(this.expensesList);
          this.bindDeleteButtons();
        }
        if (badge) {
          badge.textContent = `${this.expensesList.length} Records`;
        }
      }
    } catch (err) {
      console.warn('Filter expenses error:', err);
    }
  },

  bindDeleteButtons() {
    const container = this.getContainer();
    if (!container) return;

    container.querySelectorAll('.btn-delete-expense').forEach(btn => {
      btn.onclick = async () => {
        const id = btn.getAttribute('data-id');
        if (!id) return;

        if (confirm('Are you sure you want to delete this expense record?')) {
          try {
            await window.ExpenseService.deleteExpense(id);
            window.Toast.show('Deleted', 'Expense removed from MongoDB.', 'info');
            await this.loadDashboardData();
          } catch (err) {
            console.error('Delete expense error:', err);
            window.Toast.show('Error', err.message || 'Failed to delete expense.', 'error');
          }
        }
      };
    });
  }
};
