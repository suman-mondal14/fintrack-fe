/**
 * Configuration & Default Data - FinTrack Expense Tracker
 */

window.AppConfig = {
  APP_NAME: 'FinTrack',
  CURRENCY: '₹',

  // Backend API Base URL (expense-tracker-be server)
  API_BASE_URL: 'http://localhost:5000/api',

  // Browser storage is restricted exclusively to session auth token & user profile
  STORAGE_KEYS: {
    AUTH_TOKEN: 'fintrack_auth_token_v1',
    AUTH_USER: 'fintrack_auth_user_v1'
  },

  CATEGORIES: {
    'Pocket Money': {
      id: 'Pocket Money',
      name: 'Pocket Money & Dining',
      badgeClass: 'badge-success',
      color: '#10b981',
      description: 'Daily cash, cafe, outings, snacks & treats'
    },
    'Wish Shopping': {
      id: 'Wish Shopping',
      name: 'Wish Shopping (Flipkart/Amazon)',
      badgeClass: 'badge-warning',
      color: '#f59e0b',
      description: 'Online shopping, gadgets, fashion wishlist'
    },
    'Bills & Utilities': {
      id: 'Bills & Utilities',
      name: 'Bills & Utilities',
      badgeClass: 'badge-primary',
      color: '#6366f1',
      description: 'Electricity, Wi-Fi, phone recharges, maintenance'
    },
    'Groceries': {
      id: 'Groceries',
      name: 'Groceries & Staples',
      badgeClass: 'badge-cyan',
      color: '#06b6d4',
      description: 'Supermarket, vegetables, daily essentials'
    },
    'Health': {
      id: 'Health',
      name: 'Health & Medical',
      badgeClass: 'badge-danger',
      color: '#f43f5e',
      description: 'Medicines, consultations, wellness'
    },
    'Transport': {
      id: 'Transport',
      name: 'Transport & Fuel',
      badgeClass: 'badge-sky',
      color: '#0ea5e9',
      description: 'Fuel, cab, metro, transit fares'
    },
    'Entertainment': {
      id: 'Entertainment',
      name: 'Entertainment & OTT',
      badgeClass: 'badge-purple',
      color: '#8b5cf6',
      description: 'Movies, streaming subs, games'
    },
    'Others': {
      id: 'Others',
      name: 'Other Miscellaneous',
      badgeClass: 'badge-secondary',
      color: '#64748b',
      description: 'Miscellaneous spending'
    }
  },

  PAYMENT_METHODS: [
    { id: 'UPI', label: 'UPI (GPay, PhonePe, Paytm)', icon: '⚡' },
    { id: 'Cash', label: 'Cash', icon: '💵' },
    { id: 'Credit Card', label: 'Credit Card', icon: '💳' },
    { id: 'Debit Card', label: 'Debit Card', icon: '🏧' },
    { id: 'Net Banking', label: 'Net Banking', icon: '🏦' },
    { id: 'Others', label: 'Others', icon: '🏷️' }
  ],

  // Completely clean initial structure - zero dummy/mock data
  DEFAULT_PROFILE: {
    personal: {
      name: '',
      phone: '',
      email: ''
    },
    income: 0,
    emis: [],
    allocations: {
      pocketMoney: 0,
      wishShopping: 0,
      bills: 0
    },
    investmentsSavings: {
      investments: 0,
      savings: 0
    },
    investments: [],
    wishExpenses: []
  },

  // Completely clean initial expenses list - zero dummy items
  DEFAULT_EXPENSES: []
};
