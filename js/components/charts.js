/**
 * Interactive SVG Chart Engine - Pure Vector, Retina-Crisp, Touch-Friendly
 * Works 100% offline with zero dependencies and smooth mobile animations.
 */

window.AppCharts = {
  // Vibrant color palette matching financial app UI
  PALETTE: [
    '#6366f1', // Indigo
    '#10b981', // Emerald
    '#f59e0b', // Amber
    '#06b6d4', // Cyan
    '#ec4899', // Pink
    '#8b5cf6', // Violet
    '#f97316', // Orange
    '#14b8a6', // Teal
    '#3b82f6', // Blue
    '#64748b'  // Slate
  ],

  getCategoryColor(categoryName, index = 0) {
    const map = {
      'pocket money': '#10b981',
      'pocketmoney': '#10b981',
      'wish shopping': '#f59e0b',
      'wishshopping': '#f59e0b',
      'bills & utilities': '#6366f1',
      'bills': '#6366f1',
      'utilities': '#6366f1',
      'food & dining': '#10b981',
      'food': '#10b981',
      'dining': '#10b981',
      'groceries & food': '#06b6d4',
      'groceries': '#06b6d4',
      'grocery': '#06b6d4',
      'apna mart': '#06b6d4',
      'health & medical': '#f43f5e',
      'healthcare': '#f43f5e',
      'health': '#f43f5e',
      'medical': '#f43f5e',
      'transport & travel': '#0ea5e9',
      'transport': '#0ea5e9',
      'travel': '#0ea5e9',
      'entertainment': '#8b5cf6',
      'education': '#3b82f6',
      'personal': '#ec4899',
      'shopping': '#f59e0b',
      'others': '#64748b'
    };

    const key = (categoryName || '').toLowerCase().trim();
    if (map[key]) return map[key];
    return this.PALETTE[index % this.PALETTE.length];
  },

  /**
   * Render 12-Month Expense Bar Chart
   * @param {HTMLElement} container
   * @param {Array} monthlyData [{ monthIndex, month, totalAmount, count }]
   * @param {number} currentMonth (1-12)
   */
  renderMonthlyBarChart(container, monthlyData = [], currentMonth = new Date().getMonth() + 1) {
    if (!container) return;

    if (!Array.isArray(monthlyData) || monthlyData.length === 0) {
      container.innerHTML = `
        <div class="chart-empty-state">
          <p>No monthly data available</p>
        </div>
      `;
      return;
    }

    const totalYearly = monthlyData.reduce((acc, m) => acc + (Number(m.totalAmount) || 0), 0);
    const maxAmount = Math.max(...monthlyData.map(m => Number(m.totalAmount) || 0), 5000);

    // Chart Dimensions
    const width = 640;
    const height = 240;
    const paddingLeft = 55;
    const paddingRight = 20;
    const paddingTop = 25;
    const paddingBottom = 40;

    const plotWidth = width - paddingLeft - paddingRight;
    const plotHeight = height - paddingTop - paddingBottom;
    const barWidth = Math.min(plotWidth / monthlyData.length - 12, 34);

    // Grid lines (4 intervals)
    const gridLines = [0, 0.25, 0.5, 0.75, 1];
    const gridSvg = gridLines.map(ratio => {
      const y = paddingTop + plotHeight * (1 - ratio);
      const val = Math.round(maxAmount * ratio);
      const label = val >= 1000 ? `₹${(val / 1000).toFixed(0)}k` : `₹${val}`;
      return `
        <line x1="${paddingLeft}" y1="${y}" x2="${width - paddingRight}" y2="${y}" stroke="rgba(226, 232, 240, 0.7)" stroke-dasharray="${ratio === 0 ? 'none' : '3,3'}" stroke-width="1"/>
        <text x="${paddingLeft - 8}" y="${y + 4}" fill="#94a3b8" font-size="10" font-family="var(--font-mono)" text-anchor="end">${label}</text>
      `;
    }).join('');

    // Bars
    const barsSvg = monthlyData.map((item, index) => {
      const amount = Number(item.totalAmount) || 0;
      const barHeight = maxAmount > 0 ? (amount / maxAmount) * plotHeight : 0;
      const x = paddingLeft + (index * (plotWidth / monthlyData.length)) + ((plotWidth / monthlyData.length - barWidth) / 2);
      const y = paddingTop + (plotHeight - barHeight);
      const isCurrent = item.monthIndex === currentMonth;

      const fill = isCurrent
        ? 'url(#primaryBarGradient)'
        : (amount > 0 ? 'url(#defaultBarGradient)' : '#e2e8f0');

      return `
        <g class="chart-bar-group" data-month="${item.month}" data-amount="${amount}" data-count="${item.count || 0}">
          <!-- Invisible wide touch trigger for easy mobile tapping -->
          <rect x="${x - 6}" y="${paddingTop}" width="${barWidth + 12}" height="${plotHeight}" fill="transparent" style="cursor: pointer;"/>
          
          <!-- Visible Rounded Bar -->
          <rect
            class="chart-bar-rect ${isCurrent ? 'current-month-bar' : ''}"
            x="${x}"
            y="${amount > 0 ? y : paddingTop + plotHeight - 3}"
            width="${barWidth}"
            height="${amount > 0 ? Math.max(barHeight, 4) : 3}"
            rx="4"
            ry="4"
            fill="${fill}"
          />

          <!-- Month Label -->
          <text
            x="${x + barWidth / 2}"
            y="${height - 14}"
            fill="${isCurrent ? 'var(--primary-600)' : '#64748b'}"
            font-size="11"
            font-weight="${isCurrent ? '700' : '500'}"
            font-family="var(--font-sans)"
            text-anchor="middle"
          >
            ${item.month}
          </text>

          ${isCurrent ? `
            <circle cx="${x + barWidth / 2}" cy="${height - 5}" r="2.5" fill="var(--primary-600)"/>
          ` : ''}
        </g>
      `;
    }).join('');

    container.innerHTML = `
      <div class="chart-wrapper">
        <svg viewBox="0 0 ${width} ${height}" class="interactive-chart-svg" preserveAspectRatio="xMidYMid meet">
          <defs>
            <linearGradient id="primaryBarGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#6366f1"/>
              <stop offset="100%" stop-color="#4f46e5"/>
            </linearGradient>
            <linearGradient id="defaultBarGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#93c5fd"/>
              <stop offset="100%" stop-color="#60a5fa"/>
            </linearGradient>
          </defs>

          ${gridSvg}
          ${barsSvg}
        </svg>

        <!-- Floating Dynamic Tooltip for Desktop & Mobile Touch -->
        <div class="chart-tooltip" id="bar-chart-tooltip" style="opacity: 0; pointer-events: none;"></div>
      </div>
    `;

    this.bindBarTooltips(container);
  },

  bindBarTooltips(container) {
    const tooltip = container.querySelector('#bar-chart-tooltip');
    const barGroups = container.querySelectorAll('.chart-bar-group');

    barGroups.forEach(group => {
      const showTooltip = (e) => {
        const month = group.getAttribute('data-month');
        const amount = parseFloat(group.getAttribute('data-amount')) || 0;
        const count = group.getAttribute('data-count');

        if (tooltip) {
          tooltip.innerHTML = `
            <strong>${month}</strong>
            <div class="tooltip-amount">${window.AppUtils.formatCurrency(amount)}</div>
            <div class="tooltip-count">${count} recorded transaction${count === '1' ? '' : 's'}</div>
          `;
          tooltip.style.opacity = '1';

          const rect = group.getBoundingClientRect();
          const containerRect = container.getBoundingClientRect();
          const left = rect.left - containerRect.left + rect.width / 2;
          const top = rect.top - containerRect.top - 10;

          tooltip.style.left = `${left}px`;
          tooltip.style.top = `${top}px`;
        }
      };

      const hideTooltip = () => {
        if (tooltip) tooltip.style.opacity = '0';
      };

      group.addEventListener('mouseenter', showTooltip);
      group.addEventListener('mouseleave', hideTooltip);
      group.addEventListener('touchstart', (e) => {
        showTooltip(e);
        e.stopPropagation();
      }, { passive: true });
    });

    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('touchstart', () => {
        if (tooltip) tooltip.style.opacity = '0';
      }, { passive: true });
    }
  },

  renderDonutChart(container, categoryData, totalExpense) {
    return this.renderCategoryDonutChart(container, categoryData, totalExpense);
  },

  /**
   * Render Category Distribution Donut Chart with interactive legend
   * @param {HTMLElement} container
   * @param {Array} categoryData [{ category, totalAmount, count, percentage }]
   * @param {number} totalExpense
   */
  renderCategoryDonutChart(container, categoryData = [], totalExpense = 0) {
    if (!container) return;

    if (!Array.isArray(categoryData) || categoryData.length === 0 || totalExpense <= 0) {
      container.innerHTML = `
        <div class="donut-empty-state">
          <div class="empty-donut-ring">
            <svg viewBox="0 0 160 160" width="140" height="140">
              <circle cx="80" cy="80" r="58" fill="none" stroke="#e2e8f0" stroke-width="18"/>
            </svg>
            <div class="empty-donut-center">
              <span>₹0</span>
              <small>No Expenses</small>
            </div>
          </div>
          <p class="text-secondary text-center" style="font-size: 0.825rem; margin-top: 0.75rem;">
            No category spending recorded for this period yet.
          </p>
        </div>
      `;
      return;
    }

    const size = 180;
    const radius = 64;
    const circumference = 2 * Math.PI * radius; // ~402.12
    let accumulatedAngle = 0;

    const segmentsSvg = categoryData.map((item, index) => {
      const color = this.getCategoryColor(item.category, index);
      const percent = Number(item.percentage) || 0;
      const strokeDash = (percent / 100) * circumference;
      const strokeGap = circumference - strokeDash;
      const strokeOffset = -accumulatedAngle;

      accumulatedAngle += strokeDash;

      return `
        <circle
          class="donut-segment"
          cx="90"
          cy="90"
          r="${radius}"
          fill="none"
          stroke="${color}"
          stroke-width="22"
          stroke-dasharray="${strokeDash} ${strokeGap}"
          stroke-dashoffset="${strokeOffset}"
          data-category="${window.AppUtils.escapeHtml(item.category)}"
          data-amount="${item.totalAmount}"
          data-percent="${percent}"
          style="transition: stroke-width 0.2s ease, opacity 0.2s ease; cursor: pointer;"
        />
      `;
    }).join('');

    const legendHtml = categoryData.map((item, index) => {
      const color = this.getCategoryColor(item.category, index);
      return `
        <div class="donut-legend-item" data-category="${window.AppUtils.escapeHtml(item.category)}">
          <div class="legend-left">
            <span class="legend-color-dot" style="background-color: ${color};"></span>
            <div class="legend-text">
              <span class="legend-name">${window.AppUtils.escapeHtml(item.category)}</span>
              <div class="legend-bar-wrap">
                <div class="legend-bar-fill" style="width: ${item.percentage}%; background-color: ${color};"></div>
              </div>
            </div>
          </div>
          <div class="legend-right">
            <span class="legend-amount">${window.AppUtils.formatCurrency(item.totalAmount)}</span>
            <span class="legend-percent">${item.percentage}%</span>
          </div>
        </div>
      `;
    }).join('');

    container.innerHTML = `
      <div class="donut-container">
        <div class="donut-graphic-wrap">
          <svg viewBox="0 0 ${size} ${size}" width="160" height="160" class="donut-svg">
            <g transform="rotate(-90 90 90)">
              <circle cx="90" cy="90" r="${radius}" fill="none" stroke="#f1f5f9" stroke-width="22"/>
              ${segmentsSvg}
            </g>
          </svg>
          <div class="donut-center-info" id="donut-center-info">
            <span class="donut-center-label">Total Outflow</span>
            <strong class="donut-center-value font-mono">${window.AppUtils.formatCurrency(totalExpense)}</strong>
            <small class="donut-center-count">${categoryData.length} Categories</small>
          </div>
        </div>

        <div class="donut-legend-list">
          ${legendHtml}
        </div>
      </div>
    `;

    this.bindDonutInteractivity(container, totalExpense);
  },

  bindDonutInteractivity(container, totalExpense) {
    const segments = container.querySelectorAll('.donut-segment');
    const legendItems = container.querySelectorAll('.donut-legend-item');
    const centerLabel = container.querySelector('.donut-center-label');
    const centerValue = container.querySelector('.donut-center-value');
    const centerCount = container.querySelector('.donut-center-count');

    const highlight = (catName, amount, percent) => {
      segments.forEach(s => {
        if (s.getAttribute('data-category') === catName) {
          s.style.strokeWidth = '28';
          s.style.opacity = '1';
        } else {
          s.style.strokeWidth = '20';
          s.style.opacity = '0.4';
        }
      });

      if (centerLabel) centerLabel.textContent = catName;
      if (centerValue) centerValue.textContent = window.AppUtils.formatCurrency(amount);
      if (centerCount) centerCount.textContent = `${percent}% of total`;
    };

    const reset = () => {
      segments.forEach(s => {
        s.style.strokeWidth = '22';
        s.style.opacity = '1';
      });
      if (centerLabel) centerLabel.textContent = 'Total Outflow';
      if (centerValue) centerValue.textContent = window.AppUtils.formatCurrency(totalExpense);
      if (centerCount) centerCount.textContent = `${segments.length} Categories`;
    };

    segments.forEach(seg => {
      seg.addEventListener('mouseenter', () => {
        const cat = seg.getAttribute('data-category');
        const amount = parseFloat(seg.getAttribute('data-amount')) || 0;
        const percent = seg.getAttribute('data-percent');
        highlight(cat, amount, percent);
      });
      seg.addEventListener('mouseleave', reset);
      seg.addEventListener('touchstart', (e) => {
        const cat = seg.getAttribute('data-category');
        const amount = parseFloat(seg.getAttribute('data-amount')) || 0;
        const percent = seg.getAttribute('data-percent');
        highlight(cat, amount, percent);
        e.stopPropagation();
      }, { passive: true });
    });

    legendItems.forEach(item => {
      item.addEventListener('mouseenter', () => {
        const cat = item.getAttribute('data-category');
        const seg = container.querySelector(`.donut-segment[data-category="${cat}"]`);
        if (seg) {
          const amount = parseFloat(seg.getAttribute('data-amount')) || 0;
          const percent = seg.getAttribute('data-percent');
          highlight(cat, amount, percent);
        }
      });
      item.addEventListener('mouseleave', reset);
    });
  },

  /**
   * Render Multi-Year Expense Bar Chart
   * @param {HTMLElement} container
   * @param {Array} yearlyData [{ year, totalAmount, count }]
   * @param {number} selectedYear
   */
  renderYearlyBarChart(container, yearlyData = [], selectedYear = new Date().getFullYear()) {
    if (!container) return;

    if (!Array.isArray(yearlyData) || yearlyData.length === 0) {
      container.innerHTML = `
        <div class="chart-empty-state" style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 190px; color: var(--text-muted); text-align: center;">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="margin-bottom: 0.5rem; opacity: 0.6;">
            <line x1="18" y1="20" x2="18" y2="10"></line>
            <line x1="12" y1="20" x2="12" y2="4"></line>
            <line x1="6" y1="20" x2="6" y2="14"></line>
          </svg>
          <p style="font-size: 0.9rem; font-weight: 500;">No multi-year expense records found</p>
          <small style="font-size: 0.8rem; opacity: 0.8;">Add expenses across different years to see multi-year comparisons</small>
        </div>
      `;
      return;
    }

    // Sort by year ascending
    const sorted = [...yearlyData].sort((a, b) => a.year - b.year);
    const maxAmount = Math.max(...sorted.map(y => Number(y.totalAmount) || 0), 10000);

    const width = 640;
    const height = 240;
    const paddingLeft = 55;
    const paddingRight = 20;
    const paddingTop = 25;
    const paddingBottom = 40;

    const plotWidth = width - paddingLeft - paddingRight;
    const plotHeight = height - paddingTop - paddingBottom;
    const barWidth = Math.min(plotWidth / sorted.length - 24, 60);

    // Grid lines (4 intervals)
    const gridLines = [0, 0.25, 0.5, 0.75, 1];
    const gridSvg = gridLines.map(ratio => {
      const y = paddingTop + plotHeight * (1 - ratio);
      const val = Math.round(maxAmount * ratio);
      const label = val >= 1000 ? `₹${(val / 1000).toFixed(0)}k` : `₹${val}`;
      return `
        <line x1="${paddingLeft}" y1="${y}" x2="${width - paddingRight}" y2="${y}" stroke="rgba(226, 232, 240, 0.7)" stroke-dasharray="${ratio === 0 ? 'none' : '3,3'}" stroke-width="1"/>
        <text x="${paddingLeft - 8}" y="${y + 4}" fill="#94a3b8" font-size="10" font-family="var(--font-mono)" text-anchor="end">${label}</text>
      `;
    }).join('');

    // Bars
    const barsSvg = sorted.map((item, index) => {
      const amount = Number(item.totalAmount) || 0;
      const barHeight = maxAmount > 0 ? (amount / maxAmount) * plotHeight : 0;
      const x = paddingLeft + (index * (plotWidth / sorted.length)) + ((plotWidth / sorted.length - barWidth) / 2);
      const y = paddingTop + (plotHeight - barHeight);
      const isSelected = item.year === selectedYear;

      const fill = isSelected
        ? 'url(#primaryYearGradient)'
        : (amount > 0 ? 'url(#cyanYearGradient)' : '#e2e8f0');

      return `
        <g class="chart-bar-group" data-month="Year ${item.year}" data-amount="${amount}" data-count="${item.count || 0}">
          <rect x="${x - 10}" y="${paddingTop}" width="${barWidth + 20}" height="${plotHeight}" fill="transparent" style="cursor: pointer;"/>
          
          <rect
            class="chart-bar-rect ${isSelected ? 'current-month-bar' : ''}"
            x="${x}"
            y="${amount > 0 ? y : paddingTop + plotHeight - 3}"
            width="${barWidth}"
            height="${amount > 0 ? Math.max(barHeight, 4) : 3}"
            rx="6"
            ry="6"
            fill="${fill}"
          />

          <text
            x="${x + barWidth / 2}"
            y="${height - 14}"
            fill="${isSelected ? 'var(--primary-600)' : '#64748b'}"
            font-size="12"
            font-weight="${isSelected ? '700' : '600'}"
            font-family="var(--font-mono)"
            text-anchor="middle"
          >
            ${item.year}
          </text>

          ${isSelected ? `
            <circle cx="${x + barWidth / 2}" cy="${height - 5}" r="2.5" fill="var(--primary-600)"/>
          ` : ''}
        </g>
      `;
    }).join('');

    container.innerHTML = `
      <div class="chart-wrapper">
        <svg viewBox="0 0 ${width} ${height}" class="interactive-chart-svg" preserveAspectRatio="xMidYMid meet">
          <defs>
            <linearGradient id="primaryYearGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#6366f1"/>
              <stop offset="100%" stop-color="#4338ca"/>
            </linearGradient>
            <linearGradient id="cyanYearGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#06b6d4"/>
              <stop offset="100%" stop-color="#0284c7"/>
            </linearGradient>
          </defs>

          ${gridSvg}
          ${barsSvg}
        </svg>

        <div class="chart-tooltip" id="bar-chart-tooltip" style="opacity: 0; pointer-events: none;"></div>
      </div>
    `;

    this.bindBarTooltips(container);
  }
};
