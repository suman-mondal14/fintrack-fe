/**
 * Utility Helpers - Formatting, IDs, dates, sanitization
 */

window.AppUtils = {
  /**
   * Format number as Indian Rupee (INR) currency with precise paise/cents support
   * @param {number|string} amount
   * @param {boolean} [forceDecimals=false] Whether to always show 2 decimal places (e.g. ₹253.00)
   * @returns {string} e.g. "₹1,194.24" or "₹25,000"
   */
  formatCurrency(amount, forceDecimals = false) {
    const num = Number(amount) || 0;
    const hasDecimals = (num % 1 !== 0);
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: (hasDecimals || forceDecimals) ? 2 : 0,
      maximumFractionDigits: 2
    }).format(num);
  },

  /**
   * Format ISO date string or Date object into readable user date (DD/MM/YYYY)
   * @param {string|Date|number} dateInput
   * @returns {string} e.g. "05/11/2026"
   */
  formatDate(dateInput) {
    if (!dateInput) return '';
    try {
      let d;
      if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
        const [y, m, day] = dateInput.split('-').map(Number);
        d = new Date(y, m - 1, day);
      } else {
        d = new Date(dateInput);
      }

      if (isNaN(d.getTime())) return '';

      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yyyy = d.getFullYear();

      return `${dd}/${mm}/${yyyy}`;
    } catch (e) {
      return '';
    }
  },

  /**
   * Get current date in YYYY-MM-DD format for HTML date input
   */
  getTodayDateString() {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  },

  /**
   * Generate simple unique identifier with prefix
   */
  generateId(prefix = 'id') {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
  },

  /**
   * Sanitize text against simple XSS injection
   */
  escapeHtml(str) {
    if (typeof str !== 'string') return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  },

  /**
   * Extract initials from user full name
   */
  getInitials(name) {
    if (!name) return 'U';
    const parts = name.trim().split(' ').filter(Boolean);
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }
};

