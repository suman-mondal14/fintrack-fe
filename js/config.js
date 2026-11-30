/**
 * Configuration & Default Data - FinTrack Expense Tracker
 */

const runtimeEnv = window.__ENV__ || {};
const currentHostname = (window.location && window.location.hostname) || '';
const currentProtocol = (window.location && window.location.protocol) || '';

const isLocalHost =
  currentProtocol === 'file:' ||
  currentHostname === 'localhost' ||
  currentHostname === '127.0.0.1' ||
  currentHostname === '0.0.0.0' ||
  currentHostname === '[::1]' ||
  currentHostname.endsWith('.local');

const localApiBaseUrl = (runtimeEnv.LOCAL_API_BASE_URL || 'http://localhost:5000/api').replace(/\/+$/, '');
const prodApiBaseUrl = (runtimeEnv.PROD_API_BASE_URL || 'https://fintrack-be-idz8.onrender.com/api').replace(/\/+$/, '');

window.AppConfig = {
  APP_NAME: 'FinTrack',
  CURRENCY: '₹',

  // Environment-aware Backend API Base URL (local dev vs production Netlify/Render)
  IS_LOCAL: isLocalHost,
  API_BASE_URL: isLocalHost ? localApiBaseUrl : prodApiBaseUrl,

  // Browser storage is restricted exclusively to persistent auth token (30 days) & basic user profile
  AUTH_PERSIST_DAYS: 30,
  STORAGE_KEYS: {
    AUTH_TOKEN: 'fintrack_auth_token_v1',
    AUTH_USER: 'fintrack_auth_user_v1',
    AUTH_EXPIRES_AT: 'fintrack_auth_expires_at_v1'
  },

  // Standardized 10 Canonical Expense Categories (Unified with backend categories.js)
  EXPENSE_CATEGORIES: [
    {
      id: 'Groceries',
      label: 'Groceries & Daily Essentials',
      description: 'Supermarkets, kirana, daily essentials (Apna Mart, DMart, Blinkit, Zepto, BigBasket)',
      color: '#06b6d4',
      badgeClass: 'badge-cyan',
      icon: 'shopping-cart'
    },
    {
      id: 'Food & Dining',
      label: 'Food & Dining',
      description: 'Restaurants, food delivery, cafes, bakeries (Swiggy, Zomato, Starbucks, Domino\'s)',
      color: '#10b981',
      badgeClass: 'badge-success',
      icon: 'utensils'
    },
    {
      id: 'Entertainment',
      label: 'Entertainment & OTT',
      description: 'Movies, tickets, streaming, gaming (BookMyShow, PVR, Netflix, Spotify)',
      color: '#8b5cf6',
      badgeClass: 'badge-purple',
      icon: 'film'
    },
    {
      id: 'Shopping',
      label: 'Shopping & Lifestyle',
      description: 'E-commerce, apparel, electronics (Amazon, Flipkart, Myntra, Meesho, Ajio)',
      color: '#f59e0b',
      badgeClass: 'badge-warning',
      icon: 'shopping-bag'
    },
    {
      id: 'Bills & Utilities',
      label: 'Bills & Utilities',
      description: 'Electricity, water, gas, Wi-Fi, recharge (Jio, Airtel, BESCOM, Adani)',
      color: '#6366f1',
      badgeClass: 'badge-primary',
      icon: 'zap'
    },
    {
      id: 'Transport',
      label: 'Transport & Fuel',
      description: 'Cab, auto, fuel, transit, tickets (Uber, Ola, Rapido, Petrol, Metro, IRCTC)',
      color: '#0ea5e9',
      badgeClass: 'badge-sky',
      icon: 'car'
    },
    {
      id: 'Health',
      label: 'Health & Medical',
      description: 'Medicines, clinics, hospitals, diagnostics (Apollo, Netmeds, 1mg, PharmEasy)',
      color: '#f43f5e',
      badgeClass: 'badge-danger',
      icon: 'heart-pulse'
    },
    {
      id: 'Education',
      label: 'Education & Learning',
      description: 'Tuition, school, college, courses, books (Udemy, Coursera, Coaching, Exam fees)',
      color: '#3b82f6',
      badgeClass: 'badge-primary',
      icon: 'book-open'
    },
    {
      id: 'Personal',
      label: 'Personal / P2P Transfer',
      description: 'Direct P2P transfers to individual persons, friends, or family',
      color: '#ec4899',
      badgeClass: 'badge-purple',
      icon: 'user'
    },
    {
      id: 'Others',
      label: 'Others',
      description: 'Miscellaneous or uncategorized transactions',
      color: '#64748b',
      badgeClass: 'badge-secondary',
      icon: 'more-horizontal'
    }
  ],

  // Category Dictionary for fast O(1) lookups & backward compatibility
  CATEGORIES: {
    'Groceries': {
      id: 'Groceries',
      name: 'Groceries & Daily Essentials',
      badgeClass: 'badge-cyan',
      color: '#06b6d4',
      description: 'Supermarket, vegetables, daily essentials (Apna Mart, DMart, Blinkit)'
    },
    'Food & Dining': {
      id: 'Food & Dining',
      name: 'Food & Dining',
      badgeClass: 'badge-success',
      color: '#10b981',
      description: 'Restaurants, food delivery, cafes, bakeries (Swiggy, Zomato)'
    },
    'Entertainment': {
      id: 'Entertainment',
      name: 'Entertainment & OTT',
      badgeClass: 'badge-purple',
      color: '#8b5cf6',
      description: 'Movies, tickets, streaming subs, games (BookMyShow, PVR, Netflix)'
    },
    'Shopping': {
      id: 'Shopping',
      name: 'Shopping & Lifestyle',
      badgeClass: 'badge-warning',
      color: '#f59e0b',
      description: 'E-commerce, apparel, electronics (Amazon, Flipkart, Myntra)'
    },
    'Bills & Utilities': {
      id: 'Bills & Utilities',
      name: 'Bills & Utilities',
      badgeClass: 'badge-primary',
      color: '#6366f1',
      description: 'Electricity, Wi-Fi, phone recharges, maintenance'
    },
    'Transport': {
      id: 'Transport',
      name: 'Transport & Fuel',
      badgeClass: 'badge-sky',
      color: '#0ea5e9',
      description: 'Fuel, cab, metro, transit fares (Uber, Ola, Petrol)'
    },
    'Health': {
      id: 'Health',
      name: 'Health & Medical',
      badgeClass: 'badge-danger',
      color: '#f43f5e',
      description: 'Medicines, consultations, wellness (Apollo, 1mg, Clinic)'
    },
    'Education': {
      id: 'Education',
      name: 'Education & Learning',
      badgeClass: 'badge-primary',
      color: '#3b82f6',
      description: 'Tuition, courses, books, learning materials'
    },
    'Personal': {
      id: 'Personal',
      name: 'Personal / P2P Transfer',
      badgeClass: 'badge-purple',
      color: '#ec4899',
      description: 'Transfers to friends, family, personal contacts'
    },
    'Others': {
      id: 'Others',
      name: 'Other Miscellaneous',
      badgeClass: 'badge-secondary',
      color: '#64748b',
      description: 'Miscellaneous spending'
    },
    // Backward Compatibility aliases for legacy records
    'Pocket Money': {
      id: 'Food & Dining',
      name: 'Pocket Money & Dining',
      badgeClass: 'badge-success',
      color: '#10b981',
      description: 'Daily cash, cafe, outings, snacks & treats'
    },
    'Wish Shopping': {
      id: 'Shopping',
      name: 'Wish Shopping',
      badgeClass: 'badge-warning',
      color: '#f59e0b',
      description: 'Online shopping, gadgets, fashion wishlist'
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
