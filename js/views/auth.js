/**
 * Standalone Full-Screen Authentication View Controller
 */

window.AuthView = {
  container: null,
  mode: 'login', // 'login' or 'register'
  errorMessage: null,
  showPassword: false,

  getContainer() {
    if (!this.container) {
      this.container = document.getElementById('auth-container');
    }
    return this.container;
  },

  init() {
    this.getContainer();
    this.render();
  },

  switchMode(newMode) {
    this.mode = newMode;
    this.errorMessage = null;
    this.showPassword = false;
    this.render();
  },

  getApiHostLabel() {
    const baseUrl = window.AppConfig?.API_BASE_URL || 'http://localhost:5000/api';
    try {
      return new URL(baseUrl).host;
    } catch (e) {
      return baseUrl;
    }
  },

  render() {
    const container = this.getContainer();
    if (!container) return;

    const isLogin = this.mode === 'login';

    container.innerHTML = `
      <div class="auth-card">
        <div class="auth-header">
          <div class="auth-brand-badge">₹</div>
          <h1>${isLogin ? 'Sign In to FinTrack' : 'Create an Account'}</h1>
          <p>${isLogin ? 'Enter your credentials to access your expense tracker' : 'Register your details to start tracking your monthly budgets'}</p>
        </div>

        <!-- Segmented Tab Switcher -->
        <div class="auth-tab-switch">
          <button
            type="button"
            class="auth-tab-btn ${isLogin ? 'active' : ''}"
            id="tab-btn-login"
          >
            Sign In
          </button>
          <button
            type="button"
            class="auth-tab-btn ${!isLogin ? 'active' : ''}"
            id="tab-btn-register"
          >
            Create Account
          </button>
        </div>

        <!-- Error Alert Banner -->
        ${this.errorMessage ? `
          <div class="auth-alert auth-alert-error" role="alert">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink: 0; margin-top: 1px;">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="8" x2="12" y2="12"></line>
              <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
            <div>${window.AppUtils.escapeHtml(this.errorMessage)}</div>
          </div>
        ` : ''}

        <!-- Dynamic Form -->
        ${isLogin ? this.renderLoginForm() : this.renderRegisterForm()}

        <!-- Mode Switch Footer Link -->
        <div class="auth-switch-prompt">
          ${isLogin ? `
            Don't have an account?
            <button type="button" class="auth-switch-link" id="link-switch-to-register">Sign up here</button>
          ` : `
            Already have an account?
            <button type="button" class="auth-switch-link" id="link-switch-to-login">Sign in here</button>
          `}
        </div>

        <!-- Server Connection Status -->
        <div class="auth-server-status">
          <span><span class="status-dot online"></span> Backend API: <code>${window.AppUtils.escapeHtml(this.getApiHostLabel())}</code></span>
          <span>JWT Protected</span>
        </div>
      </div>
    `;

    this.bindEvents();
  },

  renderLoginForm() {
    return `
      <form id="auth-login-form">
        <div class="form-group">
          <label class="form-label" for="login-email">Email Address *</label>
          <input
            type="email"
            id="login-email"
            name="email"
            class="form-input"
            placeholder="Enter your registered email"
            required
            autocomplete="email"
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="login-password">Password *</label>
          <div class="password-input-wrapper">
            <input
              type="${this.showPassword ? 'text' : 'password'}"
              id="login-password"
              name="password"
              class="form-input"
              placeholder="Enter your password"
              required
              autocomplete="current-password"
            />
            <button type="button" class="password-toggle-btn" id="btn-toggle-password" aria-label="Toggle password visibility">
              ${this.getPasswordToggleSvg()}
            </button>
          </div>
        </div>

        <button type="submit" class="btn btn-primary" id="btn-submit-auth" style="width: 100%; margin-top: 1rem; justify-content: center;">
          <span class="btn-text">Sign In</span>
          <span class="spinner hidden"></span>
        </button>
      </form>
    `;
  },

  renderRegisterForm() {
    return `
      <form id="auth-register-form">
        <div class="form-group">
          <label class="form-label" for="reg-name">Full Name *</label>
          <input
            type="text"
            id="reg-name"
            name="name"
            class="form-input"
            placeholder="Enter your full name"
            required
            autocomplete="name"
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="reg-phone">Phone Number *</label>
          <input
            type="tel"
            id="reg-phone"
            name="phone"
            class="form-input font-mono"
            placeholder="e.g. +91 9876543210"
            required
            autocomplete="tel"
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="reg-email">Email Address *</label>
          <input
            type="email"
            id="reg-email"
            name="email"
            class="form-input"
            placeholder="Enter your email address"
            required
            autocomplete="email"
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="reg-password">
            Password *
            <span class="label-hint">Min. 6 characters</span>
          </label>
          <div class="password-input-wrapper">
            <input
              type="${this.showPassword ? 'text' : 'password'}"
              id="reg-password"
              name="password"
              class="form-input"
              placeholder="Create a strong password"
              minlength="6"
              required
              autocomplete="new-password"
            />
            <button type="button" class="password-toggle-btn" id="btn-toggle-password" aria-label="Toggle password visibility">
              ${this.getPasswordToggleSvg()}
            </button>
          </div>
        </div>

        <button type="submit" class="btn btn-primary" id="btn-submit-auth" style="width: 100%; margin-top: 1rem; justify-content: center;">
          <span class="btn-text">Create Account</span>
          <span class="spinner hidden"></span>
        </button>
      </form>
    `;
  },

  getPasswordToggleSvg() {
    if (this.showPassword) {
      return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
        <line x1="1" y1="1" x2="23" y2="23"></line>
      </svg>`;
    }
    return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
      <circle cx="12" cy="12" r="3"></circle>
    </svg>`;
  },

  bindEvents() {
    // Mode toggles
    document.getElementById('tab-btn-login')?.addEventListener('click', () => {
      this.switchMode('login');
    });

    document.getElementById('tab-btn-register')?.addEventListener('click', () => {
      this.switchMode('register');
    });

    document.getElementById('link-switch-to-register')?.addEventListener('click', () => {
      this.switchMode('register');
    });

    document.getElementById('link-switch-to-login')?.addEventListener('click', () => {
      this.switchMode('login');
    });

    // Password show/hide toggle
    document.getElementById('btn-toggle-password')?.addEventListener('click', () => {
      this.showPassword = !this.showPassword;
      const pwdInput = document.querySelector('#auth-container input[name="password"]');
      if (pwdInput) {
        pwdInput.type = this.showPassword ? 'text' : 'password';
      }
      const toggleBtn = document.getElementById('btn-toggle-password');
      if (toggleBtn) {
        toggleBtn.innerHTML = this.getPasswordToggleSvg();
      }
    });

    // Handle Login submission
    const loginForm = document.getElementById('auth-login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = loginForm.elements['email'].value.trim();
        const password = loginForm.elements['password'].value;
        const submitBtn = document.getElementById('btn-submit-auth');

        try {
          this.setLoading(submitBtn, true);
          this.errorMessage = null;

          const res = await window.AuthService.login({ email, password });
          window.Toast.show('Welcome Back!', `Signed in as ${res.user.name}`, 'success');

          // Switch from Auth to Main App flow
          if (window.AppNavigation && typeof window.AppNavigation.onAuthenticationSuccess === 'function') {
            await window.AppNavigation.onAuthenticationSuccess('dashboard');
          } else {
            window.location.hash = 'dashboard';
            window.location.reload();
          }
        } catch (err) {
          console.error('Login Error:', err);
          this.errorMessage = err.message || 'Login failed. Please check your email and password.';
          this.render();
        } finally {
          this.setLoading(submitBtn, false);
        }
      });
    }

    // Handle Register submission
    const regForm = document.getElementById('auth-register-form');
    if (regForm) {
      regForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = regForm.elements['name'].value.trim();
        const phone = regForm.elements['phone'].value.trim();
        const email = regForm.elements['email'].value.trim();
        const password = regForm.elements['password'].value;
        const submitBtn = document.getElementById('btn-submit-auth');

        try {
          this.setLoading(submitBtn, true);
          this.errorMessage = null;

          const res = await window.AuthService.register({ name, phone, email, password });
          window.Toast.show('Account Registered!', `Welcome to FinTrack, ${res.user.name}!`, 'success');

          // Switch from Auth to Main App flow
          if (window.AppNavigation && typeof window.AppNavigation.onAuthenticationSuccess === 'function') {
            await window.AppNavigation.onAuthenticationSuccess('dashboard');
          } else {
            window.location.hash = 'dashboard';
            window.location.reload();
          }
        } catch (err) {
          console.error('Registration Error:', err);
          this.errorMessage = err.message || 'Registration failed. Please try again.';
          this.render();
        } finally {
          this.setLoading(submitBtn, false);
        }
      });
    }
  },

  setLoading(btn, isLoading) {
    if (!btn) return;
    if (isLoading) {
      btn.classList.add('loading');
      btn.disabled = true;
      const spinner = btn.querySelector('.spinner');
      if (spinner) spinner.classList.remove('hidden');
    } else {
      btn.classList.remove('loading');
      btn.disabled = false;
      const spinner = btn.querySelector('.spinner');
      if (spinner) spinner.classList.add('hidden');
    }
  }
};
