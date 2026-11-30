/**
 * Expense Service - Connects frontend with expense-tracker-be /api/expenses
 * Fully authenticated with JWT Bearer tokens via ApiClient
 */

window.ExpenseService = {
  /**
   * Quick Upload: Upload payment screenshot to Gemini Vision AI extraction endpoint
   * Stores expense automatically in MongoDB and returns extracted details
   * @param {File} imageFile
   * @returns {Promise<Object>} { success, message, extractedData: { title, amount, category, paymentMethod }, expense }
   */
  async uploadScreenshot(imageFile) {
    if (!window.AuthService || !window.AuthService.isAuthenticated()) {
      throw new Error('You must be signed in to upload a payment screenshot.');
    }

    if (!imageFile) {
      throw new Error('Please select a payment screenshot image.');
    }

    // Verify file type
    const validTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
    if (imageFile.type && !validTypes.includes(imageFile.type.toLowerCase())) {
      throw new Error('Invalid file format. Please upload a PNG, JPG, or WEBP image.');
    }

    // Max 10MB check
    if (imageFile.size > 10 * 1024 * 1024) {
      throw new Error('File size exceeds 10MB limit. Please upload a smaller screenshot.');
    }

    const formData = new FormData();
    formData.append('screenshot', imageFile);

    return await window.ApiClient.upload('/expenses/upload-screenshot', formData);
  },

  /**
   * Fetch all expenses with optional filtering, search, and pagination
   * @param {Object} params { category, paymentMethod, startDate, endDate, search, page, limit }
   * @returns {Promise<Object>} { success, total, page, totalPages, count, expenses }
   */
  async getExpenses(params = {}) {
    if (!window.AuthService || !window.AuthService.isAuthenticated()) {
      return { success: false, total: 0, count: 0, expenses: [] };
    }

    const query = new URLSearchParams();
    if (params.category && params.category !== 'all') query.append('category', params.category);
    if (params.type && params.type !== 'all') query.append('type', params.type);
    if (params.paymentMethod && params.paymentMethod !== 'all') query.append('paymentMethod', params.paymentMethod);
    if (params.startDate) query.append('startDate', params.startDate);
    if (params.endDate) query.append('endDate', params.endDate);
    if (params.search) query.append('search', params.search.trim());
    if (params.page) query.append('page', params.page);
    if (params.limit) query.append('limit', params.limit);

    const queryString = query.toString();
    const endpoint = queryString ? `/expenses?${queryString}` : '/expenses';

    const response = await window.ApiClient.get(endpoint);
    return response || { success: false, total: 0, count: 0, expenses: [] };
  },

  /**
   * Create a new expense in MongoDB
   * @param {Object} data { title, amount, category, date, paymentMethod, notes }
   * @returns {Promise<Object>} { success, message, expense }
   */
  async createExpense(data) {
    if (!window.AuthService || !window.AuthService.isAuthenticated()) {
      throw new Error('You must be signed in to add an expense.');
    }

    if (!data.title || data.amount === undefined || isNaN(data.amount) || Number(data.amount) <= 0) {
      throw new Error('Please provide a valid title and positive expense amount.');
    }

    const defaultType = (data.category === 'Shopping' || data.category === 'Entertainment') ? 'Wish' : 'Pocket Money';
    const payload = {
      title: data.title.trim(),
      amount: Number(data.amount),
      category: data.category || 'Others',
      type: data.type || defaultType,
      date: data.date ? new Date(data.date).toISOString() : new Date().toISOString(),
      paymentMethod: data.paymentMethod || 'UPI',
      notes: (data.notes || data.note || '').trim()
    };

    return await window.ApiClient.post('/expenses', payload);
  },

  /**
   * Delete an expense by ID in MongoDB
   * @param {string} id
   * @returns {Promise<Object>} { success, message }
   */
  async deleteExpense(id) {
    if (!window.AuthService || !window.AuthService.isAuthenticated()) {
      throw new Error('You must be signed in to delete an expense.');
    }

    return await window.ApiClient.delete(`/expenses/${id}`);
  },

  /**
   * Update an existing expense by ID
   * @param {string} id
   * @param {Object} data
   * @returns {Promise<Object>}
   */
  async updateExpense(id, data) {
    if (!window.AuthService || !window.AuthService.isAuthenticated()) {
      throw new Error('You must be signed in to update an expense.');
    }

    if (!id) {
      throw new Error('Missing transaction ID.');
    }

    if (!data.title || data.amount === undefined || isNaN(data.amount) || Number(data.amount) <= 0) {
      throw new Error('Please provide a valid title and positive expense amount.');
    }

    const payload = {
      title: String(data.title).trim(),
      amount: Math.round(Number(data.amount) * 100) / 100,
      category: data.category || 'Others',
      type: data.type || 'Pocket Money',
      paymentMethod: data.paymentMethod || 'UPI',
      notes: (data.notes || data.note || '').trim()
    };

    if (data.date) {
      payload.date = new Date(data.date).toISOString();
    }

    return await window.ApiClient.put(`/expenses/${id}`, payload);
  },

  /**
   * Get single expense by ID
   * @param {string} id
   * @returns {Promise<Object>}
   */
  async getExpenseById(id) {
    if (!window.AuthService || !window.AuthService.isAuthenticated()) {
      return null;
    }

    return await window.ApiClient.get(`/expenses/${id}`);
  },

  /**
   * Fetch standardized expense categories from backend
   * @returns {Promise<Array>}
   */
  async getCategories() {
    try {
      const response = await window.ApiClient.get('/expenses/categories');
      if (response && response.success && Array.isArray(response.categories)) {
        return response.categories;
      }
    } catch (e) {
      console.warn('Could not fetch categories from server, using local config:', e);
    }
    return window.AppConfig?.EXPENSE_CATEGORIES || [];
  }
};

