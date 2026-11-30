/**
 * API Client - HTTP Request Wrapper for expense-tracker-be
 */

window.ApiClient = {
  getBaseUrl() {
    return window.AppConfig.API_BASE_URL || 'http://localhost:5000/api';
  },

  async request(endpoint, options = {}) {
    const url = `${this.getBaseUrl()}${endpoint.startsWith('/') ? endpoint : '/' + endpoint}`;

    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

    const headers = {
      ...(options.headers || {})
    };

    // Only set Content-Type to JSON if body is NOT FormData and not already provided
    if (!isFormData && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    // Attach JWT Bearer token if user is authenticated
    const token = window.StorageService.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const config = {
      ...options,
      headers
    };

    try {
      const response = await fetch(url, config);
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const error = new Error(data.message || `Request failed with status ${response.status}`);
        error.status = response.status;
        error.data = data;
        throw error;
      }

      return data;
    } catch (err) {
      // Friendly message if backend server is unreachable
      if (err.name === 'TypeError' && err.message.includes('fetch')) {
        const baseUrl = this.getBaseUrl();
        const hint = window.AppConfig?.IS_LOCAL
          ? 'Please ensure expense-tracker-be is running (npm run dev).'
          : 'The backend server may be waking up or unreachable. Please try again in a moment.';
        const networkError = new Error(
          `Cannot connect to backend server at ${baseUrl}. ${hint}`
        );
        networkError.isNetworkError = true;
        throw networkError;
      }
      throw err;
    }
  },

  get(endpoint) {
    return this.request(endpoint, { method: 'GET' });
  },

  post(endpoint, data) {
    return this.request(endpoint, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  upload(endpoint, formData) {
    return this.request(endpoint, {
      method: 'POST',
      body: formData
    });
  },

  put(endpoint, data) {
    return this.request(endpoint, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  delete(endpoint) {
    return this.request(endpoint, { method: 'DELETE' });
  }
};

