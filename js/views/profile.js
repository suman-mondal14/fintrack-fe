/**
 * Profile & Financial Planning View Controller
 * Fully integrated with expense-tracker-be (/api/auth/profile & /api/finances)
 * Supports Month-wise Financial Planning, Month Navigator, and Cloud Sync
 */

window.ProfileView = {
  container: null,
  selectedYear: new Date().getFullYear(),
  selectedMonth: new Date().getMonth() + 1, // 1-12
  hasPlanForSelectedMonth: false,
  hasPriorPlanForSelectedMonth: false,
  savedMonthIncome: 0,
  currentMonthIncome: 0,
  currentMonthPocketMoney: 0,
  tempEmis: [],
  tempInvestments: [],
  tempWishExpenses: [],
  isLoading: false,
  isSalaryUnlocked: false,
  _modalEscHandler: null,
  _hasLoadedSessionData: false,
  _loadPromise: null,

  monthNames: [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ],

  getContainer() {
    if (!this.container) {
      this.container = document.getElementById('profile-view');
    }
    return this.container;
  },

  getSelectedMonthString() {
    return `${this.selectedYear}-${String(this.selectedMonth).padStart(2, '0')}`;
  },

  getSelectedMonthLabel() {
    return `${this.monthNames[this.selectedMonth - 1]} ${this.selectedYear}`;
  },

  isCurrentMonth() {
    const now = new Date();
    return this.selectedYear === now.getFullYear() && this.selectedMonth === (now.getMonth() + 1);
  },

  isPastMonth() {
    const now = new Date();
    const curY = now.getFullYear();
    const curM = now.getMonth() + 1;
    return this.selectedYear < curY || (this.selectedYear === curY && this.selectedMonth < curM);
  },

  reset() {
    const now = new Date();
    this.selectedYear = now.getFullYear();
    this.selectedMonth = now.getMonth() + 1;
    this.hasPlanForSelectedMonth = false;
    this.hasPriorPlanForSelectedMonth = false;
    this.savedMonthIncome = 0;
    this.currentMonthIncome = 0;
    this.currentMonthPocketMoney = 0;
    this.tempEmis = [];
    this.tempInvestments = [];
    this.tempWishExpenses = [];
    this.isLoading = false;
    this.isSalaryUnlocked = false;
    this._hasLoadedSessionData = false;
    this._loadPromise = null;
    this.closeSalaryPasswordModal();
  },

  async init() {
    this.getContainer();
    // Default to current year & month on initial open
    const now = new Date();
    this.selectedYear = now.getFullYear();
    this.selectedMonth = now.getMonth() + 1;

    await this.loadAllBackendData();
    this.render();
  },

  /**
   * Load personal details and financial profile for selected month from backend APIs
   */
  async loadAllBackendData() {
    if (!window.AuthService || !window.AuthService.isAuthenticated()) {
      return;
    }

    if (this._loadPromise) {
      return this._loadPromise;
    }

    this._loadPromise = (async () => {
      try {
        this.isLoading = true;
        this.renderProfileSkeleton();

        // 1. Fetch Personal Details (GET /api/auth/profile)
        await window.AuthService.fetchProfile().catch(e => console.warn('Auth profile fetch:', e.message));

        // 2. Fetch Financial Plan for selected month (GET /api/finances?month=YYYY-MM)
        await this.loadMonthPlan(this.getSelectedMonthString());
      } finally {
        this.isLoading = false;
        this._loadPromise = null;
        const activeEl = document.activeElement;
        const isTyping = activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA') && activeEl.closest('#profile-view');
        if (!isTyping) {
          this.render();
        }
      }
    })();

    return this._loadPromise;
  },

  findLatestPriorPlan(plans, targetMonthStr) {
    if (!Array.isArray(plans) || !targetMonthStr) return null;
    return plans.find(p => p && typeof p.month === 'string' && p.month < targetMonthStr) || null;
  },

  /**
   * Fetch plan specifically for a given YYYY-MM
   * @param {string} monthStr
   */
  async loadMonthPlan(monthStr) {
    try {
      const planRes = await window.FinancialService.getMonthPlan(monthStr);

      if (planRes && planRes.success) {
        this._hasLoadedSessionData = true;
      }

      if (planRes && planRes.hasProfile && planRes.profile) {
        const p = planRes.profile;
        const loadedIncome = Number(p.monthlyIncome) || 0;
        this.hasPlanForSelectedMonth = true;
        this.hasPriorPlanForSelectedMonth = false;
        this.savedMonthIncome = loadedIncome;
        this.currentMonthIncome = loadedIncome;
        this.currentMonthPocketMoney = Number(p.pocketMoneyAllocation) || 0;
        this.tempEmis = Array.isArray(p.emis) ? JSON.parse(JSON.stringify(p.emis)) : [];
        this.tempInvestments = Array.isArray(p.investments) ? JSON.parse(JSON.stringify(p.investments)) : [];
        this.tempWishExpenses = Array.isArray(p.wishExpenses) ? JSON.parse(JSON.stringify(p.wishExpenses)) : [];
      } else {
        // No plan yet configured for this specific month
        this.hasPlanForSelectedMonth = false;
        this.savedMonthIncome = 0;
        this.currentMonthIncome = 0;
        this.currentMonthPocketMoney = 0;
        this.tempEmis = [];
        this.tempInvestments = [];
        this.tempWishExpenses = [];

        const [yNum, mNum] = String(monthStr || '').split('-').map(Number);
        const now = new Date();
        const isPastSelected = yNum && mNum
          ? (yNum < now.getFullYear() || (yNum === now.getFullYear() && mNum < (now.getMonth() + 1)))
          : this.isPastMonth();
        const canGoPrev = (window.AuthService && yNum && mNum)
          ? window.AuthService.canGoPreviousMonth(yNum, mNum)
          : true;

        if (!isPastSelected && canGoPrev && window.FinancialService.getProfileHistory) {
          const historyRes = await window.FinancialService.getProfileHistory(1, 60).catch(() => null);
          this.hasPriorPlanForSelectedMonth = Boolean(this.findLatestPriorPlan(historyRes?.plans, monthStr));
        } else {
          this.hasPriorPlanForSelectedMonth = false;
        }
      }
    } catch (err) {
      console.warn('Error loading month plan:', err.message);
      this.hasPlanForSelectedMonth = false;
      this.hasPriorPlanForSelectedMonth = false;
    }
  },

  /**
   * Change selected month and refresh profile data
   * @param {number} delta - (-1 for previous month, +1 for next month)
   */
  async changeMonth(delta) {
    if (delta === -1) {
      if (window.AuthService && !window.AuthService.canGoPreviousMonth(this.selectedYear, this.selectedMonth)) {
        const creationMonthLabel = window.AuthService.getAccountCreationMonthLabel();
        window.Toast.show('Month Restricted', `Your account was created in ${creationMonthLabel}. You cannot navigate to earlier months.`, 'warning');
        return;
      }
      if (this.selectedMonth === 1) {
        this.selectedMonth = 12;
        this.selectedYear -= 1;
      } else {
        this.selectedMonth -= 1;
      }
    } else if (delta === 1) {
      if (this.selectedMonth === 12) {
        this.selectedMonth = 1;
        this.selectedYear += 1;
      } else {
        this.selectedMonth += 1;
      }
    }

    const reqId = (this._planRequestId || 0) + 1;
    this._planRequestId = reqId;
    const monthStr = this.getSelectedMonthString();

    this.isLoading = true;
    this.renderProfileSkeleton();
    try {
      await this.loadMonthPlan(monthStr);
    } finally {
      if (this._planRequestId === reqId) {
        this.isLoading = false;
        this.render();
      }
    }
  },

  /**
   * Reset to current calendar month
   */
  async jumpToCurrentMonth() {
    const now = new Date();
    this.selectedYear = now.getFullYear();
    this.selectedMonth = now.getMonth() + 1;

    const reqId = (this._planRequestId || 0) + 1;
    this._planRequestId = reqId;

    this.isLoading = true;
    this.renderProfileSkeleton();
    try {
      await this.loadMonthPlan(this.getSelectedMonthString());
    } finally {
      if (this._planRequestId === reqId) {
        this.isLoading = false;
        this.render();
      }
    }
  },

  /**
   * Copy financial structure from previous month or latest configured plan
   */
  async copyFromPreviousMonth() {
    if (this.isPastMonth()) {
      window.Toast.show('Past Month Restricted', 'Plans can only be configured for the current and upcoming months.', 'warning');
      return;
    }

    try {
      this.isLoading = true;
      this.renderProfileSkeleton();

      // 1. Try immediate preceding month
      let prevM = this.selectedMonth - 1;
      let prevY = this.selectedYear;
      if (prevM === 0) {
        prevM = 12;
        prevY -= 1;
      }
      const prevMonthStr = `${prevY}-${String(prevM).padStart(2, '0')}`;

      let sourceProfile = null;
      let sourceLabel = '';

      const prevPlanRes = await window.FinancialService.getMonthPlan(prevMonthStr);
      if (prevPlanRes && prevPlanRes.hasProfile && prevPlanRes.profile) {
        sourceProfile = prevPlanRes.profile;
        sourceLabel = `${this.monthNames[prevM - 1]} ${prevY}`;
      } else {
        // 2. Fall back to the most recent plan strictly before the selected month
        const targetMonthStr = this.getSelectedMonthString();
        const historyRes = await window.FinancialService.getProfileHistory(1, 60);
        const priorPlan = this.findLatestPriorPlan(historyRes?.plans, targetMonthStr);
        if (priorPlan) {
          sourceProfile = priorPlan;
          sourceLabel = priorPlan.month || 'Recent Plan';
        }
      }

      if (!sourceProfile) {
        this.isLoading = false;
        this.render();
        window.Toast.show('No Prior Plan Found', 'No earlier financial plan exists in your account to copy from. Please configure this month below.', 'warning');
        return;
      }

      // Copy values into current working state
      this.currentMonthIncome = Number(sourceProfile.monthlyIncome) || 0;
      this.currentMonthPocketMoney = Number(sourceProfile.pocketMoneyAllocation) || 0;
      this.tempEmis = Array.isArray(sourceProfile.emis) ? JSON.parse(JSON.stringify(sourceProfile.emis)) : [];
      this.tempInvestments = Array.isArray(sourceProfile.investments) ? JSON.parse(JSON.stringify(sourceProfile.investments)) : [];
      this.tempWishExpenses = Array.isArray(sourceProfile.wishExpenses) ? JSON.parse(JSON.stringify(sourceProfile.wishExpenses)) : [];

      this.isLoading = false;
      this.render();
      window.Toast.show('Plan Copied!', `Filled structure from ${sourceLabel}. Adjust amounts as needed and tap "Save" to finalize for ${this.getSelectedMonthLabel()}.`, 'success', 4000);
    } catch (err) {
      console.error('Copy plan error:', err);
      this.isLoading = false;
      this.render();
      window.Toast.show('Copy Error', 'Failed to copy plan from prior month.', 'error');
    }
  },

  renderProfileSkeleton() {
    const container = this.getContainer();
    if (!container) return;

    const isCurrent = this.isCurrentMonth();
    const monthLabel = this.getSelectedMonthLabel();
    const canGoPrev = window.AuthService ? window.AuthService.canGoPreviousMonth(this.selectedYear, this.selectedMonth) : true;
    const creationMonthLabel = window.AuthService ? window.AuthService.getAccountCreationMonthLabel() : '';

    const sectionSkeleton = `
      <div class="card">
        <div class="card-header">
          <div style="flex: 1; display: flex; flex-direction: column; gap: 0.4rem;">
            <span class="skeleton skeleton-line" style="width: 48%; height: 17px;"></span>
            <span class="skeleton skeleton-line" style="width: 68%; height: 12px;"></span>
          </div>
          <span class="skeleton skeleton-pill" style="width: 72px; height: 22px;"></span>
        </div>
        <div style="display: flex; flex-direction: column; gap: 0.75rem;">
          <span class="skeleton skeleton-line" style="width: 100%; height: 38px; border-radius: var(--radius-md);"></span>
          <div class="grid-cols-2">
            <span class="skeleton skeleton-line" style="width: 100%; height: 38px; border-radius: var(--radius-md);"></span>
            <span class="skeleton skeleton-line" style="width: 100%; height: 38px; border-radius: var(--radius-md);"></span>
          </div>
        </div>
      </div>
    `;

    container.innerHTML = `
      <div class="profile-container" aria-busy="true">
        <div class="profile-hero">
          <div class="profile-hero-left">
            <span class="skeleton-dark skeleton-circle" style="width: 54px; height: 54px;"></span>
            <div style="display: flex; flex-direction: column; gap: 0.45rem;">
              <span class="skeleton-dark skeleton-line" style="width: 140px; height: 18px;"></span>
              <span class="skeleton-dark skeleton-line" style="width: 190px; height: 12px;"></span>
            </div>
          </div>
          <div class="profile-hero-actions">
            <span class="skeleton-dark skeleton-pill" style="width: 86px; height: 32px; border-radius: var(--radius-md);"></span>
          </div>
        </div>

        <div class="profile-month-bar">
          <div class="profile-month-nav">
            <button
              type="button"
              class="btn-icon month-nav-btn ${!canGoPrev ? 'disabled' : ''}"
              id="btn-profile-prev-month"
              title="${!canGoPrev ? `Account created in ${creationMonthLabel}. Cannot view earlier months.` : 'Previous Month'}"
              ${!canGoPrev ? 'disabled' : ''}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <polyline points="15 18 9 12 15 6"></polyline>
              </svg>
            </button>
            <div class="profile-month-display">
              <div class="profile-month-title">
                <span class="month-name font-semibold">${monthLabel}</span>
                ${isCurrent ? '<span class="badge badge-primary current-tag">Current Month</span>' : ''}
              </div>
              <span class="month-subtitle text-secondary">Loading financial plan...</span>
            </div>
            <button type="button" class="btn-icon month-nav-btn" id="btn-profile-next-month" title="Next Month">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <polyline points="9 18 15 12 9 6"></polyline>
              </svg>
            </button>
          </div>
        </div>

        <div class="profile-layout-grid profile-layout-single">
          <div class="flex flex-col gap-6">
            ${sectionSkeleton}
            ${sectionSkeleton}
            ${sectionSkeleton}
          </div>

          <!-- Monthly Budget Balance skeleton card commented out
          <div class="financial-summary-card">
            <div class="summary-header">
              <h3>Monthly Budget Balance</h3>
              <p>Loading for ${monthLabel}...</p>
            </div>
            ${Array.from({ length: 6 }, () => `
              <div class="summary-row">
                <span class="skeleton-dark skeleton-line" style="width: 48%; height: 12px;"></span>
                <span class="skeleton-dark skeleton-line" style="width: 24%; height: 13px;"></span>
              </div>
            `).join('')}
          </div>
          -->
        </div>
      </div>
    `;

    const btnPrevMonth = document.getElementById('btn-profile-prev-month');
    const btnNextMonth = document.getElementById('btn-profile-next-month');
    if (btnPrevMonth) btnPrevMonth.onclick = () => this.changeMonth(-1);
    if (btnNextMonth) btnNextMonth.onclick = () => this.changeMonth(1);
  },

  render() {
    if (this.isLoading) {
      this.renderProfileSkeleton();
      return;
    }
    const container = this.getContainer();
    if (!container) return;

    const profile = window.AppState.profile || {};
    const personal = profile.personal || {};
    const income = this.currentMonthIncome;
    const pocketMoney = this.currentMonthPocketMoney;

    const totalEmis = this.calculateEmiTotal();
    const totalInvestments = this.calculateInvestmentTotal();
    const totalWish = this.calculateWishTotal();
    const totalCommitted = totalEmis + totalInvestments + pocketMoney + totalWish;
    const unallocated = income - totalCommitted;

    const isCurrent = this.isCurrentMonth();
    const isPast = this.isPastMonth();
    const monthLabel = this.getSelectedMonthLabel();

    const canCopyFromPriorPlan = !this.hasPlanForSelectedMonth && !isPast && this.hasPriorPlanForSelectedMonth;
    const hasSalaryConfigured = Number(this.savedMonthIncome) > 0;
    const isSalaryLocked = hasSalaryConfigured && !this.isSalaryUnlocked;

    // Account creation date restriction & joined label
    const canGoPrev = window.AuthService ? window.AuthService.canGoPreviousMonth(this.selectedYear, this.selectedMonth) : true;
    const creationMonthLabel = window.AuthService ? window.AuthService.getAccountCreationMonthLabel() : '';
    const rawCreatedDate = personal.createdAt
      ? new Date(personal.createdAt)
      : (window.AuthService && typeof window.AuthService.getAccountCreationDate === 'function'
        ? window.AuthService.getAccountCreationDate()
        : null);
    const joinedDateLabel = rawCreatedDate && !isNaN(rawCreatedDate.getTime())
      ? `${String(rawCreatedDate.getDate()).padStart(2, '0')} ${this.monthNames[rawCreatedDate.getMonth()].slice(0, 3)} ${rawCreatedDate.getFullYear()}`
      : '';

    container.innerHTML = `
      <div class="profile-container">
        <!-- PROFILE HERO -->
        <div class="profile-hero">
          <div class="profile-hero-left">
            <div class="profile-avatar-large" id="profile-avatar-badge">
              ${window.AppUtils.getInitials(personal.name || 'User')}
            </div>
            <div class="profile-hero-meta">
              <h2 id="profile-display-name">${window.AppUtils.escapeHtml(personal.name || 'Your Profile')}</h2>
              <p class="text-secondary" id="profile-display-email">${window.AppUtils.escapeHtml(personal.email || 'Configure your personal & financial details')}</p>
              ${joinedDateLabel ? `<p class="profile-joined-date" id="profile-joined-date">Joined on : <span>${window.AppUtils.escapeHtml(joinedDateLabel)}</span></p>` : ''}
            </div>
          </div>
          <div class="profile-hero-actions">
            <button type="button" id="btn-profile-logout" class="btn btn-secondary btn-sm" title="Log out from your cloud account">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                <polyline points="16 17 21 12 16 7"></polyline>
                <line x1="21" y1="12" x2="9" y2="12"></line>
              </svg>
              Sign Out
            </button>
            ${isPast ? `
              <span class="badge badge-secondary">Past Month (Read-Only)</span>
            ` : `
              <button type="button" id="btn-save-profile-top" class="btn btn-primary btn-sm">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
                  <polyline points="17 21 17 13 7 13 7 21"></polyline>
                  <polyline points="7 3 7 8 15 8"></polyline>
                </svg>
                Save Plan
              </button>
            `}
          </div>
        </div>

        <!-- MONTH NAVIGATOR BAR (SHOW CURRENT MONTH & NAVIGATE MONTHS) -->
        <div class="profile-month-bar">
          <div class="profile-month-nav">
            <button
              type="button"
              class="btn-icon month-nav-btn ${!canGoPrev ? 'disabled' : ''}"
              id="btn-profile-prev-month"
              title="${!canGoPrev ? `Account created in ${creationMonthLabel}. Cannot view earlier months.` : 'Previous Month'}"
              ${!canGoPrev ? 'disabled' : ''}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <polyline points="15 18 9 12 15 6"></polyline>
              </svg>
            </button>

            <div class="profile-month-display">
              <div class="profile-month-title">
                <span class="month-name font-semibold">${monthLabel}</span>
                ${isCurrent ? '<span class="badge badge-primary current-tag">Current Month</span>' : ''}
              </div>
              <span class="month-subtitle text-secondary">
                ${this.hasPlanForSelectedMonth
                  ? (isPast
                    ? `Financial plan for ${monthLabel}`
                    : `Active financial plan for ${monthLabel}`)
                  : (isPast
                    ? `No plan was configured for ${monthLabel}`
                    : `No plan configured yet for ${monthLabel}`)}
              </span>
            </div>

            <button type="button" class="btn-icon month-nav-btn" id="btn-profile-next-month" title="Next Month">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <polyline points="9 18 15 12 9 6"></polyline>
              </svg>
            </button>
          </div>
        </div>

        ${(!isCurrent || canCopyFromPriorPlan) ? `
          <div class="profile-month-outside-actions">
            ${!isCurrent ? `
              <button type="button" class="btn btn-secondary btn-sm btn-jump-current-month" id="btn-jump-current-month" title="Go to Current Month">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="10"></circle>
                  <polyline points="12 6 12 12 16 14"></polyline>
                </svg>
                Go to Current Month
              </button>
            ` : ''}

            ${canCopyFromPriorPlan ? `
              <button type="button" class="btn btn-secondary btn-sm btn-copy-plan" id="btn-copy-prev-plan" title="Copy income, EMIs & investments from earlier month">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                </svg>
                Copy from Prior Month
              </button>
            ` : ''}
          </div>
        ` : ''}

        ${isPast ? `
          <div class="auth-alert" style="background-color: var(--amber-50); border: 1px solid rgba(217, 119, 6, 0.25); color: #92400e; margin-bottom: 1rem;">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink: 0;">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="8" x2="12" y2="12"></line>
              <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
            <div>
              <strong>Past Month (Read-Only):</strong> Financial plans can only be configured for the current and upcoming months.
            </div>
          </div>
        ` : ''}

        <form id="profile-form" novalidate>
          <div class="profile-layout-grid profile-layout-single">
            <!-- LEFT COLUMN: FORM SECTIONS -->
            <div class="flex flex-col gap-6">

              <!-- SECTION A: PERSONAL DETAILS (PUT /api/auth/profile) -->
              <div class="card">
                <div class="card-header">
                  <div>
                    <h3 class="card-title">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                        <circle cx="12" cy="7" r="4"></circle>
                      </svg>
                      Personal Details
                    </h3>
                    <p class="card-subtitle">Manage your personal account details</p>
                  </div>
                  <span class="badge badge-cyan">Section A</span>
                </div>

                <div class="form-group">
                  <label class="form-label" for="profile-name">
                    Full Name / Username *
                    <span class="label-hint">Displayed on your account</span>
                  </label>
                  <input
                    type="text"
                    id="profile-name"
                    name="name"
                    class="form-input"
                    value="${window.AppUtils.escapeHtml(personal.name || '')}"
                    placeholder="Enter your full name"
                    required
                  />
                </div>

                <div class="grid-cols-2">
                  <div class="form-group">
                    <label class="form-label" for="profile-phone">
                      Phone Number *
                      <span class="label-hint">Contact number</span>
                    </label>
                    <input
                      type="tel"
                      id="profile-phone"
                      name="phone"
                      class="form-input font-mono"
                      value="${window.AppUtils.escapeHtml(personal.phone || '')}"
                      placeholder="e.g. +91 9876543210"
                      required
                    />
                  </div>

                  <div class="form-group">
                    <label class="form-label" for="profile-email">
                      Email Address (Account ID)
                      <span class="label-hint">Registered email</span>
                    </label>
                    <input
                      type="email"
                      id="profile-email"
                      name="email"
                      class="form-input"
                      value="${window.AppUtils.escapeHtml(personal.email || '')}"
                      readonly
                      disabled
                      style="background-color: var(--bg-surface-subtle); cursor: not-allowed;"
                    />
                  </div>
                </div>
              </div>

              <!-- SECTION B: MONTHLY SALARY / INCOME (FinancialProfile.monthlyIncome) -->
              <div class="card">
                <div class="card-header">
                  <div>
                    <h3 class="card-title">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                        <line x1="12" y1="1" x2="12" y2="23"></line>
                        <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                      </svg>
                      Monthly Salary / Income
                    </h3>
                    <p class="card-subtitle">Monthly salary &amp; primary earnings for ${monthLabel}</p>
                  </div>
                  <span class="badge badge-primary">Section B</span>
                </div>

                <div id="profile-salary-wrap" class="salary-privacy-wrap ${isSalaryLocked ? 'is-locked' : ''}">
                  <div
                    id="profile-salary-content"
                    class="salary-privacy-content ${isSalaryLocked ? 'is-locked' : ''}"
                    ${isSalaryLocked ? 'aria-hidden="true"' : ''}
                  >
                    <div class="form-group" style="margin-bottom: 0;">
                      <label class="form-label" for="profile-income">
                        Monthly Salary / Inflow (₹) *
                      </label>
                      <div class="salary-input-action-row">
                        <div class="input-affix-wrapper">
                          <span class="affix-prefix">₹</span>
                          <input
                            type="${isSalaryLocked ? 'password' : 'number'}"
                            id="profile-income"
                            name="monthlyIncome"
                            class="form-input font-mono font-semibold"
                            value="${income}"
                            min="0"
                            step="any"
                            placeholder="0"
                            required
                            ${isSalaryLocked ? 'tabindex="-1" aria-hidden="true"' : ''}
                            ${isPast ? 'disabled readonly' : ''}
                          />
                        </div>
                        <button
                          type="button"
                          id="btn-lock-profile-salary"
                          class="btn btn-secondary btn-salary-lock ${(hasSalaryConfigured && !isSalaryLocked) ? '' : 'hidden'}"
                          title="Hide Salary"
                          aria-label="Hide Salary"
                        >
                          ${this.getEyeSvg(true)}
                          <span>Hide</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div id="profile-salary-unlock-overlay" class="salary-unlock-overlay ${isSalaryLocked ? '' : 'hidden'}">
                    <p class="salary-unlock-hint">Salary details are hidden for privacy</p>
                    <button type="button" id="btn-unlock-profile-salary" class="btn btn-primary btn-sm">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                        <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                      </svg>
                      Unlock Salary
                    </button>
                  </div>
                </div>
              </div>

              <!-- SECTION C: FIXED MONTHLY EMIs (FinancialProfile.emis) -->
              <div class="card">
                <div class="card-header">
                  <div>
                    <h3 class="card-title">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                        <rect x="2" y="5" width="20" height="14" rx="2"></rect>
                        <line x1="2" y1="10" x2="22" y2="10"></line>
                      </svg>
                      Fixed Monthly EMIs
                    </h3>
                    <p class="card-subtitle">Mandatory fixed loan commitments for ${monthLabel}</p>
                  </div>
                  <span class="badge badge-danger">Section C</span>
                </div>

                <div>
                  <div class="plan-section-header">
                    <div>
                      <h4>Active EMI Mandates</h4>
                      <p>Title, Amount (₹) and Due Date</p>
                    </div>
                    ${!isPast ? `
                      <button type="button" id="btn-add-emi-row" class="btn btn-secondary btn-sm">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <line x1="12" y1="5" x2="12" y2="19"></line>
                          <line x1="5" y1="12" x2="19" y2="12"></line>
                        </svg>
                        Add EMI
                      </button>
                    ` : ''}
                  </div>

                  <div id="emi-rows-container" class="plan-list-wrapper">
                    ${this.renderEmiRows()}
                  </div>

                  <div class="plan-total-bar danger">
                    <span class="total-bar-label">Total Fixed EMIs:</span>
                    <span id="emi-total-display" class="total-bar-value font-mono">${window.AppUtils.formatCurrency(totalEmis)}</span>
                  </div>
                </div>
              </div>

              <!-- SECTION D: EXPENSES PLAN (pocketMoneyAllocation & wishExpenses) -->
              <div class="card">
                <div class="card-header">
                  <div>
                    <h3 class="card-title text-primary">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                        <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path>
                        <line x1="3" y1="6" x2="21" y2="6"></line>
                        <path d="M16 10a4 4 0 0 1-8 0"></path>
                      </svg>
                      Expenses Plan
                    </h3>
                    <p class="card-subtitle">Pocket Money &amp; Wish Expenses for ${monthLabel}</p>
                  </div>
                  <span class="badge badge-success">Section D</span>
                </div>

                <div class="form-group">
                  <label class="form-label" for="alloc-pocket">
                    Pocket Money Allowance (₹) *
                  </label>
                  <div class="input-affix-wrapper">
                    <span class="affix-prefix">₹</span>
                    <input
                      type="number"
                      id="alloc-pocket"
                      name="pocketMoneyAllocation"
                      class="form-input font-mono font-semibold"
                      value="${pocketMoney}"
                      min="0"
                      step="any"
                      placeholder="0"
                      required
                      ${isPast ? 'disabled readonly' : ''}
                    />
                  </div>
                </div>

                <!-- Wish Expenses Dynamic List -->
                <div style="margin-top: 1.25rem;">
                  <div class="plan-section-header">
                    <span class="form-label" style="margin: 0;">Wish Expenses (₹)</span>
                    ${!isPast ? `
                      <button type="button" id="btn-add-wish-row" class="btn btn-secondary btn-sm">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <line x1="12" y1="5" x2="12" y2="19"></line>
                          <line x1="5" y1="12" x2="19" y2="12"></line>
                        </svg>
                        Add Wish Item
                      </button>
                    ` : ''}
                  </div>

                  <div id="wish-rows-container" class="plan-list-wrapper">
                    ${this.renderWishRows()}
                  </div>

                  <div class="plan-total-bar warning">
                    <span class="total-bar-label">Total (Pocket + Wish):</span>
                    <span id="pocket-wish-total-display" class="total-bar-value font-mono">${window.AppUtils.formatCurrency(pocketMoney + totalWish)}</span>
                  </div>
                </div>
              </div>

              <!-- SECTION E: INVESTMENTS & SAVINGS (investments) -->
              <div class="card">
                <div class="card-header">
                  <div>
                    <h3 class="card-title text-primary">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                      </svg>
                      Investments & Savings
                    </h3>
                    <p class="card-subtitle">Wealth building plans (Post Office, Mutual Funds, Stocks, RD, PPF)</p>
                  </div>
                  <span class="badge badge-purple">Section E</span>
                </div>

                ${!isPast ? `
                  <div class="plan-section-header" style="justify-content: flex-start;">
                    <button type="button" id="btn-add-inv-row" class="btn btn-secondary btn-sm">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="12" y1="5" x2="12" y2="19"></line>
                        <line x1="5" y1="12" x2="19" y2="12"></line>
                      </svg>
                      Add Investment / Plan
                    </button>
                  </div>
                ` : ''}

                <div id="inv-rows-container" class="plan-list-wrapper">
                  ${this.renderInvestmentRows()}
                </div>

                <div class="plan-total-bar primary">
                  <span class="total-bar-label">Total Monthly Investments:</span>
                  <span id="inv-total-display" class="total-bar-value font-mono">${window.AppUtils.formatCurrency(totalInvestments)}</span>
                </div>
              </div>

              ${!isPast ? `
                <div class="profile-bottom-actions">
                  <button type="button" id="btn-save-profile-bottom" class="btn btn-primary">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
                      <polyline points="17 21 17 13 7 13 7 21"></polyline>
                      <polyline points="7 3 7 8 15 8"></polyline>
                    </svg>
                    Save Plan for ${monthLabel}
                  </button>
                </div>
              ` : ''}

            </div>

            <!-- RIGHT COLUMN: LIVE FINANCIAL HEALTH SIDEBAR (Commented out as requested)
            <div class="financial-summary-card">
              <div class="summary-header">
                <h3>Monthly Budget Balance</h3>
                <p>Calculated live for ${monthLabel}</p>
              </div>

              <div class="summary-row">
                <span class="label">Gross Income / Salary:</span>
                <span id="summary-income" class="value text-success">${window.AppUtils.formatCurrency(income)}</span>
              </div>

              <div class="summary-row">
                <span class="label">(-) Fixed EMIs:</span>
                <span id="summary-emis" class="value text-danger">- ${window.AppUtils.formatCurrency(totalEmis)}</span>
              </div>

              <div class="summary-row">
                <span class="label">(-) Pocket Money:</span>
                <span id="summary-pocket" class="value text-warning">- ${window.AppUtils.formatCurrency(pocketMoney)}</span>
              </div>

              <div class="summary-row">
                <span class="label">(-) Wish Shopping (Est.):</span>
                <span id="summary-wish" class="value text-warning">- ${window.AppUtils.formatCurrency(totalWish)}</span>
              </div>

              <div class="summary-row">
                <span class="label">(-) Investments & Savings:</span>
                <span id="summary-inv-sav" class="value text-primary">- ${window.AppUtils.formatCurrency(totalInvestments)}</span>
              </div>

              <div class="summary-row total-surplus">
                <span class="label"><strong>Savings:</strong></span>
                <span id="summary-unallocated" class="value font-bold" style="color: ${unallocated >= 0 ? '#34d399' : '#f87171'}">
                  ${window.AppUtils.formatCurrency(unallocated)}
                </span>
              </div>

              <p id="summary-savings-note" style="font-size: 0.775rem; color: rgba(255,255,255,0.65); margin-top: 1rem;">
                ${unallocated >= 0
                  ? '✅ Balanced budget! Any surplus remains as safe liquid savings.'
                  : '⚠️ Total commitments exceed monthly income. Please adjust your allocations.'}
              </p>

              ${isPast ? `
                <div class="btn btn-secondary" style="width: 100%; margin-top: 1.5rem; justify-content: center; opacity: 0.7; cursor: not-allowed;">
                  Past Month (Read-Only)
                </div>
              ` : `
                <button type="submit" id="btn-save-profile-bottom" class="btn btn-primary" style="width: 100%; margin-top: 1.5rem; justify-content: center;">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
                    <polyline points="17 21 17 13 7 13 7 21"></polyline>
                    <polyline points="7 3 7 8 15 8"></polyline>
                  </svg>
                  Save Plan for ${monthLabel}
                </button>
              `}
            </div>
            -->
          </div>
        </form>
      </div>
    `;

    this.bindEvents();
  },

  // ---------------- Subdocument Calculations ---------------- //

  calculateEmiTotal() {
    return this.tempEmis.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  },

  calculateInvestmentTotal() {
    return this.tempInvestments.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  },

  calculateWishTotal() {
    return this.tempWishExpenses.reduce((sum, item) => sum + (Number(item.estimatedAmount) || 0), 0);
  },

  // ---------------- Dynamic Add Actions ---------------- //

  addEmiRow() {
    if (this.isPastMonth()) return;
    this.syncTempArraysFromDom();
    this.tempEmis.push({ title: '', amount: 0, dueDate: '5th of month' });
    const emiContainer = document.getElementById('emi-rows-container');
    if (emiContainer) emiContainer.innerHTML = this.renderEmiRows();
    this.bindDynamicListeners();
    this.updateLiveSummary();

    const inputs = emiContainer?.querySelectorAll('.emi-title-input');
    if (inputs && inputs.length > 0) {
      inputs[inputs.length - 1].focus();
    }
  },

  addWishRow() {
    if (this.isPastMonth()) return;
    this.syncTempArraysFromDom();
    this.tempWishExpenses.push({ title: '', estimatedAmount: 0, priority: 'Medium' });
    const wishContainer = document.getElementById('wish-rows-container');
    if (wishContainer) wishContainer.innerHTML = this.renderWishRows();
    this.bindDynamicListeners();
    this.updateLiveSummary();

    const inputs = wishContainer?.querySelectorAll('.wish-title-input');
    if (inputs && inputs.length > 0) {
      inputs[inputs.length - 1].focus();
    }
  },

  addInvestmentRow() {
    if (this.isPastMonth()) return;
    this.syncTempArraysFromDom();
    this.tempInvestments.push({ title: '', amount: 0, frequency: 'Monthly' });
    const invContainer = document.getElementById('inv-rows-container');
    if (invContainer) invContainer.innerHTML = this.renderInvestmentRows();
    this.bindDynamicListeners();
    this.updateLiveSummary();

    const inputs = invContainer?.querySelectorAll('.inv-title-input');
    if (inputs && inputs.length > 0) {
      inputs[inputs.length - 1].focus();
    }
  },

  // ---------------- Subdocument Row Renderers with Empty States ---------------- //

  renderEmiRows() {
    const isPast = this.isPastMonth();
    if (!this.tempEmis || this.tempEmis.length === 0) {
      return `
        <div class="empty-plan-card ${isPast ? '' : 'btn-trigger-add-emi'}" title="${isPast ? 'Past month is read-only' : 'Click to add your first EMI'}">
          <div class="empty-plan-content">
            <div class="empty-plan-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="1" y="4" width="22" height="16" rx="2" ry="2"></rect>
                <line x1="1" y1="10" x2="23" y2="10"></line>
              </svg>
            </div>
            <div class="empty-plan-text">
              <h5>No Fixed EMIs Added</h5>
              <p>${isPast ? 'No EMIs were configured for this past month.' : 'No loans or fixed monthly commitments saved for this month. Click "+ Add EMI" above to add one.'}</p>
            </div>
          </div>
        </div>
      `;
    }

    return this.tempEmis.map((emi, index) => `
      <div class="plan-item-row" data-emi-index="${index}">
        <input
          type="text"
          class="form-input col-title emi-title-input"
          value="${window.AppUtils.escapeHtml(emi.title || '')}"
          placeholder="e.g. Car / Education Loan"
          required
          ${isPast ? 'disabled readonly' : ''}
        />
        <div class="input-affix-wrapper col-amount">
          <span class="affix-prefix">₹</span>
          <input
            type="number"
            class="form-input font-mono font-semibold emi-amount-input"
            value="${Number(emi.amount) || 0}"
            min="0"
            step="any"
            placeholder="0"
            required
            ${isPast ? 'disabled readonly' : ''}
          />
        </div>
        <input
          type="text"
          class="form-input col-meta emi-due-input"
          value="${window.AppUtils.escapeHtml(emi.dueDate || '5th of month')}"
          placeholder="Due date (e.g. 5th)"
          required
          ${isPast ? 'disabled readonly' : ''}
        />
        ${isPast ? '' : `
          <button type="button" class="btn-icon delete-btn col-delete btn-remove-emi" data-index="${index}" title="Remove EMI">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            </svg>
          </button>
        `}
      </div>
    `).join('');
  },

  renderWishRows() {
    const isPast = this.isPastMonth();
    if (!this.tempWishExpenses || this.tempWishExpenses.length === 0) {
      return `
        <div class="empty-plan-card ${isPast ? '' : 'btn-trigger-add-wish'}" title="${isPast ? 'Past month is read-only' : 'Click to add a wish purchase'}">
          <div class="empty-plan-content">
            <div class="empty-plan-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path>
                <line x1="3" y1="6" x2="21" y2="6"></line>
                <path d="M16 10a4 4 0 0 1-8 0"></path>
              </svg>
            </div>
            <div class="empty-plan-text">
              <h5>No Wish Expenses Added</h5>
              <p>${isPast ? 'No wish expenses were configured for this past month.' : 'Plan shopping from Amazon, Flipkart or upcoming wishlist purchases. Click "+ Add Wish Item" above to add one.'}</p>
            </div>
          </div>
        </div>
      `;
    }

    return this.tempWishExpenses.map((w, index) => `
      <div class="plan-item-row" data-wish-index="${index}">
        <input
          type="text"
          class="form-input col-title wish-title-input"
          value="${window.AppUtils.escapeHtml(w.title || '')}"
          placeholder="e.g. Amazon / Flipkart Wishlist Item"
          required
          ${isPast ? 'disabled readonly' : ''}
        />
        <div class="input-affix-wrapper col-amount">
          <span class="affix-prefix">₹</span>
          <input
            type="number"
            class="form-input font-mono font-semibold wish-amount-input"
            value="${Number(w.estimatedAmount) || 0}"
            min="0"
            step="any"
            placeholder="0"
            required
            ${isPast ? 'disabled readonly' : ''}
          />
        </div>
        <select class="form-select col-meta wish-priority-select" ${isPast ? 'disabled' : ''}>
          <option value="High" ${w.priority === 'High' ? 'selected' : ''}>High Priority</option>
          <option value="Medium" ${w.priority === 'Medium' || !w.priority ? 'selected' : ''}>Medium Priority</option>
          <option value="Low" ${w.priority === 'Low' ? 'selected' : ''}>Low Priority</option>
        </select>
        ${isPast ? '' : `
          <button type="button" class="btn-icon delete-btn col-delete btn-remove-wish" data-index="${index}" title="Remove Wish Item">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            </svg>
          </button>
        `}
      </div>
    `).join('');
  },

  renderInvestmentRows() {
    const isPast = this.isPastMonth();
    if (!this.tempInvestments || this.tempInvestments.length === 0) {
      return `
        <div class="empty-plan-card ${isPast ? '' : 'btn-trigger-add-inv'}" title="${isPast ? 'Past month is read-only' : 'Click to add an investment or savings plan'}">
          <div class="empty-plan-content">
            <div class="empty-plan-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
              </svg>
            </div>
            <div class="empty-plan-text">
              <h5>No Investments Configured</h5>
              <p>${isPast ? 'No investments were configured for this past month.' : 'Add Post Office schemes, mutual funds, stocks, PPF or recurring savings goals. Click "+ Add Investment / Plan" above to add one.'}</p>
            </div>
          </div>
        </div>
      `;
    }

    return this.tempInvestments.map((inv, index) => `
      <div class="plan-item-row" data-inv-index="${index}">
        <input
          type="text"
          class="form-input col-title inv-title-input"
          value="${window.AppUtils.escapeHtml(inv.title || '')}"
          placeholder="e.g. Post Office RD, Mutual Fund, PPF"
          required
          ${isPast ? 'disabled readonly' : ''}
        />
        <div class="input-affix-wrapper col-amount">
          <span class="affix-prefix">₹</span>
          <input
            type="number"
            class="form-input font-mono font-semibold inv-amount-input"
            value="${Number(inv.amount) || 0}"
            min="0"
            step="any"
            placeholder="0"
            required
            ${isPast ? 'disabled readonly' : ''}
          />
        </div>
        <select class="form-select col-meta inv-freq-select" ${isPast ? 'disabled' : ''}>
          <option value="Monthly" ${inv.frequency === 'Monthly' || !inv.frequency ? 'selected' : ''}>Monthly</option>
          <option value="Quarterly" ${inv.frequency === 'Quarterly' ? 'selected' : ''}>Quarterly</option>
          <option value="Half-Yearly" ${inv.frequency === 'Half-Yearly' ? 'selected' : ''}>Half-Yearly</option>
          <option value="Annual" ${inv.frequency === 'Annual' ? 'selected' : ''}>Annual</option>
          <option value="One-time" ${inv.frequency === 'One-time' ? 'selected' : ''}>One-time</option>
        </select>
        ${isPast ? '' : `
          <button type="button" class="btn-icon delete-btn col-delete btn-remove-inv" data-index="${index}" title="Remove Investment">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            </svg>
          </button>
        `}
      </div>
    `).join('');
  },

  // ---------------- Live Real-Time Summary Calculation ---------------- //

  updateLiveSummary() {
    this.syncTempArraysFromDom();

    const incomeInput = document.getElementById('profile-income');
    const pocketInput = document.getElementById('alloc-pocket');

    const income = parseFloat(incomeInput?.value) || 0;
    const pocket = parseFloat(pocketInput?.value) || 0;
    this.currentMonthIncome = income;
    this.currentMonthPocketMoney = pocket;

    const emisTotal = this.calculateEmiTotal();
    const invTotal = this.calculateInvestmentTotal();
    const wishTotal = this.calculateWishTotal();

    const committed = emisTotal + invTotal + pocket + wishTotal;
    const unallocated = income - committed;

    const emiDisplay = document.getElementById('emi-total-display');
    if (emiDisplay) emiDisplay.textContent = window.AppUtils.formatCurrency(emisTotal);

    const pocketWishTotalDisplay = document.getElementById('pocket-wish-total-display');
    if (pocketWishTotalDisplay) {
      pocketWishTotalDisplay.textContent = window.AppUtils.formatCurrency(pocket + wishTotal);
    }

    const invDisplay = document.getElementById('inv-total-display');
    if (invDisplay) invDisplay.textContent = window.AppUtils.formatCurrency(invTotal);

    const sumIncome = document.getElementById('summary-income');
    if (sumIncome) sumIncome.textContent = window.AppUtils.formatCurrency(income);

    const sumEmis = document.getElementById('summary-emis');
    if (sumEmis) sumEmis.textContent = `- ${window.AppUtils.formatCurrency(emisTotal)}`;

    const sumPocket = document.getElementById('summary-pocket');
    if (sumPocket) sumPocket.textContent = `- ${window.AppUtils.formatCurrency(pocket)}`;

    const sumWish = document.getElementById('summary-wish');
    if (sumWish) sumWish.textContent = `- ${window.AppUtils.formatCurrency(wishTotal)}`;

    const sumInv = document.getElementById('summary-inv-sav');
    if (sumInv) sumInv.textContent = `- ${window.AppUtils.formatCurrency(invTotal)}`;

    const sumUnalloc = document.getElementById('summary-unallocated');
    if (sumUnalloc) {
      sumUnalloc.textContent = window.AppUtils.formatCurrency(unallocated);
      sumUnalloc.style.color = unallocated >= 0 ? '#34d399' : '#f87171';
    }

    const savingsNote = document.getElementById('summary-savings-note');
    if (savingsNote) {
      savingsNote.textContent = unallocated >= 0
        ? '✅ Balanced budget! Any surplus remains as safe liquid savings.'
        : '⚠️ Total commitments exceed monthly income. Please adjust your allocations.';
    }
  },

  syncTempArraysFromDom() {
    const container = this.getContainer();
    if (!container) return;

    // 1. Sync EMIs
    const emiRows = container.querySelectorAll('.plan-item-row[data-emi-index]');
    const updatedEmis = [];
    emiRows.forEach(row => {
      const title = row.querySelector('.emi-title-input')?.value.trim();
      const amount = parseFloat(row.querySelector('.emi-amount-input')?.value) || 0;
      const dueDate = row.querySelector('.emi-due-input')?.value.trim() || '5th of month';
      if (title) updatedEmis.push({ title, amount, dueDate });
    });
    this.tempEmis = updatedEmis;

    // 2. Sync Wish Expenses
    const wishRows = container.querySelectorAll('.plan-item-row[data-wish-index]');
    const updatedWishes = [];
    wishRows.forEach(row => {
      const title = row.querySelector('.wish-title-input')?.value.trim();
      const estimatedAmount = parseFloat(row.querySelector('.wish-amount-input')?.value) || 0;
      const priority = row.querySelector('.wish-priority-select')?.value || 'Medium';
      if (title) updatedWishes.push({ title, estimatedAmount, priority });
    });
    this.tempWishExpenses = updatedWishes;

    // 3. Sync Investments
    const invRows = container.querySelectorAll('.plan-item-row[data-inv-index]');
    const updatedInvs = [];
    invRows.forEach(row => {
      const title = row.querySelector('.inv-title-input')?.value.trim();
      const amount = parseFloat(row.querySelector('.inv-amount-input')?.value) || 0;
      const frequency = row.querySelector('.inv-freq-select')?.value || 'Monthly';
      if (title) updatedInvs.push({ title, amount, frequency });
    });
    this.tempInvestments = updatedInvs;
  },

  bindEvents() {
    const container = this.getContainer();
    if (!container) return;

    const form = document.getElementById('profile-form');
    const btnAddEmi = document.getElementById('btn-add-emi-row');
    const btnAddWish = document.getElementById('btn-add-wish-row');
    const btnAddInv = document.getElementById('btn-add-inv-row');
    const btnSaveTop = document.getElementById('btn-save-profile-top');
    const btnSaveBottom = document.getElementById('btn-save-profile-bottom');
    const btnProfileLogout = document.getElementById('btn-profile-logout');
    const btnUnlockSalary = document.getElementById('btn-unlock-profile-salary');
    const btnLockSalary = document.getElementById('btn-lock-profile-salary');

    if (btnUnlockSalary) {
      btnUnlockSalary.onclick = () => this.openSalaryPasswordModal();
    }
    if (btnLockSalary) {
      btnLockSalary.onclick = () => {
        this.isSalaryUnlocked = false;
        this.updateSalaryPrivacyUI();
      };
    }

    // Month Navigation buttons
    const btnPrevMonth = document.getElementById('btn-profile-prev-month');
    const btnNextMonth = document.getElementById('btn-profile-next-month');
    const btnJumpCurrent = document.getElementById('btn-jump-current-month');
    const btnCopyPrev = document.getElementById('btn-copy-prev-plan');

    if (btnPrevMonth) {
      btnPrevMonth.onclick = () => this.changeMonth(-1);
    }
    if (btnNextMonth) {
      btnNextMonth.onclick = () => this.changeMonth(1);
    }
    if (btnJumpCurrent) {
      btnJumpCurrent.onclick = () => this.jumpToCurrentMonth();
    }
    if (btnCopyPrev) {
      btnCopyPrev.onclick = () => this.copyFromPreviousMonth();
    }

    if (btnProfileLogout) {
      btnProfileLogout.onclick = () => window.AppNavigation.handleLogout();
    }

    // Add row buttons
    if (btnAddEmi) btnAddEmi.onclick = () => this.addEmiRow();
    if (btnAddWish) btnAddWish.onclick = () => this.addWishRow();
    if (btnAddInv) btnAddInv.onclick = () => this.addInvestmentRow();

    // Live inputs calculation
    const liveInputs = container.querySelectorAll('input, select');
    liveInputs.forEach(input => {
      input.addEventListener('input', () => this.updateLiveSummary());
    });

    this.bindDynamicListeners();

    // Save All Profile & Financial Data according to selected month
    const handleSave = async () => {
      if (this.isPastMonth()) {
        window.Toast.show('Past Month Restricted', 'Financial plans can only be set for the current and upcoming months.', 'warning');
        return;
      }

      this.syncTempArraysFromDom();

      const name = document.getElementById('profile-name')?.value.trim();
      const phone = document.getElementById('profile-phone')?.value.trim();
      const monthlyIncome = parseFloat(document.getElementById('profile-income')?.value) || 0;
      const pocketMoneyAllocation = parseFloat(document.getElementById('alloc-pocket')?.value) || 0;
      const targetMonth = this.getSelectedMonthString();
      const monthLabel = this.getSelectedMonthLabel();

      if (!name) {
        window.Toast.show('Incomplete Profile', 'Please provide your full name.', 'warning');
        return;
      }

      // Check validation on subdocuments
      for (const e of this.tempEmis) {
        if (!e.title || !e.dueDate || isNaN(e.amount) || e.amount < 0) {
          window.Toast.show('Invalid EMI', 'Please provide a title, positive amount, and due date for all EMIs.', 'warning');
          return;
        }
      }
      for (const w of this.tempWishExpenses) {
        if (!w.title || isNaN(w.estimatedAmount) || w.estimatedAmount < 0) {
          window.Toast.show('Invalid Wish Item', 'Please provide a title and estimated amount for all wish items.', 'warning');
          return;
        }
      }
      for (const inv of this.tempInvestments) {
        if (!inv.title || isNaN(inv.amount) || inv.amount < 0) {
          window.Toast.show('Invalid Investment', 'Please provide a title and amount for all investments/SIPs.', 'warning');
          return;
        }
      }

      try {
        window.Toast.show('Saving Plan...', `Saving your plan for ${monthLabel}...`, 'info', 2000);

        // 1. Update personal details via PUT /api/auth/profile
        await window.AuthService.updateProfile({ name, phone });

        // 2. Save financial plan for target month via POST /api/finances
        await window.FinancialService.saveProfile({
          month: targetMonth,
          monthlyIncome,
          pocketMoneyAllocation,
          emis: this.tempEmis,
          investments: this.tempInvestments,
          wishExpenses: this.tempWishExpenses
        });

        this.hasPlanForSelectedMonth = true;
        this.savedMonthIncome = monthlyIncome;
        this.currentMonthIncome = monthlyIncome;
        this.currentMonthPocketMoney = pocketMoneyAllocation;
        if (monthlyIncome > 0) {
          this.isSalaryUnlocked = false;
        }

        if (window.TransactionEntryView) {
          window.TransactionEntryView.hasConfiguredPlan = null;
          window.TransactionEntryView._planCheckMonth = '';
        }

        window.Toast.show('Plan Saved!', `Financial plan for ${monthLabel} saved successfully!`, 'success');

        // Update hero labels
        const avatar = document.getElementById('profile-avatar-badge');
        if (avatar) avatar.textContent = window.AppUtils.getInitials(name);
        const dispName = document.getElementById('profile-display-name');
        if (dispName) dispName.textContent = name;

        // Re-render to refresh status pills and month bar state
        this.render();
      } catch (err) {
        console.error('Save Plan Error:', err);
        window.Toast.show('Save Error', err.message || 'Failed to save financial plan. Please try again.', 'error');
      }
    };

    if (form) {
      form.onsubmit = (e) => {
        e.preventDefault();
        handleSave();
      };
    }

    if (btnSaveTop) {
      btnSaveTop.onclick = (e) => {
        e.preventDefault();
        handleSave();
      };
    }

    if (btnSaveBottom) {
      btnSaveBottom.onclick = (e) => {
        e.preventDefault();
        handleSave();
      };
    }
  },

  getModalRoot() {
    let root = document.getElementById('profile-modal-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'profile-modal-root';
      document.body.appendChild(root);
    }
    return root;
  },

  getEyeSvg(isVisible) {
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
    const wrap = document.getElementById('profile-salary-wrap');
    const content = document.getElementById('profile-salary-content');
    const overlay = document.getElementById('profile-salary-unlock-overlay');
    const lockBtn = document.getElementById('btn-lock-profile-salary');
    const incomeInput = document.getElementById('profile-income');

    const hasSalaryConfigured = Number(this.savedMonthIncome) > 0;
    const isSalaryLocked = hasSalaryConfigured && !this.isSalaryUnlocked;

    if (wrap) wrap.classList.toggle('is-locked', isSalaryLocked);
    if (content) {
      content.classList.toggle('is-locked', isSalaryLocked);
      if (!isSalaryLocked) {
        content.removeAttribute('aria-hidden');
      } else {
        content.setAttribute('aria-hidden', 'true');
      }
    }
    if (overlay) overlay.classList.toggle('hidden', !isSalaryLocked);
    if (lockBtn) lockBtn.classList.toggle('hidden', !hasSalaryConfigured || isSalaryLocked);

    if (incomeInput) {
      incomeInput.type = isSalaryLocked ? 'password' : 'number';
      if (!isSalaryLocked) {
        incomeInput.removeAttribute('tabindex');
        incomeInput.removeAttribute('aria-hidden');
        if (!incomeInput.disabled && hasSalaryConfigured) {
          incomeInput.focus();
        }
      } else {
        incomeInput.setAttribute('tabindex', '-1');
        incomeInput.setAttribute('aria-hidden', 'true');
      }
    }
  },

  closeSalaryPasswordModal() {
    const root = document.getElementById('profile-modal-root');
    if (root) {
      root.innerHTML = '';
    }
    if (this._modalEscHandler) {
      document.removeEventListener('keydown', this._modalEscHandler);
      this._modalEscHandler = null;
    }
  },

  openSalaryPasswordModal() {
    let showPwd = false;
    const root = this.getModalRoot();
    root.innerHTML = `
      <div class="ft-modal-backdrop" id="profile-salary-password-modal" role="dialog" aria-modal="true" aria-labelledby="profile-salary-modal-title">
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
                <h3 id="profile-salary-modal-title">Verify Password</h3>
                <p>Enter your login password to unlock salary</p>
              </div>
            </div>
            <button type="button" class="btn-icon ft-modal-close" id="btn-close-profile-salary-modal" aria-label="Close">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>

          <form id="profile-salary-verify-form">
            <div class="ft-modal-body">
              <div id="profile-salary-pwd-error" class="ft-modal-error hidden" role="alert"></div>

              <div class="form-group">
                <label class="form-label" for="profile-salary-verify-password">Login Password *</label>
                <div class="password-input-wrapper">
                  <input
                    type="password"
                    id="profile-salary-verify-password"
                    name="password"
                    class="form-input"
                    placeholder="Enter your account password"
                    autocomplete="current-password"
                    required
                  />
                  <button type="button" class="password-toggle-btn" id="btn-toggle-profile-salary-pwd" aria-label="Toggle password visibility">
                    ${this.getEyeSvg(false)}
                  </button>
                </div>
              </div>
            </div>

            <div class="ft-modal-footer">
              <button type="button" class="btn btn-secondary btn-sm" id="btn-cancel-profile-salary-modal">Cancel</button>
              <button type="submit" class="btn btn-primary btn-sm" id="btn-submit-profile-salary-verify">Unlock Salary</button>
            </div>
          </form>
        </div>
      </div>
    `;

    const backdrop = document.getElementById('profile-salary-password-modal');
    const closeBtn = document.getElementById('btn-close-profile-salary-modal');
    const cancelBtn = document.getElementById('btn-cancel-profile-salary-modal');
    const form = document.getElementById('profile-salary-verify-form');
    const pwdInput = document.getElementById('profile-salary-verify-password');
    const toggleBtn = document.getElementById('btn-toggle-profile-salary-pwd');
    const errorEl = document.getElementById('profile-salary-pwd-error');
    const submitBtn = document.getElementById('btn-submit-profile-salary-verify');

    if (closeBtn) closeBtn.onclick = () => this.closeSalaryPasswordModal();
    if (cancelBtn) cancelBtn.onclick = () => this.closeSalaryPasswordModal();
    if (backdrop) {
      backdrop.onclick = (e) => {
        if (e.target === backdrop) this.closeSalaryPasswordModal();
      };
    }

    if (this._modalEscHandler) {
      document.removeEventListener('keydown', this._modalEscHandler);
    }
    this._modalEscHandler = (e) => {
      if (e.key === 'Escape') this.closeSalaryPasswordModal();
    };
    document.addEventListener('keydown', this._modalEscHandler);

    if (toggleBtn && pwdInput) {
      toggleBtn.onclick = () => {
        showPwd = !showPwd;
        pwdInput.type = showPwd ? 'text' : 'password';
        toggleBtn.innerHTML = this.getEyeSvg(showPwd);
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
          this.isSalaryUnlocked = true;
          this.closeSalaryPasswordModal();
          this.updateSalaryPrivacyUI();
        } catch (err) {
          if (errorEl) {
            errorEl.textContent = err.message || 'Incorrect password. Please try again.';
            errorEl.classList.remove('hidden');
          }
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Unlock Salary';
          }
          if (pwdInput) {
            pwdInput.focus();
            pwdInput.select();
          }
        }
      };
    }
  },

  bindDynamicListeners() {
    const container = this.getContainer();
    if (!container) return;

    // Click on empty state card triggers adding first item
    container.querySelectorAll('.btn-trigger-add-emi').forEach(card => {
      card.onclick = () => this.addEmiRow();
    });
    container.querySelectorAll('.btn-trigger-add-wish').forEach(card => {
      card.onclick = () => this.addWishRow();
    });
    container.querySelectorAll('.btn-trigger-add-inv').forEach(card => {
      card.onclick = () => this.addInvestmentRow();
    });

    // Delete EMI
    container.querySelectorAll('.btn-remove-emi').forEach(btn => {
      btn.onclick = () => {
        const index = parseInt(btn.getAttribute('data-index'), 10);
        this.syncTempArraysFromDom();
        if (!isNaN(index) && index >= 0 && index < this.tempEmis.length) {
          this.tempEmis.splice(index, 1);
          const emiContainer = document.getElementById('emi-rows-container');
          if (emiContainer) emiContainer.innerHTML = this.renderEmiRows();
          this.bindDynamicListeners();
          this.updateLiveSummary();
        }
      };
    });

    // Delete Wish Item
    container.querySelectorAll('.btn-remove-wish').forEach(btn => {
      btn.onclick = () => {
        const index = parseInt(btn.getAttribute('data-index'), 10);
        this.syncTempArraysFromDom();
        if (!isNaN(index) && index >= 0 && index < this.tempWishExpenses.length) {
          this.tempWishExpenses.splice(index, 1);
          const wishContainer = document.getElementById('wish-rows-container');
          if (wishContainer) wishContainer.innerHTML = this.renderWishRows();
          this.bindDynamicListeners();
          this.updateLiveSummary();
        }
      };
    });

    // Delete Investment Item
    container.querySelectorAll('.btn-remove-inv').forEach(btn => {
      btn.onclick = () => {
        const index = parseInt(btn.getAttribute('data-index'), 10);
        this.syncTempArraysFromDom();
        if (!isNaN(index) && index >= 0 && index < this.tempInvestments.length) {
          this.tempInvestments.splice(index, 1);
          const invContainer = document.getElementById('inv-rows-container');
          if (invContainer) invContainer.innerHTML = this.renderInvestmentRows();
          this.bindDynamicListeners();
          this.updateLiveSummary();
        }
      };
    });

    // Re-bind change listeners on newly added inputs
    container.querySelectorAll('.plan-item-row input, .plan-item-row select').forEach(el => {
      el.oninput = () => this.updateLiveSummary();
    });
  }
};
