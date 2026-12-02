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
  prevYearDecSavings: null,
  hasPrevYearDecData: false,
  currentMonthPlan: null,
  hasMonthPlan: false,
  summaryData: null,
  monthlyTrendsData: null,
  dailyTrendsData: null,
  dailyStats: null,
  categoryData: null,
  expensesList: [],
  isLoading: false,
  isSalaryVisible: false,
  filterCategory: 'all',
  filterType: 'all',
  filterPaymentMethod: 'all',
  searchQuery: '',
  selectedScreenshotFile: null,
  previewDataUrl: null,
  isAnalyzingScreenshot: false,
  extractedExpenseResult: null,
  activeEntryTab: 'upload', // 'upload' | 'manual'

  getSavingsComparisonText(currentSavings) {
    let hasPrevData = false;
    let prevSavings = 0;

    if (this.selectedMonth === 1) {
      if (this.hasPrevYearDecData && this.prevYearDecSavings !== null) {
        hasPrevData = true;
        prevSavings = Number(this.prevYearDecSavings) || 0;
      }
    } else {
      const prevEntry = (this.monthlySavingsData || []).find(
        m => Number(m.monthIndex) === (this.selectedMonth - 1)
      );
      if (
        prevEntry &&
        !prevEntry.isBeforeCreation &&
        (prevEntry.hasPlan || Number(prevEntry.income) > 0 || Number(prevEntry.expense) > 0)
      ) {
        hasPrevData = true;
        prevSavings = Number(prevEntry.savings) || 0;
      }
    }

    if (!hasPrevData) {
      return { text: 'No previous month data', className: 'metric-compare-neutral' };
    }

    const diff = Number(currentSavings) - prevSavings;
    if (Math.abs(diff) < 0.01) {
      return { text: 'Same as previous month', className: 'metric-compare-neutral' };
    }

    if (prevSavings === 0) {
      return diff > 0
        ? { text: 'More than previous month', className: 'metric-compare-up' }
        : { text: 'Less than previous month', className: 'metric-compare-down' };
    }

    const pct = Math.round((Math.abs(diff) / Math.abs(prevSavings)) * 100);
    if (pct === 0) {
      return { text: 'Same as previous month', className: 'metric-compare-neutral' };
    }

    return diff > 0
      ? { text: `${pct}% more than prev month`, className: 'metric-compare-up' }
      : { text: `${pct}% less than prev month`, className: 'metric-compare-down' };
  },

  getSavingsPerformanceText(savingsRate, totalIncome) {
    const rate = Number(savingsRate) || 0;
    const upArrow = '<path d="M16 12l-4-4-4 4M12 8v8"></path>';
    const downArrow = '<path d="M8 12l4 4 4-4M12 8v8"></path>';
    const flatLine = '<line x1="8" y1="12" x2="16" y2="12"></line>';

    if (Number(totalIncome) <= 0) {
      return {
        text: 'No income set',
        className: 'metric-compare-neutral',
        valueColor: 'var(--text-muted)',
        iconPath: flatLine,
        iconBg: 'var(--bg-surface-subtle)',
        iconColor: 'var(--text-muted)'
      };
    }

    if (rate >= 40) {
      return {
        text: 'Excellent',
        className: 'metric-compare-up',
        valueColor: '#10b981',
        iconPath: upArrow,
        iconBg: 'var(--emerald-50)',
        iconColor: 'var(--emerald-600)'
      };
    }
    if (rate >= 25) {
      return {
        text: 'Good',
        className: 'metric-compare-up',
        valueColor: '#10b981',
        iconPath: upArrow,
        iconBg: 'var(--emerald-50)',
        iconColor: 'var(--emerald-600)'
      };
    }
    if (rate >= 15) {
      return {
        text: 'Average',
        className: 'metric-rate-average',
        valueColor: '#d97706',
        iconPath: upArrow,
        iconBg: 'var(--amber-50)',
        iconColor: 'var(--amber-600)'
      };
    }
    if (rate > 0) {
      return {
        text: 'Low',
        className: 'metric-rate-low',
        valueColor: '#ea580c',
        iconPath: upArrow,
        iconBg: 'var(--amber-50)',
        iconColor: '#ea580c'
      };
    }
    if (rate === 0) {
      return {
        text: 'Poor',
        className: 'metric-compare-down',
        valueColor: '#f43f5e',
        iconPath: flatLine,
        iconBg: 'var(--bg-surface-subtle)',
        iconColor: 'var(--text-secondary)'
      };
    }
    return {
      text: 'Poor',
      className: 'metric-compare-down',
      valueColor: '#f43f5e',
      iconPath: downArrow,
      iconBg: 'var(--rose-50)',
      iconColor: 'var(--rose-600)'
    };
  },

  isPastMonth(year = this.selectedYear, month = this.selectedMonth) {
    const now = new Date();
    const curY = now.getFullYear();
    const curM = now.getMonth() + 1;
    return year < curY || (year === curY && month < curM);
  },

  getSelectedMonthDateRange() {
    const start = new Date(this.selectedYear, this.selectedMonth - 1, 1, 0, 0, 0, 0);
    const end = new Date(this.selectedYear, this.selectedMonth, 0, 23, 59, 59, 999);
    return {
      startDate: start.toISOString(),
      endDate: end.toISOString()
    };
  },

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

  renderTransactionsSkeleton(count = 4) {
    const rows = Array.from({ length: count }, () => `
      <div class="skeleton-txn-card">
        <div class="flex items-center gap-3" style="flex: 1; min-width: 0;">
          <span class="skeleton skeleton-box-icon"></span>
          <div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 0.4rem;">
            <span class="skeleton skeleton-line" style="width: 58%; height: 13px;"></span>
            <span class="skeleton skeleton-line" style="width: 34%; height: 10px;"></span>
          </div>
        </div>
        <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 0.35rem;">
          <span class="skeleton skeleton-line" style="width: 64px; height: 14px;"></span>
          <div style="display: flex; gap: 0.3rem;">
            <span class="skeleton" style="width: 26px; height: 26px; border-radius: 7px;"></span>
            <span class="skeleton" style="width: 26px; height: 26px; border-radius: 7px;"></span>
            <span class="skeleton" style="width: 26px; height: 26px; border-radius: 7px;"></span>
          </div>
        </div>
      </div>
    `).join('');

    return `<div class="transaction-cards-wrap">${rows}</div>`;
  },

  renderChartBarSkeleton() {
    const heights = [38, 62, 48, 78, 54, 86, 44, 70, 58, 92, 66, 80];
    return `
      <div class="skeleton-chart-bars" aria-busy="true">
        ${heights.map(h => `<span class="skeleton skeleton-bar" style="height: ${h}%;"></span>`).join('')}
      </div>
    `;
  },

  renderDonutSkeleton() {
    return `
      <div class="skeleton-donut-wrap" aria-busy="true">
        <div class="skeleton skeleton-donut-ring"></div>
        <div style="flex: 1; display: flex; flex-direction: column; gap: 0.55rem; max-width: 180px;">
          <span class="skeleton skeleton-line" style="width: 90%; height: 12px;"></span>
          <span class="skeleton skeleton-line" style="width: 72%; height: 12px;"></span>
          <span class="skeleton skeleton-line" style="width: 82%; height: 12px;"></span>
          <span class="skeleton skeleton-line" style="width: 60%; height: 12px;"></span>
        </div>
      </div>
    `;
  },

  renderDashboardSkeleton() {
    const container = this.getContainer();
    if (!container) return;

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    const currentMonthName = monthNames[this.selectedMonth - 1] || 'Current Month';
    const canGoPrev = window.AuthService ? window.AuthService.canGoPreviousMonth(this.selectedYear, this.selectedMonth) : true;
    const creationMonthLabel = window.AuthService ? window.AuthService.getAccountCreationMonthLabel() : '';

    const metricSkeletons = Array.from({ length: 5 }, () => `
      <div class="card metric-tile">
        <div class="metric-tile-header">
          <span class="skeleton skeleton-line" style="width: 62%; height: 12px;"></span>
          <span class="skeleton skeleton-box-icon" style="width: 34px; height: 34px;"></span>
        </div>
        <span class="skeleton skeleton-line-lg" style="width: 58%; height: 24px; margin-bottom: 0.45rem;"></span>
        <span class="skeleton skeleton-line" style="width: 48%; height: 11px;"></span>
      </div>
    `).join('');

    container.innerHTML = `
      <div class="dashboard-wrapper" aria-busy="true">
        <!-- Keep Period Navigator visible so user sees target month immediately -->
        <div class="dashboard-top-bar">
          <div class="dashboard-top-controls">
            <div class="period-navigator">
              <button
                type="button"
                class="btn-icon period-arrow ${!canGoPrev ? 'disabled' : ''}"
                id="btn-prev-month"
                title="${!canGoPrev ? `Account created in ${creationMonthLabel}. Cannot navigate to earlier months.` : 'Previous Month'}"
                ${!canGoPrev ? 'disabled' : ''}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                  <polyline points="15 18 9 12 15 6"></polyline>
                </svg>
              </button>
              <div class="period-current-badge">
                <span class="period-month font-semibold">${currentMonthName}</span>
                <span class="period-year font-mono">${this.selectedYear}</span>
              </div>
              <button type="button" class="btn-icon period-arrow" id="btn-next-month" title="Next Month">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                  <polyline points="9 18 15 12 9 6"></polyline>
                </svg>
              </button>
            </div>

            <button type="button" class="btn btn-secondary btn-sm btn-refresh-compact" id="btn-refresh-dashboard" disabled aria-label="Refreshing">
              <svg class="icon-spin" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="23 4 23 10 17 10"></polyline>
                <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
              </svg>
              <span class="refresh-btn-label">Refresh</span>
            </button>
          </div>

          <div class="period-expense-summary">
            <span class="period-expense-label">Total expenses of this month</span>
            <span class="skeleton skeleton-line" style="width: 72px; height: 15px;"></span>
          </div>
        </div>

        <!-- Metric Cards Skeleton -->
        <section class="fintech-metrics-grid">
          ${metricSkeletons}
        </section>

        <!-- Budget Allocation Skeleton -->
        <section class="card budget-allocation-card">
          <div class="allocation-card-header">
            <div class="allocation-card-title-group" style="flex: 1;">
              <span class="skeleton skeleton-box-icon" style="width: 44px; height: 44px; border-radius: var(--radius-lg);"></span>
              <div style="flex: 1; display: flex; flex-direction: column; gap: 0.4rem;">
                <span class="skeleton skeleton-line" style="width: 55%; height: 16px;"></span>
                <span class="skeleton skeleton-line" style="width: 40%; height: 12px;"></span>
              </div>
            </div>
            <span class="skeleton skeleton-pill" style="width: 120px; height: 26px;"></span>
          </div>
          <div class="allocation-buckets-grid">
            ${Array.from({ length: 3 }, () => `
              <div class="allocation-bucket-item" style="gap: 0.65rem;">
                <span class="skeleton skeleton-line" style="width: 70%; height: 13px;"></span>
                <span class="skeleton skeleton-line" style="width: 100%; height: 8px; border-radius: 999px;"></span>
                <span class="skeleton skeleton-line" style="width: 55%; height: 15px;"></span>
              </div>
            `).join('')}
          </div>
        </section>

        <!-- Charts Skeleton -->
        <section class="charts-grid">
          <div class="card chart-card">
            <div class="chart-card-header">
              <span class="skeleton skeleton-line" style="width: 52%; height: 16px;"></span>
              <span class="skeleton skeleton-pill" style="width: 110px; height: 26px;"></span>
            </div>
            ${this.renderChartBarSkeleton()}
          </div>

          <div class="card chart-card">
            <div class="chart-card-header">
              <span class="skeleton skeleton-line" style="width: 52%; height: 16px;"></span>
              <span class="skeleton skeleton-pill" style="width: 110px; height: 26px;"></span>
            </div>
            ${this.renderChartBarSkeleton()}
          </div>

          <div class="card chart-card category-breakdown-card">
            <div class="chart-card-header">
              <span class="skeleton skeleton-line" style="width: 48%; height: 16px;"></span>
              <span class="skeleton skeleton-pill" style="width: 96px; height: 26px;"></span>
            </div>
            ${this.renderDonutSkeleton()}
          </div>

          <div class="card chart-card daily-trend-card">
            <div class="chart-card-header">
              <span class="skeleton skeleton-line" style="width: 52%; height: 16px;"></span>
              <span class="skeleton skeleton-pill" style="width: 96px; height: 26px;"></span>
            </div>
            ${this.renderChartBarSkeleton()}
          </div>
        </section>

        <!-- Recent Transactions Skeleton -->
        <div class="card" id="recent-transactions-card" style="margin-top: 1.5rem;">
          <div class="card-header flex items-center justify-between flex-wrap gap-2">
            <span class="skeleton skeleton-line" style="width: 180px; height: 18px;"></span>
            <span class="skeleton skeleton-pill" style="width: 82px; height: 22px;"></span>
          </div>
          ${this.renderTransactionsSkeleton(4)}
        </div>
      </div>
    `;

    this.bindPeriodNavigationEvents();
  },

  bindPeriodNavigationEvents() {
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
  },

  /**
   * Fetch all dashboard datasets concurrently from expense-tracker-be
   */
  async loadDashboardData() {
    if (!window.AuthService || !window.AuthService.isAuthenticated()) {
      return;
    }

    const requestId = (this._dashboardRequestId || 0) + 1;
    this._dashboardRequestId = requestId;

    try {
      this.isLoading = true;
      this.renderDashboardSkeleton();

      if (window.AuthService && !window.AuthService.getAccountCreationDate()) {
        await window.AuthService.fetchProfile().catch(() => null);
      }

      if (this._dashboardRequestId !== requestId) return;

      const targetMonthStr = `${this.selectedYear}-${String(this.selectedMonth).padStart(2, '0')}`;
      const { startDate, endDate } = this.getSelectedMonthDateRange();
      const [summaryRes, trendsRes, categoryRes, expensesRes, planRes, savingsRes, dailyRes] = await Promise.allSettled([
        window.DashboardService.getSummary(this.selectedYear, this.selectedMonth),
        window.DashboardService.getExpensesByMonth(this.selectedYear),
        window.DashboardService.getCategoryBreakdown(this.categoryPeriod, this.selectedYear, this.selectedMonth),
        window.ExpenseService.getExpenses({
          limit: 50,
          category: this.filterCategory,
          type: this.filterType,
          paymentMethod: this.filterPaymentMethod,
          search: this.searchQuery,
          startDate,
          endDate
        }),
        window.FinancialService.getMonthPlan(targetMonthStr),
        window.DashboardService.getSavingsByMonth(this.selectedYear),
        window.DashboardService.getExpensesByDay
          ? window.DashboardService.getExpensesByDay(this.selectedYear, this.selectedMonth)
          : Promise.resolve(null)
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

      if (dailyRes && dailyRes.status === 'fulfilled' && dailyRes.value?.success) {
        this.dailyTrendsData = dailyRes.value.data || [];
        this.dailyStats = dailyRes.value.stats || null;
      } else {
        this.dailyTrendsData = this.buildDailyFallbackFromExpenses(this.selectedYear, this.selectedMonth, this.expensesList);
        this.dailyStats = null;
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
        const selectedIncome = this.hasMonthPlan ? (Number(this.currentMonthPlan?.monthlyIncome) || 0) : 0;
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
          const isSelectedConfiguredMonth = (monthNum === this.selectedMonth && this.hasMonthPlan);
          const monthIncome = isSelectedConfiguredMonth ? selectedIncome : 0;

          // If before account creation or month has no plan and no expenses and not current: zero out
          if (isBeforeCreation || (!isSelectedConfiguredMonth && !hasExpenses && !isCurrent)) {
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

          const savings = monthIncome - expense;
          const savingsRate = monthIncome > 0 ? Number(((savings / monthIncome) * 100).toFixed(1)) : 0;
          return {
            monthIndex: monthNum,
            month: m.month,
            year: this.selectedYear,
            income: monthIncome,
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

      // Fetch previous year's December summary when viewing January (if account existed then)
      this.prevYearDecSavings = null;
      this.hasPrevYearDecData = false;
      if (this.selectedMonth === 1) {
        const canFetchPrevDec = !window.AuthService || window.AuthService.canNavigateToMonth(this.selectedYear - 1, 12);
        if (canFetchPrevDec) {
          const prevRes = await window.DashboardService.getSummary(this.selectedYear - 1, 12).catch(() => null);
          if (prevRes?.success && prevRes.data) {
            const d = prevRes.data;
            const hasData = Boolean(
              d.hasFinancialProfile ||
              Number(d.transactionCount) > 0 ||
              Number(d.totalMonthlyIncome) > 0 ||
              Number(d.totalMonthlyExpenses) > 0
            );
            this.hasPrevYearDecData = hasData;
            this.prevYearDecSavings = hasData ? (Number(d.totalSavings) || 0) : null;
          }
        }
      }
    } catch (err) {
      console.warn('Dashboard data fetch note:', err.message);
    } finally {
      if (this._dashboardRequestId === requestId) {
        this.isLoading = false;
        this.render();
      }
    }
  },

  render() {
    if (this.isLoading) {
      this.renderDashboardSkeleton();
      return;
    }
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

    // Savings comparison vs previous month (Card 3)
    const isSurplus = totalSavings >= 0;
    const savingsColor = isSurplus ? '#10b981' : '#f43f5e';
    const savingsCompare = this.getSavingsComparisonText(totalSavings);

    // Savings Rate status label (Card 4)
    const savingsPerf = this.getSavingsPerformanceText(savingsRate, totalIncome);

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

    // Account creation date restriction & past-month lock for plan setup
    const canGoPrev = window.AuthService ? window.AuthService.canGoPreviousMonth(this.selectedYear, this.selectedMonth) : true;
    const creationMonthLabel = window.AuthService ? window.AuthService.getAccountCreationMonthLabel() : '';
    const isPastSelected = this.isPastMonth();

    container.innerHTML = `
      <div class="dashboard-wrapper">

        <!-- 1. TOP COMPACT PERIOD SELECTOR, MONTHLY EXPENSE SUMMARY & REFRESH -->
        <div class="dashboard-top-bar">
          <div class="dashboard-top-controls">
            <div class="period-navigator">
              <button
                type="button"
                class="btn-icon period-arrow ${!canGoPrev ? 'disabled' : ''}"
                id="btn-prev-month"
                title="${!canGoPrev ? `Account created in ${creationMonthLabel}. Cannot navigate to earlier months.` : 'Previous Month'}"
                ${!canGoPrev ? 'disabled' : ''}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                  <polyline points="15 18 9 12 15 6"></polyline>
                </svg>
              </button>
              <div class="period-current-badge">
                <span class="period-month font-semibold">${currentMonthName}</span>
                <span class="period-year font-mono">${this.selectedYear}</span>
              </div>
              <button type="button" class="btn-icon period-arrow" id="btn-next-month" title="Next Month">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                  <polyline points="9 18 15 12 9 6"></polyline>
                </svg>
              </button>
            </div>

            <button type="button" class="btn btn-secondary btn-sm btn-refresh-compact" id="btn-refresh-dashboard" title="Refresh Live Data" aria-label="Refresh">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="23 4 23 10 17 10"></polyline>
                <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
              </svg>
              <span class="refresh-btn-label">Refresh</span>
            </button>
          </div>

          <div class="period-expense-summary" title="Total expenses of ${currentMonthName} ${this.selectedYear}">
            <span class="period-expense-label">Total expenses of this month</span>
            <span class="period-expense-value font-mono text-danger">${window.AppUtils.formatCurrency(totalExpenses)}</span>
          </div>
        </div>

        ${!hasFinancialProfile && totalIncome === 0 && !isPastSelected ? `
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
            <div class="metric-tile-value-row">
              ${(() => {
                const hasSalaryEntered = Number(totalIncome) > 0;
                const isMasked = hasSalaryEntered && !this.isSalaryVisible;
                return `
                  <div
                    id="salary-value-display"
                    class="metric-tile-value text-success ${isMasked ? 'salary-masked' : ''}"
                  >
                    ${isMasked ? '₹XXXXX' : window.AppUtils.formatCurrency(totalIncome)}
                  </div>
                  ${hasSalaryEntered ? `
                    <button
                      type="button"
                      class="btn-icon btn-salary-eye"
                      id="btn-toggle-salary-visibility"
                      title="${this.isSalaryVisible ? 'Hide salary' : 'Show salary'}"
                      aria-label="${this.isSalaryVisible ? 'Hide salary' : 'Show salary'}"
                    >
                      ${this.getSalaryEyeSvg(this.isSalaryVisible)}
                    </button>
                  ` : ''}
                `;
              })()}
            </div>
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
            <div class="metric-tile-subtext ${savingsCompare.className}">${savingsCompare.text}</div>
          </div>

          <!-- Card 4: Savings Rate Ring -->
          <div class="card metric-tile">
            <div class="metric-tile-header">
              <span class="metric-label">Savings Rate</span>
              <div class="metric-icon-bubble rate" style="background-color: ${savingsPerf.iconBg}; color: ${savingsPerf.iconColor};">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <circle cx="12" cy="12" r="10"></circle>
                  ${savingsPerf.iconPath}
                </svg>
              </div>
            </div>
            <div class="metric-tile-value font-mono" style="color: ${savingsPerf.valueColor};">
              ${savingsRate}%
            </div>
            <div class="metric-tile-subtext ${savingsPerf.className}">${savingsPerf.text}</div>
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
            ${(this.hasMonthPlan || isPastSelected) ? `
              <div class="allocation-card-actions">
                ${this.hasMonthPlan
                  ? `<span class="badge badge-success font-medium">● Plan Configured (${String(this.selectedMonth).padStart(2, '0')}/${this.selectedYear})</span>`
                  : `<span class="badge badge-secondary font-medium">Past Month (Read-Only)</span>`
                }
              </div>
            ` : ''}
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

          <!-- 3 Compact Breakdown Cards -->
          <div class="ratio-breakdown-grid">
            ${[
              {
                key: 'pocket',
                colClass: 'pocket-col',
                pillClass: 'pocket-pill',
                dotClass: 'pocket-dot',
                title: 'Pocket Money',
                ratio: pocketRatio,
                ratioColorStyle: '',
                ratioClass: 'text-success',
                spent: pocketSpent,
                planned: plannedPocket,
                percent: pocketPercent,
                barColor: isPocketOver ? '#f43f5e' : '#10b981',
                statusText: isPocketOver
                  ? `Over by ${window.AppUtils.formatCurrency(pocketSpent - plannedPocket)}`
                  : `${window.AppUtils.formatCurrency(remainingPocket)} left`,
                statusClass: isPocketOver ? 'text-danger font-semibold' : 'text-success font-medium',
                tooltipTitle: 'Pocket Money',
                tooltipDesc: 'Covers daily expenses like Food, Petrol & Travel, Groceries, and personal UPI transfers etc.'
              },
              {
                key: 'wish',
                colClass: 'wish-col',
                pillClass: 'wish-pill',
                dotClass: 'wish-dot',
                title: 'Wish & Lifestyle',
                ratio: wishRatio,
                ratioColorStyle: 'color: #8b5cf6;',
                ratioClass: '',
                spent: wishSpent,
                planned: plannedWishes,
                percent: wishPercent,
                barColor: isWishOver ? '#f43f5e' : '#8b5cf6',
                statusText: isWishOver
                  ? `Over by ${window.AppUtils.formatCurrency(wishSpent - plannedWishes)}`
                  : `${window.AppUtils.formatCurrency(remainingWish)} left`,
                statusClass: isWishOver ? 'text-danger font-semibold' : 'text-secondary font-medium',
                tooltipTitle: 'Wish & Lifestyle',
                tooltipDesc: 'Covers planned shopping & lifestyle spends like Amazon, Flipkart, Movies (BMS/District), and E-Commerce.'
              },
              {
                key: 'emi',
                colClass: 'emi-col',
                pillClass: 'emi-pill',
                dotClass: 'emi-dot',
                title: 'Fixed Loan EMIs',
                ratio: emiRatio,
                ratioColorStyle: 'color: #6366f1;',
                ratioClass: '',
                spent: emiSpent,
                planned: plannedEmis,
                percent: emiPercent,
                barColor: '#6366f1',
                statusText: `${(plan?.emis || []).length} active mandate${(plan?.emis || []).length === 1 ? '' : 's'}`,
                statusClass: 'text-secondary font-mono',
                tooltipTitle: 'Fixed Loan EMIs',
                tooltipDesc: 'Covers scheduled recurring obligations including auto-mandates and Home/Personal Loan EMIs.'
              }
            ].map(item => `
              <div class="ratio-breakdown-col ${item.colClass}" data-ratio-col="${item.key}">
                <div class="col-header">
                  <div class="col-title-wrap">
                    <div class="col-pill ${item.pillClass}">
                      <span class="col-dot ${item.dotClass}"></span>
                      <span class="col-title font-semibold">${item.title}</span>
                    </div>
                    <button
                      type="button"
                      class="ratio-info-btn"
                      data-ratio-info="${item.key}"
                      aria-label="${item.tooltipTitle} details"
                      aria-expanded="false"
                      aria-controls="ratio-tooltip-${item.key}"
                      title="View description"
                    >
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="10"></circle>
                        <line x1="12" y1="16" x2="12" y2="12"></line>
                        <line x1="12" y1="8" x2="12.01" y2="8"></line>
                      </svg>
                    </button>
                    <div class="ratio-tooltip hidden" id="ratio-tooltip-${item.key}" role="tooltip">
                      <div class="ratio-tooltip-title">${item.tooltipTitle}</div>
                      <p>${item.tooltipDesc}</p>
                    </div>
                  </div>
                  <span class="col-ratio font-mono font-bold ${item.ratioClass}" ${item.ratioColorStyle ? `style="${item.ratioColorStyle}"` : ''}>${item.ratio}%</span>
                </div>

                <div class="col-metrics-row">
                  <div class="col-amount-group font-mono">
                    <span class="col-amount">${window.AppUtils.formatCurrency(item.spent)}</span>
                    <span class="col-plan-inline">/ ${window.AppUtils.formatCurrency(item.planned)}</span>
                  </div>
                  <span class="col-status-text ${item.statusClass}">${item.statusText}</span>
                </div>

                <div class="col-budget-bar">
                  <div class="col-budget-fill" style="width: ${item.percent}%; background: ${item.barColor};"></div>
                </div>
              </div>
            `).join('')}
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
                <p class="card-subtitle" id="trend-chart-subtitle">${this.trendsViewMode === 'monthly' ? 'Monthly expense breakdown' : 'Year-over-year expense totals'}</p>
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

          <!-- CHART 4: Daily Transaction Line Graph (Days of Selected Month) -->
          <div class="card chart-card daily-trend-card">
            <div class="chart-card-header">
              <div>
                <h3 class="card-title" style="color: var(--primary-700);">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
                  </svg>
                  <span>Daily Spending Trends</span>
                </h3>
                <p class="card-subtitle">Day 1 to ${new Date(this.selectedYear, this.selectedMonth, 0).getDate()} activity (${currentMonthName} ${this.selectedYear})</p>
              </div>
            </div>

            <div class="daily-stats-strip" id="daily-stats-strip">
              <div class="daily-stat-item peak">
                <span class="daily-stat-label">Peak</span>
                <span class="daily-stat-value font-mono" id="daily-stat-peak">₹0</span>
                <span class="daily-stat-meta" id="daily-stat-peak-day"></span>
              </div>
              <div class="daily-stat-item lowest">
                <span class="daily-stat-label">Lowest</span>
                <span class="daily-stat-value font-mono" id="daily-stat-lowest">₹0</span>
                <span class="daily-stat-meta" id="daily-stat-lowest-day"></span>
              </div>
              <div class="daily-stat-item average">
                <span class="daily-stat-label">Avg / Day</span>
                <span class="daily-stat-value font-mono" id="daily-stat-avg">₹0</span>
                <span class="daily-stat-meta" id="daily-stat-avg-meta"></span>
              </div>
            </div>

            <div class="chart-canvas-area" id="daily-line-chart-container">
              <!-- Rendered by window.AppCharts.renderDailyLineChart -->
            </div>
          </div>
        </section>

        <!-- 5. RECENT TRANSACTIONS LEDGER -->
        <div class="card" id="recent-transactions-card" style="margin-top: 1.5rem;">
          <div class="card-header flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 class="card-title">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
                </svg>
                Recent Transactions
              </h3>
              <p class="card-subtitle">Your latest recorded transactions</p>
            </div>
            <div class="flex items-center gap-2">
              <span class="badge badge-purple" id="expense-count-badge">${this.expensesList.length} Records</span>
            </div>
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

    // 4. Daily Transaction Line Chart (Day 1 .. daysInMonth) + Backend-Calculated Stats
    const dailyContainer = document.getElementById('daily-line-chart-container');
    if (dailyContainer && window.AppCharts && typeof window.AppCharts.renderDailyLineChart === 'function') {
      const dailySeries = Array.isArray(this.dailyTrendsData)
        ? this.dailyTrendsData
        : this.buildDailyFallbackFromExpenses(this.selectedYear, this.selectedMonth, this.expensesList);
      window.AppCharts.renderDailyLineChart(dailyContainer, dailySeries, this.selectedYear, this.selectedMonth);

      const stats = this.dailyStats || {
        peak: { amount: 0, day: null },
        lowest: { amount: 0, day: null },
        averagePerDay: 0,
        activeDays: 0
      };

      const peakEl = document.getElementById('daily-stat-peak');
      const peakDayEl = document.getElementById('daily-stat-peak-day');
      const lowestEl = document.getElementById('daily-stat-lowest');
      const lowestDayEl = document.getElementById('daily-stat-lowest-day');
      const avgEl = document.getElementById('daily-stat-avg');
      const avgMetaEl = document.getElementById('daily-stat-avg-meta');

      const peakAmt = Number(stats.peak?.amount) || 0;
      const lowestAmt = Number(stats.lowest?.amount) || 0;
      const avgAmt = Number(stats.averagePerDay) || 0;

      if (peakEl) peakEl.textContent = window.AppUtils.formatCurrency(peakAmt);
      if (peakDayEl) peakDayEl.textContent = stats.peak?.day ? `Day ${stats.peak.day}` : 'No spend';

      if (lowestEl) lowestEl.textContent = window.AppUtils.formatCurrency(lowestAmt);
      if (lowestDayEl) lowestDayEl.textContent = stats.lowest?.day ? `Day ${stats.lowest.day}` : 'No spend';

      if (avgEl) avgEl.textContent = window.AppUtils.formatCurrency(avgAmt);
      if (avgMetaEl) avgMetaEl.textContent = stats.daysCounted ? `${stats.daysCounted}d avg` : 'Per day';
    }
  },

  buildDailyFallbackFromExpenses(year, month, expenses = []) {
    const daysInMonth = new Date(year, month, 0).getDate();
    const dayMap = {};
    (Array.isArray(expenses) ? expenses : []).forEach(exp => {
      if (!exp || !exp.date) return;
      const d = new Date(exp.date);
      if (isNaN(d.getTime())) return;
      if (d.getFullYear() === year && (d.getMonth() + 1) === month) {
        const day = d.getDate();
        if (!dayMap[day]) dayMap[day] = { totalAmount: 0, count: 0 };
        dayMap[day].totalAmount += Number(exp.amount) || 0;
        dayMap[day].count += 1;
      }
    });

    const monthPadded = String(month).padStart(2, '0');
    return Array.from({ length: daysInMonth }, (_, i) => {
      const day = i + 1;
      return {
        day,
        date: `${year}-${monthPadded}-${String(day).padStart(2, '0')}`,
        totalAmount: Math.round((dayMap[day]?.totalAmount || 0) * 100) / 100,
        count: dayMap[day]?.count || 0
      };
    });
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
          <div class="success-subtitle">Details extracted and saved to your account</div>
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
      const now = new Date();
      const isPastSelected = this.selectedYear < now.getFullYear() ||
        (this.selectedYear === now.getFullYear() && this.selectedMonth < (now.getMonth() + 1));
      const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
      ];
      const currentMonthName = monthNames[(this.selectedMonth || 1) - 1] || 'this month';

      return `
        <div class="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" style="width: 44px; height: 44px; margin-bottom: 0.75rem; color: var(--text-muted);">
            <rect x="2" y="5" width="20" height="14" rx="2"></rect>
            <line x1="2" y1="10" x2="22" y2="10"></line>
          </svg>
          <h4 style="font-size: 1rem; margin-bottom: 0.25rem;">No Expenses Recorded Yet</h4>
          ${!this.hasMonthPlan ? `
            <p style="font-size: 0.85rem; color: var(--text-muted); max-width: 380px; margin: 0 auto 1rem auto;">
              ${isPastSelected
                ? 'No expenses were recorded and no financial plan was configured for this past month.'
                : `Configure your financial plan for ${currentMonthName} ${this.selectedYear} first to unlock manual and AI screenshot expense tracking.`}
            </p>
            ${!isPastSelected ? `
              <button type="button" class="btn btn-primary btn-sm" id="btn-inline-setup-plan">
                Set Up Financial Plan →
              </button>
            ` : ''}
          ` : `
            <p style="font-size: 0.85rem; color: var(--text-muted); max-width: 380px; margin: 0 auto 1rem auto;">
              Your transaction collection is empty. Use the quick form to record your first expense and watch your spending charts update live.
            </p>
            <button type="button" class="btn btn-primary btn-sm" id="btn-inline-add-expense">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
              Add New Expense
            </button>
          `}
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
                    <span class="txn-date">${dateStr}</span>
                  </div>
                </div>
              </div>

              <div class="txn-card-right">
                <div class="txn-amount font-mono">- ${window.AppUtils.formatCurrency(exp.amount)}</div>
                <div class="txn-card-actions">
                  <button type="button" class="btn-icon view-btn btn-view-expense" data-id="${id}" title="View details" aria-label="View details">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                      <circle cx="12" cy="12" r="3"></circle>
                    </svg>
                  </button>
                  <button type="button" class="btn-icon edit-btn btn-edit-expense" data-id="${id}" title="Edit transaction" aria-label="Edit transaction">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                    </svg>
                  </button>
                  <button type="button" class="btn-icon delete-btn btn-delete-expense" data-id="${id}" title="Delete transaction" aria-label="Delete transaction">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <polyline points="3 6 5 6 21 6"></polyline>
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                    </svg>
                  </button>
                </div>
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
    this.bindPeriodNavigationEvents();

    // 2. Refresh Button
    const refreshBtn = document.getElementById('btn-refresh-dashboard');
    if (refreshBtn) {
      refreshBtn.onclick = async () => {
        window.Toast.show('Refreshing...', 'Updating your latest data...', 'info', 1500);
        await this.loadDashboardData();
        window.Toast.show('Updated!', 'Your charts and analytics are up to date.', 'success');
      };
    }

    // 2b. Salary Privacy Eye Toggle
    const salaryEyeBtn = document.getElementById('btn-toggle-salary-visibility');
    if (salaryEyeBtn) {
      salaryEyeBtn.onclick = () => {
        if (this.isSalaryVisible) {
          this.isSalaryVisible = false;
          this.updateSalaryPrivacyUI();
        } else {
          this.openSalaryPasswordModal();
        }
      };
    }

    // 2c. Spending Ratio Info Tooltips
    this.bindRatioInfoTooltips(container);

    // 3. Quick Add Jump Trigger -> Navigate to Dedicated Transaction Entry View
    const quickAddBtn = document.getElementById('btn-quick-add-trigger');
    const inlineAddBtn = document.getElementById('btn-inline-add-expense');
    const navigateToAddExpense = () => {
      if (window.AppNavigation) {
        window.AppNavigation.navigate('transaction-entry');
      }
    };
    if (quickAddBtn) quickAddBtn.onclick = navigateToAddExpense;
    if (inlineAddBtn) inlineAddBtn.onclick = navigateToAddExpense;

    // 4. Onboarding Setup Trigger
    const onboardingBtn = document.getElementById('btn-goto-profile-setup');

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
    const inlineSetupBtn = document.getElementById('btn-inline-setup-plan');
    if (inlineSetupBtn) inlineSetupBtn.onclick = openProfileForMonth;

    // 4b. Chart 1 Trend Mode Toggle (12 Months vs Multi-Year)
    const trendPills = container.querySelectorAll('.tab-pill[data-trend-mode]');
    trendPills.forEach(pill => {
      pill.onclick = async () => {
        const mode = pill.getAttribute('data-trend-mode');
        if (mode && mode !== this.trendsViewMode) {
          this.trendsViewMode = mode;
          trendPills.forEach(p => p.classList.toggle('active', p === pill));

          if (mode === 'yearly' && !this.yearlyTrendsData) {
            const trendContainer = document.getElementById('monthly-trend-chart-container');
            if (trendContainer) trendContainer.innerHTML = this.renderChartBarSkeleton();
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
              ? 'Monthly expense breakdown'
              : 'Year-over-year expense totals';
          }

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
          savingsPills.forEach(p => p.classList.toggle('active', p === pill));

          if (mode === 'yearly') {
            const savingsContainer = document.getElementById('monthly-savings-chart-container');
            if (savingsContainer) savingsContainer.innerHTML = this.renderChartBarSkeleton();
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
          periodPills.forEach(p => p.classList.toggle('active', p === pill));
          const donutContainer = document.getElementById('category-donut-chart-container');
          if (donutContainer) donutContainer.innerHTML = this.renderDonutSkeleton();

          const res = await window.DashboardService.getCategoryBreakdown(this.categoryPeriod, this.selectedYear, this.selectedMonth).catch(() => null);
          if (res?.success) {
            this.categoryData = res.data || [];
            const total = (this.categoryData || []).reduce((acc, c) => acc + (Number(c.totalAmount) || 0), 0);
            if (donutContainer && window.AppCharts) {
              window.AppCharts.renderCategoryDonutChart(donutContainer, this.categoryData, total);
            }
          } else {
            const total = (this.categoryData || []).reduce((acc, c) => acc + (Number(c.totalAmount) || 0), 0);
            if (donutContainer && window.AppCharts) {
              window.AppCharts.renderCategoryDonutChart(donutContainer, this.categoryData, total);
            }
          }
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
            submitBtn.innerHTML = `<span>Saving...</span>`;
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
          window.Toast.show('Error', err.message || 'Failed to save expense. Please try again.', 'error');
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

    // 7. Edit & Delete Expense Actions
    this.bindTransactionActionButtons();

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
              `Recorded ${window.AppUtils.formatCurrency(amount)} for ${title}.`
            );

            // Toast notification for 5 seconds
            window.Toast.show(
              'Expense Saved!',
              `Recorded ${window.AppUtils.formatCurrency(amount)} for ${title}.`,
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

    const filterReqId = (this._filterRequestId || 0) + 1;
    this._filterRequestId = filterReqId;

    if (listContainer) {
      listContainer.innerHTML = this.renderTransactionsSkeleton(4);
    }
    if (badge) {
      badge.textContent = 'Loading...';
    }

    try {
      const { startDate, endDate } = this.getSelectedMonthDateRange();
      const res = await window.ExpenseService.getExpenses({
        limit: 50,
        category: this.filterCategory,
        type: this.filterType,
        paymentMethod: this.filterPaymentMethod,
        search: this.searchQuery,
        startDate,
        endDate
      });

      if (this._filterRequestId !== filterReqId) return;

      if (res?.success) {
        this.expensesList = res.expenses || [];
        if (listContainer) {
          listContainer.innerHTML = this.renderTransactionCards(this.expensesList);
          this.bindTransactionActionButtons();
        }
        if (badge) {
          badge.textContent = `${this.expensesList.length} Records`;
        }
      } else {
        if (listContainer) {
          listContainer.innerHTML = this.renderTransactionCards(this.expensesList);
          this.bindTransactionActionButtons();
        }
        if (badge) {
          badge.textContent = `${this.expensesList.length} Records`;
        }
      }
    } catch (err) {
      if (this._filterRequestId !== filterReqId) return;
      console.warn('Filter expenses error:', err);
      if (listContainer) {
        listContainer.innerHTML = this.renderTransactionCards(this.expensesList);
        this.bindTransactionActionButtons();
      }
      if (badge) {
        badge.textContent = `${this.expensesList.length} Records`;
      }
    }
  },

  bindDeleteButtons() {
    this.bindTransactionActionButtons();
  },

  bindTransactionActionButtons() {
    const container = this.getContainer();
    if (!container) return;

    const inlineAddBtn = document.getElementById('btn-inline-add-expense');
    if (inlineAddBtn) {
      inlineAddBtn.onclick = () => {
        if (window.AppNavigation) window.AppNavigation.navigate('transaction-entry');
      };
    }

    const inlineSetupBtn = document.getElementById('btn-inline-setup-plan');
    if (inlineSetupBtn) {
      inlineSetupBtn.onclick = async () => {
        if (window.ProfileView) {
          window.ProfileView.selectedYear = this.selectedYear;
          window.ProfileView.selectedMonth = this.selectedMonth;
          const monthStr = `${this.selectedYear}-${String(this.selectedMonth).padStart(2, '0')}`;
          await window.ProfileView.loadMonthPlan(monthStr);
          window.ProfileView.render();
        }
        if (window.AppNavigation) window.AppNavigation.navigate('profile');
      };
    }

    container.querySelectorAll('.btn-view-expense').forEach(btn => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-id');
        if (id) this.openViewTransactionModal(id);
      };
    });

    container.querySelectorAll('.btn-edit-expense').forEach(btn => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-id');
        if (id) this.openEditTransactionModal(id);
      };
    });

    container.querySelectorAll('.btn-delete-expense').forEach(btn => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-id');
        if (id) this.openDeleteConfirmationModal(id);
      };
    });
  },

  getModalRoot() {
    let root = document.getElementById('fintrack-modal-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'fintrack-modal-root';
      document.body.appendChild(root);
    }
    return root;
  },

  closeTransactionModal() {
    const root = document.getElementById('fintrack-modal-root');
    if (root) {
      root.innerHTML = '';
    }
    if (this._modalEscHandler) {
      document.removeEventListener('keydown', this._modalEscHandler);
      this._modalEscHandler = null;
    }
  },

  formatDateForInput(dateValue) {
    if (!dateValue) return window.AppUtils.getTodayDateString();
    const d = new Date(dateValue);
    if (isNaN(d.getTime())) return window.AppUtils.getTodayDateString();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  },

  openViewTransactionModal(id) {
    const expense = (this.expensesList || []).find(item => String(item._id || item.id) === String(id));
    if (!expense) return;

    const category = expense.category || 'Others';
    const type = expense.type || 'Pocket Money';
    const paymentMethod = expense.paymentMethod || 'UPI';
    const dateStr = window.AppUtils.formatDate(expense.date);
    const color = window.AppCharts ? window.AppCharts.getCategoryColor(category) : '#6366f1';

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

    const root = this.getModalRoot();
    root.innerHTML = `
      <div class="ft-modal-backdrop" id="view-expense-modal" role="dialog" aria-modal="true" aria-labelledby="view-modal-title">
        <div class="ft-modal-card ft-modal-compact">
          <div class="ft-modal-header">
            <div class="ft-modal-title-wrap">
              <div class="ft-modal-icon view">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                  <circle cx="12" cy="12" r="3"></circle>
                </svg>
              </div>
              <div>
                <h3 id="view-modal-title">Transaction Details</h3>
                <p>${dateStr}</p>
              </div>
            </div>
            <button type="button" class="btn-icon ft-modal-close" id="btn-close-view-modal" aria-label="Close">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>

          <div class="ft-modal-body">
            <div class="ft-detail-hero">
              <div class="ft-detail-title">${window.AppUtils.escapeHtml(expense.title || 'Expense')}</div>
              <div class="ft-detail-amount font-mono">- ${window.AppUtils.formatCurrency(expense.amount)}</div>
            </div>

            <div class="ft-detail-grid">
              <div class="ft-detail-item">
                <span class="ft-detail-label">Category</span>
                <span class="ft-detail-val">
                  <span class="ft-detail-dot" style="background-color: ${color};"></span>
                  ${window.AppUtils.escapeHtml(category)}
                </span>
              </div>

              <div class="ft-detail-item">
                <span class="ft-detail-label">Expense Type</span>
                <span class="ft-detail-val">
                  <span class="txn-type-chip ${typeClass}">${typeIcon} ${window.AppUtils.escapeHtml(type)}</span>
                </span>
              </div>

              <div class="ft-detail-item">
                <span class="ft-detail-label">Payment Method</span>
                <span class="ft-detail-val font-mono">${window.AppUtils.escapeHtml(paymentMethod)}</span>
              </div>

              <div class="ft-detail-item">
                <span class="ft-detail-label">Date</span>
                <span class="ft-detail-val">${dateStr}</span>
              </div>
            </div>

            <div class="ft-detail-note-box">
              <span class="ft-detail-label">Notes</span>
              <p class="ft-detail-note-text ${expense.notes ? '' : 'empty'}">
                ${expense.notes ? window.AppUtils.escapeHtml(expense.notes) : 'No notes added for this transaction.'}
              </p>
            </div>
          </div>

          <div class="ft-modal-footer">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-view-close">Close</button>
            <button type="button" class="btn btn-primary btn-sm" id="btn-view-to-edit">Edit</button>
          </div>
        </div>
      </div>
    `;

    const backdrop = document.getElementById('view-expense-modal');
    const closeBtn = document.getElementById('btn-close-view-modal');
    const footerCloseBtn = document.getElementById('btn-view-close');
    const toEditBtn = document.getElementById('btn-view-to-edit');

    if (closeBtn) closeBtn.onclick = () => this.closeTransactionModal();
    if (footerCloseBtn) footerCloseBtn.onclick = () => this.closeTransactionModal();
    if (toEditBtn) {
      toEditBtn.onclick = () => {
        this.closeTransactionModal();
        this.openEditTransactionModal(id);
      };
    }
    if (backdrop) {
      backdrop.onclick = (e) => {
        if (e.target === backdrop) this.closeTransactionModal();
      };
    }

    this._modalEscHandler = (e) => {
      if (e.key === 'Escape') this.closeTransactionModal();
    };
    document.addEventListener('keydown', this._modalEscHandler);
  },

  openEditTransactionModal(id) {
    const expense = (this.expensesList || []).find(item => String(item._id || item.id) === String(id));
    if (!expense) return;

    const categoryOptions = [
      { value: 'Groceries', label: 'Groceries & Daily Essentials' },
      { value: 'Food & Dining', label: 'Food & Dining' },
      { value: 'Entertainment', label: 'Entertainment & OTT' },
      { value: 'Shopping', label: 'Shopping & Lifestyle' },
      { value: 'Bills & Utilities', label: 'Bills & Utilities' },
      { value: 'Transport', label: 'Transport & Fuel' },
      { value: 'Health', label: 'Health & Medical' },
      { value: 'Education', label: 'Education & Learning' },
      { value: 'Personal', label: 'Personal / P2P Transfer' },
      { value: 'Others', label: 'Others' }
    ];
    const currentCategory = expense.category || 'Others';
    if (!categoryOptions.some(opt => opt.value === currentCategory)) {
      categoryOptions.push({ value: currentCategory, label: currentCategory });
    }

    const paymentOptions = [
      { value: 'UPI', label: 'UPI (GPay / PhonePe / Paytm)' },
      { value: 'Cash', label: 'Cash' },
      { value: 'Credit Card', label: 'Credit Card' },
      { value: 'Debit Card', label: 'Debit Card' },
      { value: 'Net Banking', label: 'Net Banking' },
      { value: 'Others', label: 'Others' }
    ];
    const currentPayment = expense.paymentMethod || 'UPI';
    if (!paymentOptions.some(opt => opt.value === currentPayment)) {
      paymentOptions.push({ value: currentPayment, label: currentPayment });
    }

    const typeOptions = [
      { value: 'Pocket Money', label: '👜 Pocket Money' },
      { value: 'Wish', label: '✨ Wish' },
      { value: 'EMI', label: '🏦 EMI' },
      { value: 'Investment', label: '📈 Investment' }
    ];
    const currentType = expense.type || 'Pocket Money';
    const formattedDate = this.formatDateForInput(expense.date);

    const root = this.getModalRoot();
    root.innerHTML = `
      <div class="ft-modal-backdrop" id="edit-expense-modal" role="dialog" aria-modal="true" aria-labelledby="edit-modal-title">
        <div class="ft-modal-card ft-modal-compact">
          <div class="ft-modal-header">
            <div class="ft-modal-title-wrap">
              <div class="ft-modal-icon edit">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                </svg>
              </div>
              <div>
                <h3 id="edit-modal-title">Edit Transaction</h3>
                <p>Update details & save</p>
              </div>
            </div>
            <button type="button" class="btn-icon ft-modal-close" id="btn-close-edit-modal" aria-label="Close">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>

          <form id="edit-expense-form">
            <div class="ft-modal-body">
              <div class="form-group">
                <label class="form-label" for="edit-expense-title">Expense Title / Description *</label>
                <input
                  type="text"
                  id="edit-expense-title"
                  name="title"
                  class="form-input"
                  value="${window.AppUtils.escapeHtml(expense.title || '')}"
                  maxlength="100"
                  required
                />
              </div>

              <div class="ft-modal-grid-2">
                <div class="form-group">
                  <label class="form-label" for="edit-expense-amount">Amount (₹) *</label>
                  <div class="input-affix-wrapper">
                    <span class="affix-prefix">₹</span>
                    <input
                      type="number"
                      id="edit-expense-amount"
                      name="amount"
                      class="form-input font-mono font-semibold"
                      value="${Number(expense.amount) || 0}"
                      min="0.01"
                      step="any"
                      required
                    />
                  </div>
                </div>

                <div class="form-group">
                  <label class="form-label" for="edit-expense-date">Date *</label>
                  <input
                    type="date"
                    id="edit-expense-date"
                    name="date"
                    class="form-input"
                    value="${formattedDate}"
                    required
                  />
                </div>
              </div>

              <div class="ft-modal-grid-2">
                <div class="form-group">
                  <label class="form-label" for="edit-expense-category">Category *</label>
                  <select id="edit-expense-category" name="category" class="form-select">
                    ${categoryOptions.map(opt => `
                      <option value="${window.AppUtils.escapeHtml(opt.value)}" ${opt.value === currentCategory ? 'selected' : ''}>
                        ${window.AppUtils.escapeHtml(opt.label)}
                      </option>
                    `).join('')}
                  </select>
                </div>

                <div class="form-group">
                  <label class="form-label" for="edit-expense-type">Expense Type *</label>
                  <select id="edit-expense-type" name="type" class="form-select font-semibold">
                    ${typeOptions.map(opt => `
                      <option value="${window.AppUtils.escapeHtml(opt.value)}" ${opt.value === currentType ? 'selected' : ''}>
                        ${window.AppUtils.escapeHtml(opt.label)}
                      </option>
                    `).join('')}
                  </select>
                </div>
              </div>

              <div class="ft-modal-grid-2">
                <div class="form-group">
                  <label class="form-label" for="edit-expense-payment">Payment Method *</label>
                  <select id="edit-expense-payment" name="paymentMethod" class="form-select">
                    ${paymentOptions.map(opt => `
                      <option value="${window.AppUtils.escapeHtml(opt.value)}" ${opt.value === currentPayment ? 'selected' : ''}>
                        ${window.AppUtils.escapeHtml(opt.label)}
                      </option>
                    `).join('')}
                  </select>
                </div>

                <div class="form-group">
                  <label class="form-label" for="edit-expense-notes">Notes (Optional)</label>
                  <input
                    type="text"
                    id="edit-expense-notes"
                    name="notes"
                    class="form-input"
                    value="${window.AppUtils.escapeHtml(expense.notes || '')}"
                    maxlength="250"
                    placeholder="Add a note or store detail"
                  />
                </div>
              </div>
            </div>

            <div class="ft-modal-footer">
              <button type="button" class="btn btn-secondary btn-sm" id="btn-cancel-edit-modal">Cancel</button>
              <button type="submit" class="btn btn-primary btn-sm" id="btn-save-edit-expense">Save Changes</button>
            </div>
          </form>
        </div>
      </div>
    `;

    const backdrop = document.getElementById('edit-expense-modal');
    const closeBtn = document.getElementById('btn-close-edit-modal');
    const cancelBtn = document.getElementById('btn-cancel-edit-modal');
    const form = document.getElementById('edit-expense-form');
    const saveBtn = document.getElementById('btn-save-edit-expense');

    if (closeBtn) closeBtn.onclick = () => this.closeTransactionModal();
    if (cancelBtn) cancelBtn.onclick = () => this.closeTransactionModal();
    if (backdrop) {
      backdrop.onclick = (e) => {
        if (e.target === backdrop) this.closeTransactionModal();
      };
    }

    this._modalEscHandler = (e) => {
      if (e.key === 'Escape') this.closeTransactionModal();
    };
    document.addEventListener('keydown', this._modalEscHandler);

    if (form) {
      form.onsubmit = async (e) => {
        e.preventDefault();
        const title = form.elements['title'].value.trim();
        const amount = parseFloat(form.elements['amount'].value);
        const category = form.elements['category'].value;
        const type = form.elements['type'].value;
        const paymentMethod = form.elements['paymentMethod'].value;
        const date = form.elements['date'].value;
        const notes = form.elements['notes'].value.trim();

        if (!title || isNaN(amount) || amount <= 0) {
          window.Toast.show('Invalid Input', 'Please provide a valid title and positive amount.', 'warning');
          return;
        }

        try {
          if (saveBtn) {
            saveBtn.disabled = true;
            saveBtn.textContent = 'Saving...';
          }

          await window.ExpenseService.updateExpense(id, {
            title,
            amount,
            category,
            type,
            paymentMethod,
            date,
            notes
          });

          this.closeTransactionModal();
          window.Toast.show('Transaction Updated!', `Updated ${title} (${window.AppUtils.formatCurrency(amount)}).`, 'success');
          await this.loadDashboardData();
        } catch (err) {
          console.error('Update expense error:', err);
          window.Toast.show('Update Failed', err.message || 'Failed to update transaction.', 'error');
          if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.textContent = 'Save Changes';
          }
        }
      };
    }
  },

  openDeleteConfirmationModal(id) {
    const expense = (this.expensesList || []).find(item => String(item._id || item.id) === String(id));
    const title = expense?.title || 'this transaction';
    const amount = Number(expense?.amount) || 0;
    const dateLabel = expense?.date ? window.AppUtils.formatDate(expense.date) : '';

    const root = this.getModalRoot();
    root.innerHTML = `
      <div class="ft-modal-backdrop" id="delete-expense-modal" role="dialog" aria-modal="true" aria-labelledby="delete-modal-title">
        <div class="ft-modal-card ft-modal-confirm">
          <div class="ft-modal-header">
            <div class="ft-modal-title-wrap">
              <div class="ft-modal-icon danger">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                  <line x1="12" y1="9" x2="12" y2="13"></line>
                  <line x1="12" y1="17" x2="12.01" y2="17"></line>
                </svg>
              </div>
              <div>
                <h3 id="delete-modal-title">Delete Transaction?</h3>
                <p>This action cannot be undone</p>
              </div>
            </div>
            <button type="button" class="btn-icon ft-modal-close" id="btn-close-delete-modal" aria-label="Close">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>

          <div class="ft-modal-body">
            <div class="ft-delete-preview">
              <div class="ft-delete-preview-info">
                <span class="ft-delete-preview-title">${window.AppUtils.escapeHtml(title)}</span>
                ${dateLabel ? `<span class="ft-delete-preview-date">${dateLabel}</span>` : ''}
              </div>
              <span class="ft-delete-preview-amount font-mono">- ${window.AppUtils.formatCurrency(amount)}</span>
            </div>
            <p class="ft-delete-warning-text">
              Deleting this record will permanently remove it and recalculate your monthly totals and charts.
            </p>
          </div>

          <div class="ft-modal-footer">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-cancel-delete-modal">Cancel</button>
            <button type="button" class="btn btn-danger-premium btn-sm" id="btn-confirm-delete-expense">Yes, Delete</button>
          </div>
        </div>
      </div>
    `;

    const backdrop = document.getElementById('delete-expense-modal');
    const closeBtn = document.getElementById('btn-close-delete-modal');
    const cancelBtn = document.getElementById('btn-cancel-delete-modal');
    const confirmBtn = document.getElementById('btn-confirm-delete-expense');

    if (closeBtn) closeBtn.onclick = () => this.closeTransactionModal();
    if (cancelBtn) cancelBtn.onclick = () => this.closeTransactionModal();
    if (backdrop) {
      backdrop.onclick = (e) => {
        if (e.target === backdrop) this.closeTransactionModal();
      };
    }

    this._modalEscHandler = (e) => {
      if (e.key === 'Escape') this.closeTransactionModal();
    };
    document.addEventListener('keydown', this._modalEscHandler);

    if (confirmBtn) {
      confirmBtn.onclick = async () => {
        try {
          confirmBtn.disabled = true;
          confirmBtn.textContent = 'Deleting...';

          await window.ExpenseService.deleteExpense(id);
          this.closeTransactionModal();
          window.Toast.show('Deleted', 'Expense deleted.', 'info');
          await this.loadDashboardData();
        } catch (err) {
          console.error('Delete expense error:', err);
          window.Toast.show('Error', err.message || 'Failed to delete expense.', 'error');
          confirmBtn.disabled = false;
          confirmBtn.textContent = 'Yes, Delete';
        }
      };
    }
  },

  getSalaryEyeSvg(isVisible) {
    if (isVisible) {
      return `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1">
          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
          <line x1="1" y1="1" x2="23" y2="23"></line>
        </svg>
      `;
    }
    return `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
        <circle cx="12" cy="12" r="3"></circle>
      </svg>
    `;
  },

  updateSalaryPrivacyUI() {
    const valueEl = document.getElementById('salary-value-display');
    const btnEl = document.getElementById('btn-toggle-salary-visibility');
    const totalIncome = Number(this.summaryData?.totalMonthlyIncome) || 0;
    const hasSalaryEntered = totalIncome > 0;
    const isMasked = hasSalaryEntered && !this.isSalaryVisible;

    if (valueEl) {
      valueEl.textContent = isMasked ? '₹XXXXX' : window.AppUtils.formatCurrency(totalIncome);
      valueEl.classList.toggle('salary-masked', isMasked);
    }

    if (btnEl) {
      btnEl.classList.toggle('hidden', !hasSalaryEntered);
      btnEl.innerHTML = this.getSalaryEyeSvg(this.isSalaryVisible);
      btnEl.title = this.isSalaryVisible ? 'Hide salary' : 'Show salary';
      btnEl.setAttribute('aria-label', this.isSalaryVisible ? 'Hide salary' : 'Show salary');
    }
  },

  closeRatioTooltips() {
    const root = this.getContainer() || document;
    root.querySelectorAll('.ratio-tooltip').forEach(tip => tip.classList.add('hidden'));
    root.querySelectorAll('.ratio-info-btn').forEach(btn => {
      btn.classList.remove('active');
      btn.setAttribute('aria-expanded', 'false');
    });
    root.querySelectorAll('.ratio-breakdown-col').forEach(col => col.classList.remove('is-tooltip-open'));
  },

  bindRatioInfoTooltips(container) {
    const infoButtons = container.querySelectorAll('.ratio-info-btn');
    infoButtons.forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const key = btn.getAttribute('data-ratio-info');
        const tooltip = key ? document.getElementById(`ratio-tooltip-${key}`) : null;
        if (!tooltip) return;

        const isOpening = tooltip.classList.contains('hidden');
        this.closeRatioTooltips();

        if (isOpening) {
          tooltip.classList.remove('hidden');
          btn.classList.add('active');
          btn.setAttribute('aria-expanded', 'true');
          const parentCol = container.querySelector(`.ratio-breakdown-col[data-ratio-col="${key}"]`);
          if (parentCol) parentCol.classList.add('is-tooltip-open');
        }
      };
    });

    if (!this._ratioTooltipDocBound) {
      this._ratioTooltipDocBound = true;
      document.addEventListener('click', (e) => {
        const target = e.target;
        if (target && typeof target.closest === 'function' && target.closest('.col-title-wrap')) {
          return;
        }
        this.closeRatioTooltips();
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          this.closeRatioTooltips();
        }
      });
    }
  },

  openSalaryPasswordModal() {
    let showPwd = false;
    const root = this.getModalRoot();
    root.innerHTML = `
      <div class="ft-modal-backdrop" id="salary-password-modal" role="dialog" aria-modal="true" aria-labelledby="salary-modal-title">
        <div class="ft-modal-card ft-modal-compact ft-modal-confirm">
          <div class="ft-modal-header">
            <div class="ft-modal-title-wrap">
              <div class="ft-modal-icon edit">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                  <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                </svg>
              </div>
              <div>
                <h3 id="salary-modal-title">Verify Password</h3>
                <p>Enter your login password to view salary</p>
              </div>
            </div>
            <button type="button" class="btn-icon ft-modal-close" id="btn-close-salary-modal" aria-label="Close">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>

          <form id="salary-verify-form">
            <div class="ft-modal-body">
              <div id="salary-pwd-error" class="ft-modal-error hidden" role="alert"></div>

              <div class="form-group">
                <label class="form-label" for="salary-verify-password">Login Password *</label>
                <div class="password-input-wrapper">
                  <input
                    type="password"
                    id="salary-verify-password"
                    name="password"
                    class="form-input"
                    placeholder="Enter your account password"
                    autocomplete="current-password"
                    required
                  />
                  <button type="button" class="password-toggle-btn" id="btn-toggle-salary-pwd" aria-label="Toggle password visibility">
                    ${this.getSalaryEyeSvg(false)}
                  </button>
                </div>
              </div>
            </div>

            <div class="ft-modal-footer">
              <button type="button" class="btn btn-secondary btn-sm" id="btn-cancel-salary-modal">Cancel</button>
              <button type="submit" class="btn btn-primary btn-sm" id="btn-submit-salary-verify">Show Salary</button>
            </div>
          </form>
        </div>
      </div>
    `;

    const backdrop = document.getElementById('salary-password-modal');
    const closeBtn = document.getElementById('btn-close-salary-modal');
    const cancelBtn = document.getElementById('btn-cancel-salary-modal');
    const form = document.getElementById('salary-verify-form');
    const pwdInput = document.getElementById('salary-verify-password');
    const toggleBtn = document.getElementById('btn-toggle-salary-pwd');
    const errorEl = document.getElementById('salary-pwd-error');
    const submitBtn = document.getElementById('btn-submit-salary-verify');

    if (closeBtn) closeBtn.onclick = () => this.closeTransactionModal();
    if (cancelBtn) cancelBtn.onclick = () => this.closeTransactionModal();
    if (backdrop) {
      backdrop.onclick = (e) => {
        if (e.target === backdrop) this.closeTransactionModal();
      };
    }

    this._modalEscHandler = (e) => {
      if (e.key === 'Escape') this.closeTransactionModal();
    };
    document.addEventListener('keydown', this._modalEscHandler);

    if (toggleBtn && pwdInput) {
      toggleBtn.onclick = () => {
        showPwd = !showPwd;
        pwdInput.type = showPwd ? 'text' : 'password';
        toggleBtn.innerHTML = this.getSalaryEyeSvg(showPwd);
      };
    }

    setTimeout(() => pwdInput?.focus(), 40);

    if (form) {
      form.onsubmit = async (e) => {
        e.preventDefault();
        const password = pwdInput?.value || '';

        if (!password) {
          if (errorEl) {
            errorEl.textContent = 'Please enter your login password.';
            errorEl.classList.remove('hidden');
          }
          return;
        }

        try {
          if (errorEl) errorEl.classList.add('hidden');
          if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Verifying...';
          }

          await window.AuthService.verifyPassword(password);
          this.isSalaryVisible = true;
          this.closeTransactionModal();
          this.updateSalaryPrivacyUI();
        } catch (err) {
          if (errorEl) {
            errorEl.textContent = err.message || 'Incorrect password. Please try again.';
            errorEl.classList.remove('hidden');
          }
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Show Salary';
          }
          if (pwdInput) {
            pwdInput.focus();
            pwdInput.select();
          }
        }
      };
    }
  }
};
