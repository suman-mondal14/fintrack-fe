/**
 * Navigation & Protected Route Controller
 */

window.AppNavigation = {
  activeView: 'dashboard',

  init() {
    this.bindNavEvents();
    this.checkAuthAndRoute();
    window.addEventListener('hashchange', () => this.checkAuthAndRoute());
  },

  checkAuthAndRoute() {
    const isAuth = window.AuthService && window.AuthService.isAuthenticated();
    const authContainer = document.getElementById('auth-container');
    const appContainer = document.getElementById('app-container');

    // 🔒 STRICT AUTH GATE: If no token in sessionStorage, block app and show login page
    if (!isAuth) {
      if (appContainer) appContainer.classList.add('hidden');
      if (authContainer) authContainer.classList.remove('hidden');
      window.AuthView.render();
      return;
    }

    // User is authenticated with token in sessionStorage
    if (authContainer) authContainer.classList.add('hidden');
    if (appContainer) appContainer.classList.remove('hidden');

    const hash = window.location.hash.replace('#', '') || 'dashboard';
    this.navigate(hash);
  },

  navigate(viewName) {
    const isAuth = window.AuthService && window.AuthService.isAuthenticated();
    if (!isAuth) {
      this.checkAuthAndRoute();
      return;
    }

    if (viewName !== 'dashboard' && viewName !== 'profile' && viewName !== 'transaction-entry' && viewName !== 'add-expense') {
      viewName = 'dashboard';
    }
    if (viewName === 'add-expense') {
      viewName = 'transaction-entry';
    }
    this.activeView = viewName;
    if (window.location.hash !== '#' + viewName) {
      window.location.hash = viewName;
    }

    // Toggle active class on sidebar items
    document.querySelectorAll('.nav-item').forEach(el => {
      if (el.getAttribute('data-view') === viewName) {
        el.classList.add('active');
      } else {
        el.classList.remove('active');
      }
    });

    // Toggle active class on mobile bottom nav items
    document.querySelectorAll('.bottom-nav-item').forEach(el => {
      if (el.getAttribute('data-view') === viewName) {
        el.classList.add('active');
      } else {
        el.classList.remove('active');
      }
    });

    // Toggle view containers
    const dashboardView = document.getElementById('dashboard-view');
    const transactionEntryView = document.getElementById('transaction-entry-view');
    const profileView = document.getElementById('profile-view');
    const headerTitle = document.getElementById('header-view-title');
    const headerSubtitle = document.getElementById('header-view-subtitle');

    if (viewName === 'dashboard') {
      if (dashboardView) dashboardView.classList.remove('hidden');
      if (transactionEntryView) transactionEntryView.classList.add('hidden');
      if (profileView) profileView.classList.add('hidden');
      if (headerTitle) headerTitle.textContent = 'Dashboard & Spending Pool';
      if (headerSubtitle) headerSubtitle.textContent = 'Real-time expense tracking & budget reduction';
      if (window.DashboardView) {
        if (!window.DashboardView.summaryData) {
          window.DashboardView.loadDashboardData();
        } else {
          window.DashboardView.render();
          window.DashboardView.loadDashboardData().catch(() => {});
        }
      }
    } else if (viewName === 'transaction-entry') {
      if (dashboardView) dashboardView.classList.add('hidden');
      if (transactionEntryView) transactionEntryView.classList.remove('hidden');
      if (profileView) profileView.classList.add('hidden');
      if (headerTitle) headerTitle.textContent = 'New Transaction Entry';
      if (headerSubtitle) headerSubtitle.textContent = 'Upload a payment screenshot or add an expense manually';
      if (window.TransactionEntryView) {
        if (typeof window.TransactionEntryView.open === 'function') {
          window.TransactionEntryView.open();
        } else {
          window.TransactionEntryView.render();
        }
      }
    } else if (viewName === 'profile') {
      if (dashboardView) dashboardView.classList.add('hidden');
      if (transactionEntryView) transactionEntryView.classList.add('hidden');
      if (profileView) profileView.classList.remove('hidden');
      if (headerTitle) headerTitle.textContent = 'User Profile & Financial Plan';
      if (headerSubtitle) headerSubtitle.textContent = 'Manage personal details, salary, EMIs and pool allowances';
      if (window.ProfileView) {
        window.ProfileView.render();
        if (!window.ProfileView._hasLoadedSessionData || window.ProfileView._loadPromise) {
          window.ProfileView.loadAllBackendData().catch(() => {});
        }
      }
    }

    // Close mobile drawer and backdrop if open
    this.closeMobileDrawer();

    // Scroll to top on view change (both window and main scroll container)
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const appMain = document.querySelector('.app-main');
    if (appMain) {
      appMain.scrollTo({ top: 0, behavior: 'smooth' });
    }
  },

  async onAuthenticationSuccess(targetView = 'dashboard') {
    const authContainer = document.getElementById('auth-container');
    const appContainer = document.getElementById('app-container');

    if (authContainer) authContainer.classList.add('hidden');
    if (appContainer) appContainer.classList.remove('hidden');

    this.updateHeaderUser(window.AppState.profile?.personal);

    // Fetch user's financial plan into memory
    if (window.FinancialService) {
      window.FinancialService.getProfile().catch(err => {
        console.warn('Startup finances fetch:', err.message);
      });
    }

    if (window.ProfileView) {
      window.ProfileView.reset();
      window.ProfileView.loadAllBackendData().catch(err => {
        console.warn('Startup profile fetch:', err.message);
      });
    }

    if (window.DashboardView && targetView !== 'dashboard') {
      window.DashboardView.loadDashboardData().catch(err => {
        console.warn('Startup dashboard fetch:', err.message);
      });
    }

    this.navigate(targetView);
  },

  handleLogout() {
    window.AuthService.logout();
    window.location.hash = '';

    // Clear runtime in-memory profile and state
    if (window.AppState) {
      window.AppState.resetDefaults();
    }
    if (window.ProfileView && typeof window.ProfileView.reset === 'function') {
      window.ProfileView.reset();
    }
    if (window.TransactionEntryView && typeof window.TransactionEntryView.reset === 'function') {
      window.TransactionEntryView.reset();
    }
    if (window.DashboardView) {
      window.DashboardView.summaryData = null;
      window.DashboardView.monthlyTrendsData = null;
      window.DashboardView.dailyTrendsData = null;
      window.DashboardView.dailyStats = null;
      window.DashboardView.yearlyTrendsData = null;
      window.DashboardView.categoryData = null;
      window.DashboardView.expensesList = [];
      window.DashboardView.currentMonthPlan = null;
      window.DashboardView.hasMonthPlan = false;
      window.DashboardView.monthlySavingsData = null;
      window.DashboardView.yearlySavingsData = null;
      window.DashboardView.isSalaryVisible = false;
    }

    const authContainer = document.getElementById('auth-container');
    const appContainer = document.getElementById('app-container');

    if (appContainer) appContainer.classList.add('hidden');
    if (authContainer) authContainer.classList.remove('hidden');

    window.Toast.show('Signed Out', 'You have been logged out of FinTrack.', 'info');
    window.AuthView.render();
  },

  openMobileDrawer() {
    const sidebar = document.getElementById('app-sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (sidebar) sidebar.classList.add('open');
    if (backdrop) backdrop.classList.add('active');
    const appMain = document.querySelector('.app-main');
    if (appMain) appMain.style.overflowY = 'hidden';
    if (document.body) document.body.style.overflow = 'hidden';
  },

  closeMobileDrawer() {
    const sidebar = document.getElementById('app-sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (sidebar) sidebar.classList.remove('open');
    if (backdrop) backdrop.classList.remove('active');
    const appMain = document.querySelector('.app-main');
    if (appMain) appMain.style.overflowY = '';
    if (document.body) document.body.style.overflow = '';
  },

  bindNavEvents() {
    // Sidebar nav items
    document.querySelectorAll('.nav-item button').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const item = e.currentTarget.closest('.nav-item');
        const view = item.getAttribute('data-view');
        if (view) this.navigate(view);
      });
    });

    // Mobile bottom nav items
    document.querySelectorAll('.bottom-nav-item').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const view = e.currentTarget.getAttribute('data-view');
        if (view) this.navigate(view);
      });
    });

    // Sidebar mini user card -> navigate to profile
    const sidebarUser = document.getElementById('sidebar-user-card');
    if (sidebarUser) {
      sidebarUser.addEventListener('click', () => {
        this.navigate('profile');
      });
    }

    // Top-header logout button
    const topLogoutBtn = document.getElementById('top-logout-btn');
    if (topLogoutBtn) {
      topLogoutBtn.addEventListener('click', () => {
        this.handleLogout();
      });
    }

    // Mobile hamburger menu toggle
    const menuBtn = document.getElementById('mobile-menu-toggle');
    if (menuBtn) {
      menuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const sidebar = document.getElementById('app-sidebar');
        if (sidebar && sidebar.classList.contains('open')) {
          this.closeMobileDrawer();
        } else {
          this.openMobileDrawer();
        }
      });
    }

    // Backdrop click -> close drawer
    const backdrop = document.getElementById('sidebar-backdrop');
    if (backdrop) {
      backdrop.addEventListener('click', () => {
        this.closeMobileDrawer();
      });
    }
  },

  updateHeaderUser(personal) {
    const currentUser = window.AuthService ? window.AuthService.getCurrentUser() : null;
    const miniName = document.getElementById('mini-user-name');
    const miniRole = document.querySelector ? document.querySelector('.user-role-mini') : null;
    const miniAvatar = document.getElementById('mini-user-avatar');
    const topUserName = document.getElementById('top-user-name-label');

    const displayName = currentUser?.name || personal?.name || 'User';

    if (miniName) {
      miniName.textContent = displayName;
    }
    if (miniRole) {
      miniRole.innerHTML = '<span class="text-success">● Active Account</span>';
    }
    if (miniAvatar) {
      miniAvatar.textContent = window.AppUtils.getInitials(displayName);
    }
    if (topUserName) {
      topUserName.textContent = displayName;
    }
  }
};
