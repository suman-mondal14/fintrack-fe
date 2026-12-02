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
      'wish': '#f59e0b',
      'wishlist': '#f59e0b',
      'wish expense': '#f59e0b',
      'wish expenses': '#f59e0b',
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
            fill="${isCurrent ? '#e11d48' : '#64748b'}"
            font-size="11"
            font-weight="${isCurrent ? '700' : '500'}"
            font-family="var(--font-sans)"
            text-anchor="middle"
          >
            ${item.month}
          </text>

          ${isCurrent ? `
            <circle cx="${x + barWidth / 2}" cy="${height - 5}" r="2.5" fill="#e11d48"/>
          ` : ''}
        </g>
      `;
    }).join('');

    container.innerHTML = `
      <div class="chart-wrapper">
        <svg viewBox="0 0 ${width} ${height}" class="interactive-chart-svg" preserveAspectRatio="xMidYMid meet">
          <defs>
            <linearGradient id="primaryBarGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#f97316"/>
              <stop offset="100%" stop-color="#e11d48"/>
            </linearGradient>
            <linearGradient id="defaultBarGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#fdba74"/>
              <stop offset="100%" stop-color="#fb7185"/>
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
            <svg viewBox="0 0 200 200" width="190" height="190" class="donut-svg">
              <circle cx="100" cy="100" r="78" fill="none" stroke="#f1f5f9" stroke-width="18"/>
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

    const size = 200;
    const center = 100;
    const radius = 78;
    const strokeWidth = 18;
    const circumference = 2 * Math.PI * radius; // ~490.09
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
          cx="${center}"
          cy="${center}"
          r="${radius}"
          fill="none"
          stroke="${color}"
          stroke-width="${strokeWidth}"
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
          <svg viewBox="0 0 ${size} ${size}" width="190" height="190" class="donut-svg">
            <g transform="rotate(-90 ${center} ${center})">
              <circle cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="#f1f5f9" stroke-width="${strokeWidth}"/>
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
          s.style.strokeWidth = '22';
          s.style.opacity = '1';
        } else {
          s.style.strokeWidth = '16';
          s.style.opacity = '0.35';
        }
      });

      if (centerLabel) centerLabel.textContent = catName;
      if (centerValue) centerValue.textContent = window.AppUtils.formatCurrency(amount);
      if (centerCount) centerCount.textContent = `${percent}% of total`;
    };

    const reset = () => {
      segments.forEach(s => {
        s.style.strokeWidth = '18';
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
            fill="${isSelected ? '#e11d48' : '#64748b'}"
            font-size="12"
            font-weight="${isSelected ? '700' : '600'}"
            font-family="var(--font-mono)"
            text-anchor="middle"
          >
            ${item.year}
          </text>

          ${isSelected ? `
            <circle cx="${x + barWidth / 2}" cy="${height - 5}" r="2.5" fill="#e11d48"/>
          ` : ''}
        </g>
      `;
    }).join('');

    container.innerHTML = `
      <div class="chart-wrapper">
        <svg viewBox="0 0 ${width} ${height}" class="interactive-chart-svg" preserveAspectRatio="xMidYMid meet">
          <defs>
            <linearGradient id="primaryYearGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#f97316"/>
              <stop offset="100%" stop-color="#e11d48"/>
            </linearGradient>
            <linearGradient id="cyanYearGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#fdba74"/>
              <stop offset="100%" stop-color="#fb7185"/>
            </linearGradient>
          </defs>

          ${gridSvg}
          ${barsSvg}
        </svg>

        <div class="chart-tooltip" id="bar-chart-tooltip" style="opacity: 0; pointer-events: none;"></div>
      </div>
    `;

    this.bindBarTooltips(container);
  },

  /**
   * Render 12-Month Net Savings Bar Chart
   * @param {HTMLElement} container
   * @param {Array} savingsData [{ monthIndex, month, year, income, expense, savings, savingsRate }]
   * @param {number} currentMonth (1-12)
   */
  renderSavingsBarChart(container, savingsData = [], currentMonth = new Date().getMonth() + 1) {
    if (!container) return;

    if (!Array.isArray(savingsData) || savingsData.length === 0) {
      container.innerHTML = `
        <div class="chart-empty-state">
          <p>No savings data available</p>
        </div>
      `;
      return;
    }

    const rawValues = savingsData
      .filter(m => !m.isBeforeCreation)
      .map(m => Number(m.savings) || 0);
    const minVal = rawValues.length > 0 ? Math.min(...rawValues, 0) : 0;
    const maxVal = rawValues.length > 0 ? Math.max(...rawValues, 5000) : 5000;
    const hasDeficit = minVal < 0;

    // Chart Dimensions
    const width = 640;
    const height = 240;
    const paddingLeft = 58;
    const paddingRight = 20;
    const paddingTop = 25;
    const paddingBottom = 40;

    const plotWidth = width - paddingLeft - paddingRight;
    const plotHeight = height - paddingTop - paddingBottom;
    const barWidth = Math.min(plotWidth / savingsData.length - 12, 34);

    let gridSvg = '';
    let zeroY = paddingTop + plotHeight;

    if (!hasDeficit) {
      const gridLines = [0, 0.25, 0.5, 0.75, 1];
      gridSvg = gridLines.map(ratio => {
        const y = paddingTop + plotHeight * (1 - ratio);
        const val = Math.round(maxVal * ratio);
        const label = val >= 1000 ? `₹${(val / 1000).toFixed(0)}k` : `₹${val}`;
        return `
          <line x1="${paddingLeft}" y1="${y}" x2="${width - paddingRight}" y2="${y}" stroke="rgba(226, 232, 240, 0.7)" stroke-dasharray="${ratio === 0 ? 'none' : '3,3'}" stroke-width="1"/>
          <text x="${paddingLeft - 8}" y="${y + 4}" fill="#94a3b8" font-size="10" font-family="var(--font-mono)" text-anchor="end">${label}</text>
        `;
      }).join('');
      zeroY = paddingTop + plotHeight;
    } else {
      const totalRange = maxVal - minVal;
      zeroY = paddingTop + plotHeight * (maxVal / totalRange);
      const intervals = [minVal, minVal / 2, 0, maxVal / 2, maxVal];
      gridSvg = intervals.map(val => {
        const y = paddingTop + plotHeight * ((maxVal - val) / totalRange);
        const isZero = Math.abs(val) < 1;
        const prefix = val < 0 ? '-₹' : '₹';
        const absVal = Math.abs(Math.round(val));
        const label = absVal >= 1000 ? `${prefix}${(absVal / 1000).toFixed(0)}k` : `${prefix}${absVal}`;
        return `
          <line x1="${paddingLeft}" y1="${y}" x2="${width - paddingRight}" y2="${y}" stroke="${isZero ? '#cbd5e1' : 'rgba(226, 232, 240, 0.7)'}" stroke-dasharray="${isZero ? 'none' : '3,3'}" stroke-width="${isZero ? '1.5' : '1'}"/>
          <text x="${paddingLeft - 8}" y="${y + 4}" fill="${isZero ? '#64748b' : '#94a3b8'}" font-size="10" font-family="var(--font-mono)" text-anchor="end">${label}</text>
        `;
      }).join('');
    }

    // Bars
    const totalRange = hasDeficit ? (maxVal - minVal) : maxVal;
    const barsSvg = savingsData.map((item, index) => {
      const isBeforeCreation = !!item.isBeforeCreation;
      const isFuture = !!item.isFuture && (Number(item.savings) === 0);
      const savings = isBeforeCreation ? 0 : (Number(item.savings) || 0);
      const income = isBeforeCreation ? 0 : (Number(item.income) || 0);
      const expense = isBeforeCreation ? 0 : (Number(item.expense) || 0);
      const savingsRate = isBeforeCreation ? 0 : (Number(item.savingsRate) || 0);
      const isCurrent = item.monthIndex === currentMonth;
      const isSurplus = savings >= 0;

      const x = paddingLeft + (index * (plotWidth / savingsData.length)) + ((plotWidth / savingsData.length - barWidth) / 2);

      let barY, barH;
      if (!hasDeficit) {
        barH = maxVal > 0 ? (savings / maxVal) * plotHeight : 0;
        barY = paddingTop + (plotHeight - barH);
      } else {
        if (isSurplus) {
          barH = totalRange > 0 ? (savings / totalRange) * plotHeight : 0;
          barY = zeroY - barH;
        } else {
          barH = totalRange > 0 ? (Math.abs(savings) / totalRange) * plotHeight : 0;
          barY = zeroY;
        }
      }

      let fill;
      if (isBeforeCreation) {
        fill = '#e2e8f0';
      } else if (savings === 0 && expense === 0 && income === 0) {
        fill = '#e2e8f0';
      } else if (isCurrent) {
        fill = isSurplus ? 'url(#primarySavingsGradient)' : 'url(#roseDeficitGradient)';
      } else {
        fill = isSurplus ? 'url(#defaultSavingsGradient)' : 'url(#roseDeficitGradient)';
      }

      const displayHeight = (Math.abs(savings) > 0 && !isBeforeCreation) ? Math.max(barH, 4) : 3;
      const displayY = (Math.abs(savings) > 0 && !isBeforeCreation) ? barY : (zeroY - 3);

      return `
        <g class="chart-savings-bar-group"
           data-month="${item.month}"
           data-year="${item.year || ''}"
           data-savings="${savings}"
           data-income="${income}"
           data-expense="${expense}"
           data-rate="${savingsRate}"
           data-status="${isBeforeCreation ? 'before' : (isFuture ? 'future' : 'active')}">
          <rect x="${x - 6}" y="${paddingTop}" width="${barWidth + 12}" height="${plotHeight}" fill="transparent" style="cursor: pointer;"/>

          <rect
            class="chart-bar-rect ${isCurrent ? 'current-month-bar' : ''}"
            x="${x}"
            y="${displayY}"
            width="${barWidth}"
            height="${displayHeight}"
            rx="4"
            ry="4"
            fill="${fill}"
            ${isBeforeCreation ? 'opacity="0.5"' : ''}
          />

          <text
            x="${x + barWidth / 2}"
            y="${height - 14}"
            fill="${isCurrent ? '#059669' : (isBeforeCreation ? '#94a3b8' : '#64748b')}"
            font-size="11"
            font-weight="${isCurrent ? '700' : '500'}"
            font-family="var(--font-sans)"
            text-anchor="middle"
            ${isBeforeCreation ? 'opacity="0.6"' : ''}
          >
            ${item.month}
          </text>

          ${isCurrent ? `
            <circle cx="${x + barWidth / 2}" cy="${height - 5}" r="2.5" fill="#059669"/>
          ` : ''}
        </g>
      `;
    }).join('');

    container.innerHTML = `
      <div class="chart-wrapper">
        <svg viewBox="0 0 ${width} ${height}" class="interactive-chart-svg" preserveAspectRatio="xMidYMid meet">
          <defs>
            <linearGradient id="primarySavingsGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#10b981"/>
              <stop offset="100%" stop-color="#047857"/>
            </linearGradient>
            <linearGradient id="defaultSavingsGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#6ee7b7"/>
              <stop offset="100%" stop-color="#10b981"/>
            </linearGradient>
            <linearGradient id="roseDeficitGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#f43f5e"/>
              <stop offset="100%" stop-color="#be123c"/>
            </linearGradient>
          </defs>

          ${gridSvg}
          ${barsSvg}
        </svg>

        <div class="chart-tooltip" id="savings-chart-tooltip" style="opacity: 0; pointer-events: none;"></div>
      </div>
    `;

    this.bindSavingsBarTooltips(container);
  },

  bindSavingsBarTooltips(container) {
    const tooltip = container.querySelector('#savings-chart-tooltip');
    const barGroups = container.querySelectorAll('.chart-savings-bar-group');

    barGroups.forEach(group => {
      const showTooltip = (e) => {
        const status = group.getAttribute('data-status');
        const month = group.getAttribute('data-month');
        const year = group.getAttribute('data-year');
        const savings = parseFloat(group.getAttribute('data-savings')) || 0;
        const income = parseFloat(group.getAttribute('data-income')) || 0;
        const expense = parseFloat(group.getAttribute('data-expense')) || 0;
        const rate = group.getAttribute('data-rate');
        const isSurplus = savings >= 0;

        if (tooltip) {
          if (status === 'before') {
            const creationLabel = window.AuthService ? window.AuthService.getAccountCreationMonthLabel() : 'signup month';
            tooltip.innerHTML = `
              <strong>${month} ${year ? year : ''}</strong>
              <div class="tooltip-amount" style="color: #94a3b8; font-size: 0.85rem; font-weight: 600; margin: 0.2rem 0;">No Records Prior to Signup</div>
              <div class="tooltip-count" style="color: #64748b; font-size: 0.72rem;">Account created in ${creationLabel}</div>
            `;
          } else if (status === 'future') {
            tooltip.innerHTML = `
              <strong>${month} ${year ? year : ''}</strong>
              <div class="tooltip-amount" style="color: #94a3b8; font-size: 0.85rem; font-weight: 600; margin: 0.2rem 0;">Upcoming Month</div>
              <div class="tooltip-count" style="color: #64748b; font-size: 0.72rem;">No expenses or plan recorded yet</div>
            `;
          } else {
            tooltip.innerHTML = `
              <strong>${month} ${year ? year : ''}</strong>
              <div class="tooltip-amount" style="color: ${isSurplus ? '#34d399' : '#f87171'};">
                ${isSurplus ? '+' : '-'} ${window.AppUtils.formatCurrency(Math.abs(savings))}
              </div>
              <div class="tooltip-count">Inflow: ${window.AppUtils.formatCurrency(income)} • Spent: ${window.AppUtils.formatCurrency(expense)}</div>
              <div class="tooltip-rate" style="font-size: 0.72rem; color: #a7f3d0; margin-top: 0.2rem; font-weight: 600;">
                ${rate}% Net Savings Rate
              </div>
            `;
          }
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

  /**
   * Render Multi-Year Savings Bar Chart
   * @param {HTMLElement} container
   * @param {Array} yearlyData [{ year, income, expense, savings, savingsRate }]
   * @param {number} selectedYear
   */
  renderYearlySavingsBarChart(container, yearlyData = [], selectedYear = new Date().getFullYear()) {
    if (!container) return;

    if (!Array.isArray(yearlyData) || yearlyData.length === 0) {
      container.innerHTML = `
        <div class="chart-empty-state" style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 190px; color: var(--text-muted); text-align: center;">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="margin-bottom: 0.5rem; opacity: 0.6;">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
          </svg>
          <p style="font-size: 0.9rem; font-weight: 500;">No multi-year savings records found</p>
          <small style="font-size: 0.8rem; opacity: 0.8;">Records will populate as multiple years are tracked</small>
        </div>
      `;
      return;
    }

    const sorted = [...yearlyData].sort((a, b) => a.year - b.year);
    const rawValues = sorted.map(y => Number(y.savings) || 0);
    const minVal = Math.min(...rawValues, 0);
    const maxVal = Math.max(...rawValues, 10000);
    const hasDeficit = minVal < 0;

    const width = 640;
    const height = 240;
    const paddingLeft = 58;
    const paddingRight = 20;
    const paddingTop = 25;
    const paddingBottom = 40;

    const plotWidth = width - paddingLeft - paddingRight;
    const plotHeight = height - paddingTop - paddingBottom;
    const barWidth = Math.min(plotWidth / sorted.length - 24, 60);

    let gridSvg = '';
    let zeroY = paddingTop + plotHeight;

    if (!hasDeficit) {
      const gridLines = [0, 0.25, 0.5, 0.75, 1];
      gridSvg = gridLines.map(ratio => {
        const y = paddingTop + plotHeight * (1 - ratio);
        const val = Math.round(maxVal * ratio);
        const label = val >= 1000 ? `₹${(val / 1000).toFixed(0)}k` : `₹${val}`;
        return `
          <line x1="${paddingLeft}" y1="${y}" x2="${width - paddingRight}" y2="${y}" stroke="rgba(226, 232, 240, 0.7)" stroke-dasharray="${ratio === 0 ? 'none' : '3,3'}" stroke-width="1"/>
          <text x="${paddingLeft - 8}" y="${y + 4}" fill="#94a3b8" font-size="10" font-family="var(--font-mono)" text-anchor="end">${label}</text>
        `;
      }).join('');
      zeroY = paddingTop + plotHeight;
    } else {
      const totalRange = maxVal - minVal;
      zeroY = paddingTop + plotHeight * (maxVal / totalRange);
      const intervals = [minVal, minVal / 2, 0, maxVal / 2, maxVal];
      gridSvg = intervals.map(val => {
        const y = paddingTop + plotHeight * ((maxVal - val) / totalRange);
        const isZero = Math.abs(val) < 1;
        const prefix = val < 0 ? '-₹' : '₹';
        const absVal = Math.abs(Math.round(val));
        const label = absVal >= 1000 ? `${prefix}${(absVal / 1000).toFixed(0)}k` : `${prefix}${absVal}`;
        return `
          <line x1="${paddingLeft}" y1="${y}" x2="${width - paddingRight}" y2="${y}" stroke="${isZero ? '#cbd5e1' : 'rgba(226, 232, 240, 0.7)'}" stroke-dasharray="${isZero ? 'none' : '3,3'}" stroke-width="${isZero ? '1.5' : '1'}"/>
          <text x="${paddingLeft - 8}" y="${y + 4}" fill="${isZero ? '#64748b' : '#94a3b8'}" font-size="10" font-family="var(--font-mono)" text-anchor="end">${label}</text>
        `;
      }).join('');
    }

    const totalRange = hasDeficit ? (maxVal - minVal) : maxVal;
    const barsSvg = sorted.map((item, index) => {
      const savings = Number(item.savings) || 0;
      const income = Number(item.income) || 0;
      const expense = Number(item.expense) || 0;
      const savingsRate = Number(item.savingsRate) || 0;
      const isSelected = item.year === selectedYear;
      const isSurplus = savings >= 0;

      const x = paddingLeft + (index * (plotWidth / sorted.length)) + ((plotWidth / sorted.length - barWidth) / 2);

      let barY, barH;
      if (!hasDeficit) {
        barH = maxVal > 0 ? (savings / maxVal) * plotHeight : 0;
        barY = paddingTop + (plotHeight - barH);
      } else {
        if (isSurplus) {
          barH = totalRange > 0 ? (savings / totalRange) * plotHeight : 0;
          barY = zeroY - barH;
        } else {
          barH = totalRange > 0 ? (Math.abs(savings) / totalRange) * plotHeight : 0;
          barY = zeroY;
        }
      }

      let fill;
      if (isSelected) {
        fill = isSurplus ? 'url(#primaryYearSavingsGradient)' : 'url(#roseDeficitGradient)';
      } else {
        fill = isSurplus ? 'url(#emeraldYearGradient)' : 'url(#roseDeficitGradient)';
      }

      const displayHeight = Math.abs(savings) > 0 ? Math.max(barH, 4) : 3;
      const displayY = Math.abs(savings) > 0 ? barY : (zeroY - 3);

      return `
        <g class="chart-savings-bar-group"
           data-month="Year ${item.year}"
           data-year=""
           data-savings="${savings}"
           data-income="${income}"
           data-expense="${expense}"
           data-rate="${savingsRate}">
          <rect x="${x - 10}" y="${paddingTop}" width="${barWidth + 20}" height="${plotHeight}" fill="transparent" style="cursor: pointer;"/>

          <rect
            class="chart-bar-rect ${isSelected ? 'current-month-bar' : ''}"
            x="${x}"
            y="${displayY}"
            width="${barWidth}"
            height="${displayHeight}"
            rx="6"
            ry="6"
            fill="${fill}"
          />

          <text
            x="${x + barWidth / 2}"
            y="${height - 14}"
            fill="${isSelected ? '#059669' : '#64748b'}"
            font-size="12"
            font-weight="${isSelected ? '700' : '600'}"
            font-family="var(--font-mono)"
            text-anchor="middle"
          >
            ${item.year}
          </text>

          ${isSelected ? `
            <circle cx="${x + barWidth / 2}" cy="${height - 5}" r="2.5" fill="#059669"/>
          ` : ''}
        </g>
      `;
    }).join('');

    container.innerHTML = `
      <div class="chart-wrapper">
        <svg viewBox="0 0 ${width} ${height}" class="interactive-chart-svg" preserveAspectRatio="xMidYMid meet">
          <defs>
            <linearGradient id="primaryYearSavingsGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#10b981"/>
              <stop offset="100%" stop-color="#047857"/>
            </linearGradient>
            <linearGradient id="emeraldYearGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#34d399"/>
              <stop offset="100%" stop-color="#059669"/>
            </linearGradient>
            <linearGradient id="roseDeficitGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#f43f5e"/>
              <stop offset="100%" stop-color="#be123c"/>
            </linearGradient>
          </defs>

          ${gridSvg}
          ${barsSvg}
        </svg>

        <div class="chart-tooltip" id="savings-chart-tooltip" style="opacity: 0; pointer-events: none;"></div>
      </div>
    `;

    this.bindSavingsBarTooltips(container);
  },

  /**
   * Compute a clean rounded upper Y-axis bound for line/bar scales
   * @param {number} rawMax
   * @returns {number}
   */
  getNiceChartMax(rawMax) {
    const val = Number(rawMax) || 0;
    if (val <= 0) return 400;
    const magnitude = Math.pow(10, Math.floor(Math.log10(val)));
    const normalized = val / magnitude;
    let niceNorm = 10;
    if (normalized <= 1.2) niceNorm = 1.2;
    else if (normalized <= 1.6) niceNorm = 1.6;
    else if (normalized <= 2) niceNorm = 2;
    else if (normalized <= 3) niceNorm = 3;
    else if (normalized <= 4) niceNorm = 4;
    else if (normalized <= 5) niceNorm = 5;
    else if (normalized <= 8) niceNorm = 8;
    const result = Math.ceil(niceNorm * magnitude);
    return Math.max(result, 100);
  },

  /**
   * Render Daily Spending Line Chart for Day 1 .. daysInMonth
   * @param {HTMLElement} container
   * @param {Array} dailyData [{ day, date, totalAmount, count }]
   * @param {number} year
   * @param {number} month (1-12)
   */
  renderDailyLineChart(container, dailyData = [], year = new Date().getFullYear(), month = new Date().getMonth() + 1) {
    if (!container) return;

    const daysInMonth = new Date(year, month, 0).getDate();
    const monthNamesShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthShort = monthNamesShort[(month - 1)] || '';
    const monthPadded = String(month).padStart(2, '0');

    // Normalize continuous 1..daysInMonth array
    const dayMap = {};
    (Array.isArray(dailyData) ? dailyData : []).forEach(item => {
      const d = parseInt(item?.day, 10);
      if (d >= 1 && d <= daysInMonth) {
        dayMap[d] = {
          totalAmount: Number(item.totalAmount) || 0,
          count: Number(item.count) || 0
        };
      }
    });

    const series = Array.from({ length: daysInMonth }, (_, i) => {
      const day = i + 1;
      return {
        day,
        date: `${year}-${monthPadded}-${String(day).padStart(2, '0')}`,
        totalAmount: Math.round((dayMap[day]?.totalAmount || 0) * 100) / 100,
        count: dayMap[day]?.count || 0
      };
    });

    const rawMax = Math.max(...series.map(d => d.totalAmount), 0);
    const maxAmount = this.getNiceChartMax(rawMax);

    const width = 640;
    const height = 240;
    const paddingLeft = 52;
    const paddingRight = 18;
    const paddingTop = 24;
    const paddingBottom = 38;

    const plotWidth = width - paddingLeft - paddingRight;
    const plotHeight = height - paddingTop - paddingBottom;
    const baselineY = paddingTop + plotHeight;
    const stepX = series.length > 1 ? plotWidth / (series.length - 1) : plotWidth;

    const now = new Date();
    const isCurrentCalendarMonth = year === now.getFullYear() && month === (now.getMonth() + 1);
    const todayDate = now.getDate();

    const formatYLabel = (val) => {
      if (val >= 1000) {
        const k = val / 1000;
        return `₹${Number.isInteger(k) ? k : k.toFixed(1)}k`;
      }
      return `₹${Math.round(val)}`;
    };

    // Grid lines
    const gridRatios = [0, 0.25, 0.5, 0.75, 1];
    const gridSvg = gridRatios.map(ratio => {
      const y = paddingTop + plotHeight * (1 - ratio);
      const val = maxAmount * ratio;
      return `
        <line
          x1="${paddingLeft}"
          y1="${y.toFixed(1)}"
          x2="${width - paddingRight}"
          y2="${y.toFixed(1)}"
          stroke="rgba(226, 232, 240, 0.75)"
          stroke-dasharray="${ratio === 0 ? 'none' : '3,3'}"
          stroke-width="1"
        />
        <text
          x="${paddingLeft - 8}"
          y="${(y + 4).toFixed(1)}"
          fill="#94a3b8"
          font-size="10"
          font-family="var(--font-mono)"
          text-anchor="end"
        >${formatYLabel(val)}</text>
      `;
    }).join('');

    // Coordinate points for Day 1..daysInMonth
    const points = series.map((item, idx) => {
      const x = paddingLeft + (idx * stepX);
      const ratio = maxAmount > 0 ? Math.min(item.totalAmount / maxAmount, 1) : 0;
      const y = paddingTop + plotHeight * (1 - ratio);
      return { ...item, x, y };
    });

    const linePath = points
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');

    const areaPath = points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${points[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`
      : '';

    // Clean spaced X-axis day ticks: 1, 5, 10, 15, 20, 25, last day
    const labelDays = new Set([1, 5, 10, 15, 20, 25, daysInMonth]);
    const hitWidth = Math.max(stepX, 12);

    const pointsSvg = points.map((pt) => {
      const isToday = isCurrentCalendarMonth && pt.day === todayDate;
      const hasSpend = pt.totalAmount > 0;
      const showLabel = labelDays.has(pt.day);

      return `
        <g
          class="daily-point-group ${isToday ? 'is-today' : ''}"
          data-day="${pt.day}"
          data-label="${monthShort} ${String(pt.day).padStart(2, '0')}"
          data-amount="${pt.totalAmount}"
          data-count="${pt.count}"
        >
          <!-- Vertical hover crosshair -->
          <line
            class="daily-crosshair"
            x1="${pt.x.toFixed(1)}"
            y1="${paddingTop}"
            x2="${pt.x.toFixed(1)}"
            y2="${baselineY}"
            stroke="rgba(99, 102, 241, 0.35)"
            stroke-width="1"
            stroke-dasharray="3,3"
            opacity="0"
          />

          <!-- Wide invisible hit strip for easy hover/tap -->
          <rect
            x="${(pt.x - hitWidth / 2).toFixed(1)}"
            y="${paddingTop}"
            width="${hitWidth.toFixed(1)}"
            height="${plotHeight}"
            fill="transparent"
            style="cursor: pointer;"
          />

          <!-- Visible node point -->
          <circle
            class="daily-point-dot ${hasSpend ? 'has-spend' : ''} ${isToday ? 'is-today-dot' : ''}"
            cx="${pt.x.toFixed(1)}"
            cy="${pt.y.toFixed(1)}"
            r="${hasSpend ? (isToday ? 4.5 : 3.5) : (isToday ? 3.5 : 0)}"
            fill="${isToday ? '#4f46e5' : '#6366f1'}"
            stroke="#ffffff"
            stroke-width="1.5"
          />

          <!-- Hover highlight ring -->
          <circle
            class="daily-point-halo"
            cx="${pt.x.toFixed(1)}"
            cy="${pt.y.toFixed(1)}"
            r="6"
            fill="rgba(99, 102, 241, 0.22)"
            opacity="0"
          />

          ${showLabel ? `
            <text
              x="${pt.x.toFixed(1)}"
              y="${height - 14}"
              fill="${isToday ? '#4f46e5' : '#64748b'}"
              font-size="10.5"
              font-weight="${isToday ? '700' : '500'}"
              font-family="var(--font-mono)"
              text-anchor="middle"
            >${pt.day}</text>
          ` : ''}
        </g>
      `;
    }).join('');

    container.innerHTML = `
      <div class="chart-wrapper">
        <svg viewBox="0 0 ${width} ${height}" class="interactive-chart-svg" preserveAspectRatio="xMidYMid meet">
          <defs>
            <linearGradient id="dailyLineAreaGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#6366f1" stop-opacity="0.26"/>
              <stop offset="100%" stop-color="#6366f1" stop-opacity="0.01"/>
            </linearGradient>
            <linearGradient id="dailyLineStrokeGradient" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#4f46e5"/>
              <stop offset="50%" stop-color="#6366f1"/>
              <stop offset="100%" stop-color="#0ea5e9"/>
            </linearGradient>
          </defs>

          ${gridSvg}

          ${areaPath ? `<path d="${areaPath}" fill="url(#dailyLineAreaGradient)"/>` : ''}
          ${linePath ? `<path d="${linePath}" fill="none" stroke="url(#dailyLineStrokeGradient)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` : ''}

          ${pointsSvg}
        </svg>

        <div class="chart-tooltip" id="daily-line-tooltip" style="opacity: 0; pointer-events: none;"></div>
      </div>
    `;

    this.bindDailyLineTooltips(container);
  },

  bindDailyLineTooltips(container) {
    const tooltip = container.querySelector('#daily-line-tooltip');
    const groups = container.querySelectorAll('.daily-point-group');
    const wrapper = container.querySelector('.chart-wrapper');

    const hideAll = () => {
      if (tooltip) tooltip.style.opacity = '0';
      groups.forEach(g => {
        const ch = g.querySelector('.daily-crosshair');
        const hl = g.querySelector('.daily-point-halo');
        if (ch) ch.setAttribute('opacity', '0');
        if (hl) hl.setAttribute('opacity', '0');
      });
    };

    groups.forEach(group => {
      const showTooltip = () => {
        hideAll();
        const label = group.getAttribute('data-label') || '';
        const amount = parseFloat(group.getAttribute('data-amount')) || 0;
        const count = group.getAttribute('data-count') || '0';

        const ch = group.querySelector('.daily-crosshair');
        const hl = group.querySelector('.daily-point-halo');
        const dot = group.querySelector('.daily-point-dot');
        if (ch) ch.setAttribute('opacity', '1');
        if (hl) hl.setAttribute('opacity', '1');

        if (tooltip && wrapper) {
          tooltip.innerHTML = `
            <strong>${label}</strong>
            <div class="tooltip-amount">${window.AppUtils.formatCurrency(amount)}</div>
            <div class="tooltip-count">${count} recorded transaction${count === '1' ? '' : 's'}</div>
          `;

          const targetEl = dot || ch || group;
          const rect = targetEl.getBoundingClientRect();
          const containerRect = wrapper.getBoundingClientRect();
          const rawLeft = rect.left - containerRect.left + rect.width / 2;
          const top = Math.max(rect.top - containerRect.top - 10, 32);

          // Keep tooltip cleanly inside horizontal card bounds on edge days (Day 1 / Day 31)
          const pct = containerRect.width > 0 ? (rawLeft / containerRect.width) : 0.5;
          let tx = '-50%';
          if (pct < 0.16) tx = '-15%';
          else if (pct > 0.84) tx = '-85%';

          tooltip.style.transform = `translate(${tx}, -100%)`;
          tooltip.style.left = `${rawLeft}px`;
          tooltip.style.top = `${top}px`;
          tooltip.style.opacity = '1';
        }
      };

      group.addEventListener('mouseenter', showTooltip);
      group.addEventListener('touchstart', (e) => {
        e.preventDefault();
        showTooltip();
      }, { passive: false });
      group.addEventListener('mouseleave', hideAll);
    });

    if (wrapper) {
      wrapper.addEventListener('mouseleave', hideAll);
    }
  }
};
