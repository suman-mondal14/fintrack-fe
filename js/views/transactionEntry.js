/**
 * Dedicated Transaction Entry View (AI Screenshot Scanner & Manual Entry)
 */

window.TransactionEntryView = {
  activeEntryTab: 'upload', // 'upload' | 'manual'
  selectedScreenshotFile: null,
  previewDataUrl: null,
  isAnalyzingScreenshot: false,
  _hasUploadedBefore: false,
  _successTimer: null,
  _pasteBound: false,

  getContainer() {
    return document.getElementById('transaction-entry-view');
  },

  render() {
    const container = this.getContainer();
    if (!container) return;

    container.innerHTML = `
      <div class="transaction-entry-wrapper" style="max-width: 680px; margin: 0 auto; padding-bottom: 2rem;">
        
        <!-- Header Banner with Back to Dashboard shortcut -->
        <div class="entry-page-header" style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 1.25rem; flex-wrap: wrap; gap: 0.75rem;">
          <div>
            <h2 class="font-bold text-main" style="font-size: 1.35rem; display: flex; align-items: center; gap: 0.5rem; margin: 0;">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" class="text-primary">
                <circle cx="12" cy="12" r="9"></circle>
                <line x1="12" y1="8" x2="12" y2="16"></line>
                <line x1="8" y1="12" x2="16" y2="12"></line>
              </svg>
              New Transaction Entry
            </h2>
            <p class="text-muted" style="font-size: 0.85rem; margin-top: 0.25rem; margin-bottom: 0;">
              Upload payment receipt screenshot or record expense details manually to MongoDB
            </p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-back-to-dashboard">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="19" y1="12" x2="5" y2="12"></line>
              <polyline points="12 19 5 12 12 5"></polyline>
            </svg>
            <span>Back to Dashboard</span>
          </button>
        </div>

        <!-- MAIN CARD -->
        <div class="card" id="page-add-expense-card" style="box-shadow: var(--shadow-sm);">
          <div class="card-header flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 class="card-title text-primary">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
                </svg>
                Record Expense
              </h3>
              <p class="card-subtitle">Choose AI receipt scanner or manual form entry</p>
            </div>

            <!-- Mode Switcher Tabs -->
            <div class="expense-entry-tabs">
              <button type="button" class="entry-tab-btn ${this.activeEntryTab === 'upload' ? 'active' : ''}" id="page-tab-quick-upload" data-tab="upload" title="Upload screenshot from GPay, PhonePe, Paytm or bill">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                  <circle cx="8.5" cy="8.5" r="1.5"></circle>
                  <polyline points="21 15 16 10 5 21"></polyline>
                </svg>
                <span>AI Screenshot</span>
              </button>
              <button type="button" class="entry-tab-btn ${this.activeEntryTab === 'manual' ? 'active' : ''}" id="page-tab-manual-entry" data-tab="manual" title="Fill expense details manually">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <path d="M12 5v14M5 12h14"></path>
                </svg>
                <span>Manual Form</span>
              </button>
            </div>
          </div>

          <!-- PANEL 1: AI SCREENSHOT QUICK UPLOAD -->
          <div id="page-panel-screenshot-upload" class="expense-panel ${this.activeEntryTab === 'upload' ? '' : 'hidden'}">
            <!-- 5-SECOND SUCCESS NOTIFICATION BANNER -->
            <div class="upload-success-toast hidden" id="page-upload-success-toast">
              <div class="success-toast-content">
                <div class="success-icon-mini">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
                <div class="success-toast-text">
                  <strong id="page-success-toast-title">Expense Added Successfully!</strong>
                  <span id="page-success-toast-details">Added to MongoDB</span>
                </div>
              </div>
              <span class="success-toast-badge" id="page-success-toast-badge">5s</span>
            </div>

            <div class="screenshot-dropzone" id="page-screenshot-dropzone">
              <input
                type="file"
                id="page-screenshot-file-input"
                accept="image/png, image/jpeg, image/jpg, image/webp"
                style="display: none;"
              />

              <!-- IDLE STATE: Upload Button & Drag-and-Drop Area -->
              <div class="dropzone-idle ${this.selectedScreenshotFile || this.isAnalyzingScreenshot ? 'hidden' : ''}" id="page-dropzone-idle">
                <div class="dropzone-icon">
                  <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="3" y="3" width="18" height="18" rx="3" ry="3"></rect>
                    <circle cx="8.5" cy="8.5" r="1.5"></circle>
                    <polyline points="21 15 16 10 5 21"></polyline>
                  </svg>
                </div>
                <div class="dropzone-text">
                  <div class="dropzone-title" style="font-size: 1.05rem; font-weight: 700;">Upload Payment Screenshot</div>
                  <div class="dropzone-subtitle" style="font-size: 0.85rem;">Drop GPay, PhonePe, Paytm, or bill receipt image here, or tap to choose</div>
                </div>
                <button type="button" class="btn btn-secondary btn-sm" id="page-btn-select-file" style="padding: 0.5rem 1.25rem;">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                    <polyline points="17 8 12 3 7 8"></polyline>
                    <line x1="12" y1="3" x2="12" y2="15"></line>
                  </svg>
                  <span id="page-btn-select-file-text">${this._hasUploadedBefore ? 'Upload Another Screenshot' : 'Choose Screenshot'}</span>
                </button>
                <div class="dropzone-hint">Supports PNG, JPG, WEBP up to 10MB • Auto-extracted via Gemini Vision</div>
              </div>

              <!-- PREVIEW STATE: File chosen, displays image & info with action button -->
              <div class="dropzone-preview ${this.selectedScreenshotFile && !this.isAnalyzingScreenshot ? '' : 'hidden'}" id="page-dropzone-preview">
                <div class="preview-card">
                  <div class="preview-img-wrap">
                    <img id="page-preview-image" src="${this.previewDataUrl || ''}" alt="Payment Screenshot Preview" />
                  </div>
                  <div class="preview-meta">
                    <div class="preview-filename font-semibold" id="page-preview-filename">${this.selectedScreenshotFile ? window.AppUtils.escapeHtml(this.selectedScreenshotFile.name) : ''}</div>
                    <div class="preview-filesize font-mono text-muted" id="page-preview-filesize">${this.selectedScreenshotFile ? (this.selectedScreenshotFile.size / 1024).toFixed(1) + ' KB' : ''}</div>
                    <div class="preview-ready-pill badge badge-primary">Ready to scan & store</div>
                  </div>
                  <button type="button" class="btn-icon delete-btn" id="page-btn-remove-preview" title="Remove image">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <line x1="18" y1="6" x2="6" y2="18"></line>
                      <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                  </button>
                </div>

                <!-- ACTION BUTTON TO STORE BY API CALL -->
                <button type="button" class="btn btn-primary" id="page-btn-extract-store-expense" style="width: 100%; justify-content: center; margin-top: 1rem; padding: 0.75rem 1rem;">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
                  </svg>
                  <span>Extract & Store Expense via AI</span>
                </button>
              </div>

              <!-- LOADING STATE: While Gemini Vision AI is analyzing and saving to DB -->
              <div class="dropzone-loading ${this.isAnalyzingScreenshot ? '' : 'hidden'}" id="page-dropzone-loading">
                <div class="spinner" style="width: 38px; height: 38px;"></div>
                <div class="loading-title">Analyzing Screenshot with Gemini AI...</div>
                <div class="loading-subtitle">Extracting merchant, amount, category, and payment method...</div>
              </div>
            </div>
          </div>

          <!-- PANEL 2: MANUAL FORM -->
          <div id="page-panel-manual-entry" class="expense-panel ${this.activeEntryTab === 'manual' ? '' : 'hidden'}">
            <form id="page-dedicated-expense-form">
              <div class="form-group">
                <label class="form-label" for="page-expense-title">Expense Title / Description *</label>
                <input
                  type="text"
                  id="page-expense-title"
                  name="title"
                  class="form-input"
                  placeholder="e.g. Swiggy Dinner, Amazon Shoes, Wifi Bill"
                  required
                />
              </div>

              <div class="grid-cols-2">
                <div class="form-group">
                  <label class="form-label" for="page-expense-amount">Amount (₹) *</label>
                  <div class="input-affix-wrapper">
                    <span class="affix-prefix">₹</span>
                    <input
                      type="number"
                      id="page-expense-amount"
                      name="amount"
                      class="form-input font-mono font-semibold"
                      placeholder="0.00"
                      min="0.01"
                      step="any"
                      required
                    />
                  </div>
                </div>

                <div class="form-group">
                  <label class="form-label" for="page-expense-category">Category *</label>
                  <select id="page-expense-category" name="category" class="form-select">
                    <option value="Groceries">Groceries & Daily Essentials (Apna Mart, DMart, Blinkit)</option>
                    <option value="Food & Dining">Food & Dining (Swiggy, Zomato, Cafe)</option>
                    <option value="Entertainment">Entertainment & OTT (BookMyShow, Movies, Netflix)</option>
                    <option value="Wish Shopping">Wishlist & Goal Purchase (Electronics, Gadgets, Wish Items)</option>
                    <option value="Shopping">Shopping & Lifestyle (Amazon, Flipkart, Myntra)</option>
                    <option value="Bills & Utilities">Bills & Utilities (Electricity, Wi-Fi, Recharge)</option>
                    <option value="Transport">Transport & Fuel (Uber, Ola, Petrol, Metro)</option>
                    <option value="Health">Health & Medical (Pharmacy, Clinic, Doctor)</option>
                    <option value="Education">Education & Learning (Courses, Books, Tuition)</option>
                    <option value="Personal">Personal / P2P Transfer (Friends, Family)</option>
                    <option value="Others">Others</option>
                  </select>
                </div>
              </div>

              <div class="grid-cols-2">
                <div class="form-group">
                  <label class="form-label" for="page-expense-payment">Payment Method *</label>
                  <select id="page-expense-payment" name="paymentMethod" class="form-select">
                    <option value="UPI">UPI (GPay / PhonePe / Paytm)</option>
                    <option value="Cash">Cash</option>
                    <option value="Credit Card">Credit Card</option>
                    <option value="Debit Card">Debit Card</option>
                    <option value="Net Banking">Net Banking</option>
                    <option value="Others">Others</option>
                  </select>
                </div>

                <div class="form-group">
                  <label class="form-label" for="page-expense-type">Expense Type *</label>
                  <select id="page-expense-type" name="type" class="form-select font-semibold">
                    <option value="Pocket Money" selected>👜 Pocket Money (Food, Petrol, Personal, Grocery)</option>
                    <option value="Wish">✨ Wish (Shopping, Movies, Lifestyle)</option>
                  </select>
                </div>
              </div>

              <div class="grid-cols-2">
                <div class="form-group">
                  <label class="form-label" for="page-expense-date">Date</label>
                  <input
                    type="date"
                    id="page-expense-date"
                    name="date"
                    class="form-input"
                    value="${window.AppUtils.getTodayDateString()}"
                  />
                </div>

                <div class="form-group">
                  <label class="form-label" for="page-expense-notes">Notes / Store (Optional)</label>
                  <input
                    type="text"
                    id="page-expense-notes"
                    name="notes"
                    class="form-input"
                    placeholder="e.g. Flipkart discount deal, dinner with team"
                  />
                </div>
              </div>

              <div style="display: flex; gap: 0.75rem; margin-top: 0.5rem;">
                <button type="submit" class="btn btn-primary" id="page-btn-submit-expense" style="flex: 1; justify-content: center; padding: 0.75rem 1rem;">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                    <path d="M12 5v14M5 12h14"></path>
                  </svg>
                  <span>Save Expense & Sync</span>
                </button>
              </div>
            </form>
          </div>
        </div>

        <!-- Back to Dashboard button at bottom -->
        <div style="margin-top: 1.5rem; display: flex; justify-content: center;">
          <button type="button" class="btn btn-secondary btn-sm" id="btn-goto-dashboard-footer" style="gap: 0.5rem; padding: 0.5rem 1.25rem;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="3" width="7" height="9" rx="1"></rect>
              <rect x="14" y="3" width="7" height="5" rx="1"></rect>
              <rect x="14" y="12" width="7" height="9" rx="1"></rect>
              <rect x="3" y="16" width="7" height="5" rx="1"></rect>
            </svg>
            <span>Return to Dashboard & Spending Pool</span>
          </button>
        </div>

      </div>
    `;

    this.bindEvents();
  },

  bindEvents() {
    // 1. Navigation shortcuts
    const backBtn = document.getElementById('btn-back-to-dashboard');
    if (backBtn) {
      backBtn.onclick = () => window.AppNavigation.navigate('dashboard');
    }
    const footerBackBtn = document.getElementById('btn-goto-dashboard-footer');
    if (footerBackBtn) {
      footerBackBtn.onclick = () => window.AppNavigation.navigate('dashboard');
    }

    // 2. Tab Switching: AI Screenshot vs Manual Form
    const tabUpload = document.getElementById('page-tab-quick-upload');
    const tabManual = document.getElementById('page-tab-manual-entry');
    const panelUpload = document.getElementById('page-panel-screenshot-upload');
    const panelManual = document.getElementById('page-panel-manual-entry');

    const switchTab = (tab) => {
      this.activeEntryTab = tab;
      if (tabUpload) tabUpload.classList.toggle('active', tab === 'upload');
      if (tabManual) tabManual.classList.toggle('active', tab === 'manual');
      if (panelUpload) panelUpload.classList.toggle('hidden', tab !== 'upload');
      if (panelManual) panelManual.classList.toggle('hidden', tab !== 'manual');
    };

    if (tabUpload) tabUpload.onclick = () => switchTab('upload');
    if (tabManual) tabManual.onclick = () => switchTab('manual');

    // 3. Category & Type auto-sync
    const catSelect = document.getElementById('page-expense-category');
    const typeSelect = document.getElementById('page-expense-type');
    if (catSelect && typeSelect) {
      catSelect.onchange = () => {
        const val = catSelect.value;
        if (val === 'Shopping' || val === 'Wish Shopping' || val === 'Entertainment') {
          typeSelect.value = 'Wish';
        } else {
          typeSelect.value = 'Pocket Money';
        }
      };
    }

    // 4. Manual Expense Form Submission (POST /api/expenses)
    const expenseForm = document.getElementById('page-dedicated-expense-form');
    if (expenseForm) {
      expenseForm.onsubmit = async (e) => {
        e.preventDefault();

        const title = expenseForm.elements['title'].value.trim();
        const rawAmount = parseFloat(expenseForm.elements['amount'].value);
        const amount = Math.round(rawAmount * 100) / 100;
        const category = expenseForm.elements['category'].value;
        const type = expenseForm.elements['type']?.value || ((category === 'Shopping' || category === 'Wish Shopping' || category === 'Entertainment') ? 'Wish' : 'Pocket Money');
        const paymentMethod = expenseForm.elements['paymentMethod'].value;
        const date = expenseForm.elements['date'].value;
        const notes = expenseForm.elements['notes']?.value.trim() || '';

        if (!title || isNaN(amount) || amount <= 0) {
          window.Toast.show('Invalid Amount', 'Please provide an expense title and positive amount.', 'warning');
          return;
        }

        const submitBtn = document.getElementById('page-btn-submit-expense');
        try {
          if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = `<span>Saving to MongoDB...</span>`;
          }

          await window.ExpenseService.createExpense({
            title,
            amount,
            category,
            type,
            paymentMethod,
            date,
            notes
          });

          window.Toast.show('Expense Saved!', `Recorded ${window.AppUtils.formatCurrency(amount)} (${type}) for ${title}.`, 'success');

          // Reset form
          expenseForm.reset();
          const dateInput = document.getElementById('page-expense-date');
          if (dateInput) dateInput.value = window.AppUtils.getTodayDateString();

          // Refresh dashboard in background
          if (window.DashboardView && window.DashboardView.loadDashboardData) {
            window.DashboardView.loadDashboardData().catch(() => {});
          }

          // Offer quick jump or stay
          setTimeout(() => {
            window.AppNavigation.navigate('dashboard');
          }, 800);
        } catch (err) {
          console.error('Create Expense Error:', err);
          window.Toast.show('Error', err.message || 'Failed to save expense to MongoDB.', 'error');
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = `
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <path d="M12 5v14M5 12h14"></path>
              </svg>
              <span>Save Expense & Sync</span>
            `;
          }
        }
      };
    }

    // 5. Screenshot File Selection & Dropzone
    const fileInput = document.getElementById('page-screenshot-file-input');
    const btnSelectFile = document.getElementById('page-btn-select-file');
    const dropzone = document.getElementById('page-screenshot-dropzone');
    const btnRemove = document.getElementById('page-btn-remove-preview');
    const btnExtractStore = document.getElementById('page-btn-extract-store-expense');

    if (btnSelectFile && fileInput) {
      btnSelectFile.onclick = (e) => {
        e.stopPropagation();
        fileInput.click();
      };
    }

    if (dropzone && fileInput) {
      dropzone.onclick = (e) => {
        if (e.target.closest('#page-dropzone-idle') && !e.target.closest('button')) {
          fileInput.click();
        }
      };

      dropzone.ondragover = (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
      };

      dropzone.ondragleave = () => {
        dropzone.classList.remove('dragover');
      };

      dropzone.ondrop = (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
        const file = e.dataTransfer?.files?.[0];
        if (file) {
          this.handleSelectedFile(file);
        }
      };
    }

    if (fileInput) {
      fileInput.onchange = (e) => {
        const file = e.target.files?.[0];
        if (file) {
          this.handleSelectedFile(file);
        }
      };
    }

    if (btnRemove) {
      btnRemove.onclick = (e) => {
        e.stopPropagation();
        this.resetScreenshotUpload();
      };
    }

    // 6. Extract & Store Expense via Backend AI API Call
    if (btnExtractStore) {
      btnExtractStore.onclick = async () => {
        if (!this.selectedScreenshotFile) {
          window.Toast.show('No File', 'Please select a payment screenshot image first.', 'warning');
          return;
        }

        try {
          this.isAnalyzingScreenshot = true;
          this.updateDropzoneState('loading');

          const response = await window.ExpenseService.uploadScreenshot(this.selectedScreenshotFile);

          if (response && response.success) {
            const data = response.extractedData || response.expense || {};
            const title = data.title || response.expense?.title || 'Payment';
            const amount = Number(data.amount || response.expense?.amount) || 0;

            this.isAnalyzingScreenshot = false;
            this.selectedScreenshotFile = null;
            this.previewDataUrl = null;
            this._hasUploadedBefore = true;

            // Reset upload dropzone to idle state
            this.resetScreenshotUpload();

            const selectBtnText = document.getElementById('page-btn-select-file-text');
            if (selectBtnText) selectBtnText.textContent = 'Upload Another Screenshot';

            // Show 5-second success notification banner in upload section
            this.showTemporarySuccess(
              'Expense Added Successfully!',
              `Recorded ${window.AppUtils.formatCurrency(amount)} for ${title} in MongoDB.`
            );

            // Toast notification
            window.Toast.show(
              'Expense Stored!',
              `Recorded ${window.AppUtils.formatCurrency(amount)} for ${title} in MongoDB.`,
              'success',
              5000
            );

            // Refresh dashboard in background
            if (window.DashboardView && window.DashboardView.loadDashboardData) {
              window.DashboardView.loadDashboardData().catch(() => {});
            }
          } else {
            throw new Error(response?.message || 'Failed to extract payment details.');
          }
        } catch (err) {
          console.error('Screenshot AI Extraction Error:', err);
          this.isAnalyzingScreenshot = false;
          this.updateDropzoneState('preview');
          window.Toast.show('Extraction Failed', err.message || 'Could not analyze screenshot. Try again or enter manually.', 'error', 5000);
        }
      };
    }

    // 7. Clipboard paste support (e.g. Win+Shift+S snipped screenshot)
    if (!this._pasteBound && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      this._pasteBound = true;
      window.addEventListener('paste', (e) => {
        if (window.AppNavigation && window.AppNavigation.activeView !== 'transaction-entry') return;
        if (this.activeEntryTab !== 'upload') return;
        const items = e.clipboardData?.items;
        if (!items) return;
        for (let i = 0; i < items.length; i++) {
          if (items[i].type && items[i].type.startsWith('image/')) {
            const file = items[i].getAsFile();
            if (file) {
              this.handleSelectedFile(file);
              window.Toast.show('Image Pasted', 'Payment screenshot ready to scan & store.', 'info');
              break;
            }
          }
        }
      });
    }
  },

  showTemporarySuccess(title, details) {
    const toast = document.getElementById('page-upload-success-toast');
    const titleEl = document.getElementById('page-success-toast-title');
    const detailsEl = document.getElementById('page-success-toast-details');
    const badgeEl = document.getElementById('page-success-toast-badge');
    if (!toast) return;

    if (this._successTimer) {
      clearInterval(this._successTimer);
      this._successTimer = null;
    }

    if (titleEl) titleEl.textContent = title;
    if (detailsEl) detailsEl.textContent = details;

    toast.classList.remove('hidden');
    toast.style.opacity = '1';

    let secondsLeft = 5;
    if (badgeEl) badgeEl.textContent = `${secondsLeft}s`;

    this._successTimer = setInterval(() => {
      secondsLeft -= 1;
      if (badgeEl) badgeEl.textContent = `${secondsLeft}s`;
      if (secondsLeft <= 0) {
        clearInterval(this._successTimer);
        this._successTimer = null;
        toast.style.opacity = '0';
        setTimeout(() => {
          if (toast) toast.classList.add('hidden');
        }, 300);
      }
    }, 1000);
  },

  handleSelectedFile(file) {
    if (!file) return;

    // Dismiss any active temporary success toast
    if (this._successTimer) {
      clearInterval(this._successTimer);
      this._successTimer = null;
    }
    const successToast = document.getElementById('page-upload-success-toast');
    if (successToast) successToast.classList.add('hidden');

    // Validate image format
    const validTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
    if (file.type && !validTypes.includes(file.type.toLowerCase())) {
      window.Toast.show('Invalid File', 'Please upload a PNG, JPG, or WEBP image screenshot.', 'warning');
      return;
    }

    // Validate size (10MB limit matching backend)
    if (file.size > 10 * 1024 * 1024) {
      window.Toast.show('File Too Large', 'Screenshot must be under 10MB.', 'warning');
      return;
    }

    this.selectedScreenshotFile = file;

    const reader = new FileReader();
    reader.onload = (e) => {
      this.previewDataUrl = e.target.result;
      const previewImg = document.getElementById('page-preview-image');
      const filenameEl = document.getElementById('page-preview-filename');
      const filesizeEl = document.getElementById('page-preview-filesize');

      if (previewImg) previewImg.src = this.previewDataUrl;
      if (filenameEl) filenameEl.textContent = file.name;
      if (filesizeEl) filesizeEl.textContent = `${(file.size / 1024).toFixed(1)} KB`;

      this.updateDropzoneState('preview');
    };
    reader.readAsDataURL(file);
  },

  resetScreenshotUpload() {
    this.selectedScreenshotFile = null;
    this.previewDataUrl = null;
    this.isAnalyzingScreenshot = false;

    const fileInput = document.getElementById('page-screenshot-file-input');
    if (fileInput) fileInput.value = '';

    this.updateDropzoneState('idle');
  },

  updateDropzoneState(state) {
    const idleEl = document.getElementById('page-dropzone-idle');
    const previewEl = document.getElementById('page-dropzone-preview');
    const loadingEl = document.getElementById('page-dropzone-loading');

    if (idleEl) idleEl.classList.toggle('hidden', state !== 'idle');
    if (previewEl) previewEl.classList.toggle('hidden', state !== 'preview');
    if (loadingEl) loadingEl.classList.toggle('hidden', state !== 'loading');
  }
};
