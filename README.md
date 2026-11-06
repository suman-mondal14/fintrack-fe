# FinTrack - Smart Monthly Expense & Financial Planner

A modern, fully mobile-responsive web application for managing personal finances, tracking monthly expenses, and maintaining a real-time flexible spending budget.

Directly integrated with the **expense-tracker-be** Node.js / Express / MongoDB backend for:

- User Registration & Authentication (JWT stored in `sessionStorage`)
- User Profile (`/api/auth/profile`)
- Complete Financial Plan (`/api/finances`) for Income, EMIs, Wish Expenses, and Investments/SIPs
- Live Analytics Dashboard (`/api/dashboard/*`) with interactive SVG charts & macro financial metrics
- Full Expense CRUD Management (`/api/expenses`) with category & payment method filtering

---

## 🔐 Authentication & Security Flow

- **Strict SessionStorage Security**:
  - Browser storage is restricted exclusively to:
    1. **JWT Auth Token**: `fintrack_auth_token_v1` in `sessionStorage`
    2. **Basic User Profile**: `fintrack_auth_user_v1` in `sessionStorage` containing ONLY `{ id, name, email, phone }`
  - **Zero Financial Data in Browser Storage**:
    - Salary, EMIs, pocket money, shopping budgets, and SIP investments are **never stored** in `localStorage` or `sessionStorage`.
    - All financial data resides safely in MongoDB and is fetched/updated directly via authenticated API requests (`/api/finances`).
    - At runtime, data is held in-memory within `AppState` and cleared upon logout or session expiry.
- **Strict SessionStorage Auth Gate**:
  - If no token is stored in `sessionStorage`, all dashboard and profile pages are locked.
  - A clean, full-screen standalone **Sign In / Create Account** page is presented (with **zero sidebar or header**).
- **Registration (`POST /api/auth/register`)**:
  - Takes `{ name, email, phone, password }`. Password is encrypted via `bcryptjs`.
  - Token is stored in `sessionStorage`, unlocking the app.
- **Login (`POST /api/auth/login`)**:
  - Validates credentials and stores JWT token in `sessionStorage`.
- **Logout**:
  - Deletes the token and user identity from `sessionStorage`, resets runtime memory, and returns the user to the standalone login screen.

---

## 📊 Dashboard & Analytics Backend Integration (`/api/dashboard` & `/api/expenses`)

Powered directly by the analytical aggregation pipelines and expense endpoints from `expense-tracker-be`:

### Dashboard Endpoints Integrated

- **`GET /api/dashboard/summary?year=&month=`**:
  - Calculates real-time monthly metrics:
    - **Total Inflow (Take-Home Salary)**
    - **Total Monthly Expenses**
    - **Net Savings / Surplus (Inflow - Expenses)**
    - **Savings Rate (%)**
    - **Active Monthly Investments / SIPs Total**
    - **Monthly Transaction Count**
    - **Financial Profile Setup Status**
- **`GET /api/dashboard/expenses-by-month?year=`**:
  - Continuous 12-month aggregated array (Jan - Dec) with month labels, counts, and totals.
- **`GET /api/dashboard/expenses-by-year`**:
  - Multi-year aggregate comparison for long-term financial trajectory.
- **`GET /api/dashboard/category-breakdown?period=&year=&month=`**:
  - Groups spending by category with exact amounts, transaction counts, and relative percentages.
- **`GET /api/dashboard/recent-transactions?limit=`**:
  - Fast stream of the latest recorded transactions.

### Expense Management Endpoints Integrated (`/api/expenses`)

- **`POST /api/expenses/upload-screenshot`** *(⚡ NEW AI Feature)*:
  - Multi-part image upload (`multipart/form-data` with `screenshot` field).
  - Sends memory buffer directly to Google Gemini 1.5 Flash Vision AI.
  - Automatically extracts `{ title, amount, category, paymentMethod }`.
  - Automatically creates and stores the expense in MongoDB linked to the authenticated user.
  - Displays the detected merchant, amount, category, and payment method in real-time.
- **`GET /api/expenses`**: Filterable by category, payment method (`UPI`, `Cash`, `Credit Card`, `Debit Card`, `Net Banking`, `Others`), search text, and date ranges.
- **`POST /api/expenses`**: Creates an expense manually in MongoDB with `{ title, amount, category, date, paymentMethod, notes }`.
- **`DELETE /api/expenses/:id`**: Instantly removes expense records from MongoDB with live recalculation of all charts and summary tiles.

### 📈 Pure SVG Interactive Chart Engine (`js/components/charts.js`)

- **Zero External Heavy Dependencies**: No Chart.js, Canvas, or external CDNs required.
- **High-DPI Retina Ready**: Rendered entirely in vector SVG for crisp text and sharp lines on all mobile screens.
- **Touch-Friendly Bar Chart**:
  - 12-month expense bars with rounded tops, active-month gradient highlighting, and touch/hover interactive value tooltips.
- **Interactive Donut Chart**:
  - Circumference stroke-dasharray SVG segments with center total badge, color-coded legend, and progress percentage bars.
- **Take-Home Allocation Ratio Bar**:
  - Visual tripartite bar showing the proportion of `Expenses` vs `Investments` vs `Net Savings` relative to total salary.

### 📱 Mobile-First Native App Experience

- **Native App Feel**: Viewport-fit cover, touch-friendly 44px+ hit targets, and safe area insets for notched phones.
- **Bottom Navigation Bar**: Fixed bottom navigation bar for quick one-thumb switching between **Dashboard** and **Profile**.
- **No-Zoom Inputs**: All inputs and selectors are sized at 16px to prevent intrusive iOS Safari auto-zooming.
- **Compact Metric Grid**: Responsive 5-card grid that folds gracefully from 5 columns on desktop into 2-column or 1-column cards on mobile.

---

## 💰 Financial Plan Backend Integration (`FinancialProfile` Schema)

Matches the exact MongoDB schema and endpoints from `expense-tracker-be`:

### Endpoints

- **`GET /api/finances`**: Fetches the authenticated user's financial profile from MongoDB.
- **`POST /api/finances`**: Upserts the user's financial plan into MongoDB.

### Integrated Backend Fields & Sections

1. **Monthly Salary / Inflow (`monthlyIncome`)**:
   - Total take-home monthly earnings.
2. **Fixed Monthly EMIs (`emis` array)**:
   - `title`: EMI name (e.g. Bike Loan, Car Loan, Home Loan)
   - `amount`: Monthly payment in ₹
   - `dueDate`: Due date (e.g. "5th of every month")
   - Dynamic **"+ Add EMI"** and delete buttons with live total calculation.
3. **Pocket Money & Wish Expenses**:
   - `pocketMoneyAllocation`: Monthly flexible cash for daily dining, cafe, outings.
   - `wishExpenses` array (Amazon, Flipkart, Wishlist):
     - `title`: Item name (e.g. Headphones, Sneakers, Smart TV)
     - `estimatedAmount`: Target price in ₹
     - `priority`: Priority selector (`High`, `Medium`, `Low`)
     - Dynamic **"+ Add Wish Item"** and delete buttons.
4. **Investments & Savings (`investments` array)**:
   - `title`: Fund / Investment name (e.g. Nifty 50 Index Fund, Gold ETF)
   - `amount`: Contribution amount in ₹
   - `frequency`: Contribution interval (`Monthly`, `Quarterly`, `Annual`, `One-time`)
   - Dynamic **"+ Add SIP / Investment"** and delete buttons.
5. **Real-Time Financial Health Balance Card**:
   - Calculates live: `monthlyIncome - (EMIs + Pocket Money + Wish Expenses + Investments/SIPs) = Monthly Savings`.
   - Warns if planned commitments exceed total monthly income.
6. **Zero Dummy Data & Clean Empty State Architecture**:
   - No mock or hardcoded dummy records are displayed when database collections are empty.
   - When EMIs, Wish Expenses, or SIPs have no records in MongoDB, dedicated empty state cards are rendered with contextual messages and instant **"+ Add ..."** action buttons.
   - On the Dashboard, when no expenses have been recorded yet, a clean empty state card with an **"Add New Expense"** button appears, auto-focusing the entry form.
   - If a new user hasn't set up a financial plan yet, an onboarding banner guides them directly to Profile & Financials.

---

## 📁 Project Structure

```
d:\expense-tracker\
├── index.html                  # Semantic layout, drawer, tabs, and view containers
├── README.md                   # Full documentation & setup instructions
├── css/
│   ├── variables.css          # Design tokens & safe area insets
│   ├── base.css               # Reset, typography, 16px mobile input rules & utilities
│   ├── layout.css             # Sidebar drawer, mobile bottom bar, backdrop & responsive grids
│   ├── components.css         # Reusable cards, buttons, touch form controls, mobile toasts
│   ├── dashboard.css          # Hero spending pool card, mobile transaction cards, search/filter
│   ├── profile.css            # Dynamic plan item rows (EMIs, SIPs, Wishes) & summary card
│   └── auth.css               # Full-screen auth card, tab switcher, password eye toggle
├── js/
│   ├── config.js              # Settings & API_BASE_URL (http://localhost:5000/api)
│   ├── storage.js             # SessionStorage (auth tokens) & LocalStorage (caching)
│   ├── api.js                 # Central HTTP client (auto Bearer token injection)
│   ├── utils.js               # Currency formatter (₹ INR), date helpers, sanitize utils
│   ├── state.js               # Central state store, budget calculations & reactive event bus
│   ├── services/
│   │   ├── authService.js     # Register, Login, GetProfile, UpdateProfile & Logout logic
│   │   ├── financialService.js# GET/POST /api/finances integration with MongoDB
│   │   ├── expenseService.js  # GET/POST/DELETE /api/expenses integration with MongoDB
│   │   └── dashboardService.js# GET /api/dashboard/summary, trends, breakdown & history
│   ├── components/
│   │   ├── navigation.js      # Auth gate & routing for desktop sidebar and mobile bottom bar
│   │   ├── charts.js          # Pure vector SVG Bar and Donut chart engine
│   │   └── toast.js           # Animated toast notification manager
│   ├── views/
│   │   ├── dashboard.js       # Live metrics, SVG charts, Quick Add Expense, Transaction list
│   │   ├── profile.js         # Profile view: backend-synced EMIs, SIPs, Wishes & Income
│   │   └── auth.js            # Authentication view: standalone full-screen Login and Register
│   └── app.js                 # Application bootstrap & lifecycle coordinator
└── assets/                    # Static assets & icons
```

---

## 🚀 How to Run Backend & Frontend

### 1. Start the Backend API (`expense-tracker-be`)
```powershell
cd d:\expense-tracker-be
npm run dev
# Server will start on port 5000 connected to MongoDB Atlas
```

### 2. Open the Frontend (`expense-tracker`)

Open `d:\expense-tracker\index.html` in your browser (or serve with any local server such as `python -m http.server 3000`).

1. Sign in or create an account on the full-screen authentication page.
2. Navigate to **Profile & Financials** to manage your Income, EMIs, Wish Expenses, and Investments/SIPs synced to MongoDB.
3. Open the **Dashboard** to see live financial charts, allocation ratios, 12-month trends, category donut breakdown, and record real-time expenses with payment methods!
