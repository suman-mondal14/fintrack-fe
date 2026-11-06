/**
 * FinTrack Application Bootstrap & Lifecycle
 */

async function initFinTrackApp() {
  console.log('🚀 Initializing FinTrack application...');

  // 0. Security Storage Purge: Wipe any legacy financial profiles from browser storage
  if (window.StorageService && typeof window.StorageService.purgeFinancialStorage === 'function') {
    window.StorageService.purgeFinancialStorage();
  }

  // 1. Initialize In-Memory State Store
  window.AppState.init();

  // 2. Initialize Toast notifications
  window.Toast.init();

  // 3. Initialize views
  window.AuthView.init();
  window.DashboardView.init();
  window.ProfileView.init();

  // 4. If user already has a token in sessionStorage, background fetch profile and finances
  if (window.AuthService && window.AuthService.isAuthenticated()) {
    window.AuthService.fetchProfile().catch(err => {
      console.warn('Backend sync on startup note:', err.message);
    });
    if (window.FinancialService) {
      window.FinancialService.getProfile().catch(err => {
        console.warn('Backend finances sync note:', err.message);
      });
    }
  }

  // 5. Update User preview in layout
  window.AppNavigation.updateHeaderUser(window.AppState.profile?.personal);

  // 6. Subscribe to State changes
  window.AppState.subscribe((state) => {
    window.AppNavigation.updateHeaderUser(state.profile?.personal);

    if (window.AuthService && !window.AuthService.isAuthenticated()) {
      window.AuthView.render();
      return;
    }

    if (window.AppNavigation.activeView === 'dashboard') {
      window.DashboardView.render();
    } else if (window.AppNavigation.activeView === 'profile') {
      const activeEl = document.activeElement;
      const isTyping = activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA');
      if (!isTyping) {
        window.ProfileView.render();
      }
    }
  });

  // 7. Initialize Navigation & Auth Gate
  window.AppNavigation.init();

  console.log('✨ FinTrack Expense Tracker initialized successfully.');
}

// Ensure startup runs whether DOM is still loading or already ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initFinTrackApp);
} else {
  initFinTrackApp();
}
