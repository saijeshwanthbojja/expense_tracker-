/**
 * Spendwise Shared Engine & Data Store
 * Controls state across all pages: dashboard.html, daily-budget.html, budget.html, analytics.html, process.html
 */

if (typeof window !== 'undefined' && !localStorage.getItem('token') && !localStorage.getItem('user')) {
    window.location.replace('web.html#register');
}

const CATEGORIES = [
    { id: 'Food / grocery', name: 'Food / grocery', color: '#4cc38a', budget: 15000 },
    { id: 'Shopping', name: 'Shopping', color: '#d99b26', budget: 10000 },
    { id: 'Wellness', name: 'Wellness', color: '#7a8296', budget: 4000 },
    { id: 'Travel', name: 'Travel', color: '#5b9bd5', budget: 8000 },
    { id: 'Health & wellness', name: 'Health & wellness', color: '#c46b82', budget: 6000 },
    { id: 'Investment', name: 'Investment', color: '#3caea3', budget: 25000 },
    { id: 'Education', name: 'Education', color: '#7c86c4', budget: 7000 },
    { id: 'Personal care', name: 'Personal care', color: '#d97745', budget: 4500 },
    { id: 'Others', name: 'Others', color: '#6c6c72', budget: 5000 }
];

const DEFAULT_TRANSACTIONS = [
    { id: '1', title: 'Whole Foods Market', amount: 1420, type: 'expense', category: 'Food / grocery', date: new Date().toISOString().split('T')[0], payment: 'UPI / QR' },
    { id: '2', title: 'Monthly Salary Inflow', amount: 85000, type: 'income', category: 'Others', date: new Date().toISOString().split('T')[0], payment: 'Net Banking' },
    { id: '3', title: 'Index Fund SIP', amount: 15000, type: 'investment', category: 'Investment', date: new Date().toISOString().split('T')[0], payment: 'Net Banking' },
    { id: '4', title: 'Uber Airport Ride', amount: 740, type: 'expense', category: 'Travel', date: new Date().toISOString().split('T')[0], payment: 'Credit Card' },
    { id: '5', title: 'Zara Summer Outfit', amount: 3850, type: 'expense', category: 'Shopping', date: new Date(Date.now() - 86400000).toISOString().split('T')[0], payment: 'Credit Card' },
    { id: '6', title: 'Yoga & Pilates Class', amount: 1200, type: 'expense', category: 'Wellness', date: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0], payment: 'UPI / QR' },
    { id: '7', title: 'Pharmacy Vitamins', amount: 890, type: 'expense', category: 'Health & wellness', date: new Date(Date.now() - 86400000 * 3).toISOString().split('T')[0], payment: 'UPI / QR' },
    { id: '8', title: 'Online Design Course', amount: 2400, type: 'expense', category: 'Education', date: new Date(Date.now() - 86400000 * 4).toISOString().split('T')[0], payment: 'Debit Card' },
    { id: '9', title: 'Hair Salon Treatment', amount: 1100, type: 'expense', category: 'Personal care', date: new Date(Date.now() - 86400000 * 5).toISOString().split('T')[0], payment: 'Cash' }
];

// Load transactions
function getTransactions() {
    const raw = localStorage.getItem('spendwise_transactions');
    if (!raw) {
        localStorage.setItem('spendwise_transactions', JSON.stringify(DEFAULT_TRANSACTIONS));
        return DEFAULT_TRANSACTIONS;
    }
    try {
        return JSON.parse(raw);
    } catch (e) {
        return DEFAULT_TRANSACTIONS;
    }
}

function saveTransactions(txList) {
    localStorage.setItem('spendwise_transactions', JSON.stringify(txList));
}

function getBudgets() {
    const map = {};
    CATEGORIES.forEach(c => { map[c.id] = c.budget; });
    try {
        const saved = JSON.parse(localStorage.getItem('spendwise_budgets') || '{}');
        Object.keys(saved).forEach(k => {
            const v = parseFloat(saved[k]);
            if (!isNaN(v) && v > 0) map[k] = v;
        });
    } catch (e) {}
    return map;
}

function setCategoryBudget(catId, limit) {
    const val = parseFloat(limit);
    if (!catId || isNaN(val) || val <= 0) return false;
    let saved = {};
    try {
        saved = JSON.parse(localStorage.getItem('spendwise_budgets') || '{}');
    } catch (e) {}
    saved[catId] = val;
    localStorage.setItem('spendwise_budgets', JSON.stringify(saved));
    if (typeof window !== 'undefined' && window.SpendwiseNotify) {
        window.SpendwiseNotify.send({
            title: `${catId} cap updated`,
            body: `Monthly budget limit set to ₹${val.toLocaleString('en-IN')}.`,
            level: 'info',
            category: 'limit',
            href: '/budget.html'
        });
        window.SpendwiseNotify.checkBudgetLimits(computeMetrics(), getBudgets());
    }
    return true;
}

const DEFAULT_WALLETS = [
    { id: 'UPI / QR', name: 'Bank / UPI', balance: 95000 },
    { id: 'Cash', name: 'Cash Wallet', balance: 18250 },
    { id: 'Credit Card', name: 'Credit Card', balance: 35000 }
];

function getWallets() {
    try {
        const raw = localStorage.getItem('spendwise_wallets');
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length) return parsed;
        }
    } catch (e) {}
    return DEFAULT_WALLETS;
}

function saveWallets(wallets) {
    localStorage.setItem('spendwise_wallets', JSON.stringify(wallets));
}

// Daily budget limit storage
function getDailyLimit() {
    const saved = localStorage.getItem('spendwise_daily_limit');
    if (saved) {
        const val = parseFloat(saved);
        if (!isNaN(val) && val > 0) return val;
    }
    return 10000;
}

function setDailyLimit(limit) {
    const val = parseFloat(limit);
    if (!isNaN(val) && val > 0) {
        localStorage.setItem('spendwise_daily_limit', val);
        if (typeof window !== 'undefined' && window.SpendwiseNotify) {
            window.SpendwiseNotify.send({
                title: 'Daily limit updated',
                body: `Daily spending limit set to ₹${val.toLocaleString('en-IN')}.`,
                level: 'info',
                category: 'limit',
                href: '/daily-budget.html'
            });
            window.SpendwiseNotify.checkBudgetLimits(computeMetrics(), getBudgets());
        }
        return true;
    }
    return false;
}

// Compute key financial metrics
function computeMetrics() {
    const transactions = getTransactions();
    const todayStr = new Date().toISOString().split('T')[0];

    let totalIncome = 0;
    let totalExpense = 0;
    let totalInvestment = 0;
    let todayExpense = 0;

    const categorySpentMap = {};
    CATEGORIES.forEach(c => categorySpentMap[c.id] = 0);

    transactions.forEach(t => {
        const amt = parseFloat(t.amount) || 0;
        if (t.type === 'income') {
            totalIncome += amt;
        } else if (t.type === 'expense') {
            totalExpense += amt;
            if (t.date === todayStr) todayExpense += amt;
            if (categorySpentMap[t.category] !== undefined) {
                categorySpentMap[t.category] += amt;
            } else {
                categorySpentMap['Others'] = (categorySpentMap['Others'] || 0) + amt;
            }
        } else if (t.type === 'investment') {
            totalInvestment += amt;
            totalExpense += amt;
            categorySpentMap['Investment'] = (categorySpentMap['Investment'] || 0) + amt;
        }
    });

    const openingBalance = getWallets().reduce((sum, w) => sum + (parseFloat(w.balance) || 0), 0);
    const netBalance = openingBalance + totalIncome - totalExpense;
    const savingsRate = totalIncome > 0 ? (((totalIncome - totalExpense + totalInvestment) / totalIncome) * 100).toFixed(1) : 0;
    const dailyLimit = getDailyLimit();
    const dailyRemaining = Math.max(0, dailyLimit - todayExpense);
    const dailyPct = Math.min(100, (todayExpense / dailyLimit) * 100);

    return {
        netBalance,
        totalIncome,
        totalExpense,
        totalInvestment,
        savingsRate,
        todayExpense,
        dailyRemaining,
        dailyLimit,
        dailyPct,
        categorySpentMap,
        transactions
    };
}

// Compute today's (or given date's) Cash vs. UPI vs. Other expense split
function getCashUpiSplit(dateStr) {
    const targetDate = dateStr || new Date().toISOString().split('T')[0];
    const transactions = getTransactions();
    let cash = 0;
    let upi = 0;
    let other = 0;

    transactions.forEach(t => {
        if (t.type !== 'expense' || t.date !== targetDate) return;
        const amt = parseFloat(t.amount) || 0;
        const payment = String(t.payment || '').toLowerCase();
        if (payment.includes('cash')) {
            cash += amt;
        } else if (payment.includes('upi') || payment.includes('qr')) {
            upi += amt;
        } else {
            other += amt;
        }
    });

    const total = cash + upi + other;
    const pct = (val) => (total > 0 ? Math.round((val / total) * 100) : 0);

    return {
        date: targetDate,
        cash,
        upi,
        other,
        total,
        cashPct: pct(cash),
        upiPct: pct(upi),
        otherPct: pct(other)
    };
}

// Delete transaction
function deleteTx(id, onUpdated) {
    let list = getTransactions();
    const removed = list.find(t => t.id === id);
    list = list.filter(t => t.id !== id);
    saveTransactions(list);
    if (removed && typeof window !== 'undefined' && window.SpendwiseNotify) {
        window.SpendwiseNotify.send({
            title: 'Transaction deleted',
            body: `Removed ${removed.title} (₹${Number(removed.amount).toLocaleString('en-IN')}).`,
            level: 'warning',
            category: 'expense',
            href: '/daily-budget.html'
        });
    }
    if (typeof onUpdated === 'function') onUpdated();
}

// Escape HTML utility
function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, m => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[m]);
}

// Init Shared Add Expense Modal on any page
function initAddExpenseModal(onAddedCallback) {
    const modal = document.getElementById('expense-modal');
    const openBtns = document.querySelectorAll('.trigger-add-modal');
    const closeBtn = document.getElementById('btn-close-modal');
    const form = document.getElementById('add-expense-form');
    const dateInput = document.getElementById('tx-date');
    const typeTabs = document.querySelectorAll('.type-tab');

    if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];

    let selectedType = 'expense';

    function openModal() {
        if (!modal) return;
        modal.classList.add('active');
        const amt = document.getElementById('tx-amount');
        if (amt) setTimeout(() => amt.focus(), 150);
    }

    function closeModal() {
        if (!modal) return;
        modal.classList.remove('active');
        if (form) form.reset();
        if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
        selectedType = 'expense';
        typeTabs.forEach(t => t.classList.toggle('active', t.dataset.type === 'expense'));
    }

    openBtns.forEach(btn => btn.addEventListener('click', openModal));
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal();
        });
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal && modal.classList.contains('active')) {
            closeModal();
        } else if ((e.key === 'n' || e.key === 'N') && modal && !modal.classList.contains('active') && e.target.tagName !== 'INPUT' && e.target.tagName !== 'SELECT') {
            e.preventDefault();
            openModal();
        }
    });

    typeTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            selectedType = tab.dataset.type;
            typeTabs.forEach(t => t.classList.toggle('active', t.dataset.type === selectedType));
        });
    });

    if (form) {
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const amount = parseFloat(document.getElementById('tx-amount').value);
            const title = document.getElementById('tx-title').value.trim();
            const category = document.getElementById('tx-category').value;
            const date = document.getElementById('tx-date').value;
            const payment = document.getElementById('tx-payment').value;
            const notes = document.getElementById('tx-notes') ? document.getElementById('tx-notes').value.trim() : '';

            if (!amount || !title) return;

            const newTx = {
                id: Date.now().toString(),
                amount,
                title,
                category,
                date,
                payment,
                notes,
                type: selectedType
            };

            const prevMetrics = computeMetrics();
            const list = getTransactions();
            list.unshift(newTx);
            saveTransactions(list);

            if (typeof window !== 'undefined' && window.SpendwiseNotify) {
                const label = selectedType === 'income' ? 'Income logged' : selectedType === 'investment' ? 'Investment logged' : 'Expense logged';
                window.SpendwiseNotify.send({
                    title: `${label}: ₹${amount.toLocaleString('en-IN')}`,
                    body: `${title} · ${category} (${payment})`,
                    level: selectedType === 'income' ? 'success' : 'info',
                    category: 'expense',
                    href: '/daily-budget.html'
                });
                if (selectedType === 'expense' || selectedType === 'investment') {
                    window.SpendwiseNotify.checkBudgetLimits(computeMetrics(), getBudgets(), prevMetrics);
                }
            }

            closeModal();
            if (typeof onAddedCallback === 'function') onAddedCallback();
        });
    }
}

function getUserInitials(name) {
    if (!name || typeof name !== 'string') return 'AE';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// User Profile & Signout Init in Sidebar
function initUserProfile() {
    let displayName = 'Alex Explorer';
    try {
        const savedUser = JSON.parse(localStorage.getItem('user') || '{}');
        const userDisplay = document.querySelectorAll('.user-name-display');
        if (savedUser && savedUser.name) {
            displayName = savedUser.name;
            userDisplay.forEach(el => el.textContent = savedUser.name);
        }
    } catch (e) {}

    const initials = getUserInitials(displayName);
    document.querySelectorAll('.user-avatar, .topbar-avatar').forEach(el => {
        el.textContent = initials;
    });

    document.querySelectorAll('.signout-link').forEach(link => {
        link.addEventListener('click', () => {
            localStorage.removeItem('user');
            localStorage.removeItem('token');
        });
    });
}

// Collapsible Sidebar, Mobile Drawer, Lucide Icons & Header Actions
function initSidebarAndHeader() {
    const sidebar = document.querySelector('aside.sidebar');
    if (!sidebar) return;

    const NAV_ICONS = {
        'dashboard.html': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/></svg>',
        'add-expense.html': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 12h8"/><path d="M12 8v8"/></svg>',
        'daily-budget.html': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></svg>',
        'budget.html': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>',
        'change-exchange.html': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>',
        'analytics.html': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></svg>',
        'process.html': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>',
        'subscription.html': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>'
    };

    // Inject crisp Lucide icons & tooltips into sidebar links
    sidebar.querySelectorAll('.nav-link').forEach(link => {
        const href = (link.getAttribute('href') || '').split('#')[0];
        const label = link.textContent.trim();
        if (label && !link.getAttribute('title')) {
            link.setAttribute('title', label);
        }
        if (NAV_ICONS[href] && !link.querySelector('svg')) {
            link.insertAdjacentHTML('afterbegin', NAV_ICONS[href]);
        }
    });

    // Ensure sidebar quick-add button has a crisp "+" icon for collapsed rail state
    const sidebarAddBtn = sidebar.querySelector('.sidebar-footer .quick-add-btn');
    if (sidebarAddBtn && !sidebarAddBtn.querySelector('svg')) {
        sidebarAddBtn.insertAdjacentHTML(
            'afterbegin',
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="M12 5v14"/></svg>'
        );
        sidebarAddBtn.setAttribute('title', 'Add expense (N)');
    }

    // Ensure sidebar user card always shows initials avatar
    const sidebarUser = sidebar.querySelector('.sidebar-user');
    if (sidebarUser && !sidebarUser.querySelector('.user-avatar')) {
        const userMeta = sidebarUser.querySelector('.user-meta');
        if (userMeta) {
            const wrap = document.createElement('div');
            wrap.className = 'user-avatar-wrap';
            const avatar = document.createElement('div');
            avatar.className = 'user-avatar';
            avatar.textContent = getUserInitials(
                sidebarUser.querySelector('.user-name-display')?.textContent
            );
            userMeta.parentNode.insertBefore(wrap, userMeta);
            wrap.appendChild(avatar);
            wrap.appendChild(userMeta);
        }
    }

    // Restore desktop collapsed preference
    if (localStorage.getItem('spendwise_sidebar_collapsed') === 'true') {
        document.body.classList.add('sidebar-collapsed');
    }

    // Backdrop for tablet/mobile slide-over sidebar
    let backdrop = document.querySelector('.sidebar-backdrop');
    if (!backdrop) {
        backdrop = document.createElement('div');
        backdrop.className = 'sidebar-backdrop';
        document.body.appendChild(backdrop);
    }

    const isMobileViewport = () => window.matchMedia('(max-width: 1024px)').matches;

    const closeMobileSidebar = () => {
        document.body.classList.remove('sidebar-mobile-open');
        backdrop.classList.remove('active');
    };

    const toggleSidebar = () => {
        if (isMobileViewport()) {
            const opening = !document.body.classList.contains('sidebar-mobile-open');
            document.body.classList.toggle('sidebar-mobile-open', opening);
            backdrop.classList.toggle('active', opening);
        } else {
            const collapsed = document.body.classList.toggle('sidebar-collapsed');
            localStorage.setItem('spendwise_sidebar_collapsed', String(collapsed));
        }
    };

    backdrop.addEventListener('click', closeMobileSidebar);

    // Close mobile drawer when navigating
    sidebar.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', () => {
            if (isMobileViewport()) closeMobileSidebar();
        });
    });

    // Enhance topbar with SidebarTrigger + Search/Bell/Avatar controls
    const topbar = document.querySelector('.page-topbar');
    if (topbar) {
        const titleGroup = topbar.querySelector('.page-title-group');
        if (titleGroup && !topbar.querySelector('.sidebar-trigger-btn')) {
            const leftWrap = document.createElement('div');
            leftWrap.className = 'topbar-left';

            const triggerBtn = document.createElement('button');
            triggerBtn.type = 'button';
            triggerBtn.className = 'sidebar-trigger-btn';
            triggerBtn.setAttribute('aria-label', 'Toggle navigation');
            triggerBtn.setAttribute('title', 'Toggle sidebar (Ctrl/Cmd + B)');
            triggerBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/></svg>';
            triggerBtn.addEventListener('click', toggleSidebar);

            titleGroup.parentNode.insertBefore(leftWrap, titleGroup);
            leftWrap.appendChild(triggerBtn);
            leftWrap.appendChild(titleGroup);
        }

        const topActions = topbar.querySelector('.page-top-actions');
        if (topActions && !topActions.querySelector('.topbar-avatar')) {
            const metrics = computeMetrics();
            const budgets = getBudgets();
            const alerts = [];
            Object.entries(metrics.categorySpentMap || {}).forEach(([cat, spent]) => {
                const cap = budgets[cat] || 0;
                if (cap > 0 && spent >= cap * 0.85) {
                    const pct = Math.round((spent / cap) * 100);
                    alerts.push(`${cat}: ${pct}% of ₹${cap.toLocaleString('en-IN')} used`);
                }
            });

            const searchAnchor = document.createElement('div');
            searchAnchor.className = 'topbar-popover-anchor';
            searchAnchor.innerHTML = `
                <button type="button" class="topbar-icon-btn" id="topbar-search-btn" aria-label="Search" title="Search">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                </button>
                <div class="topbar-popover" id="topbar-search-popover">
                    <div class="topbar-popover-title">Jump to</div>
                    <input type="text" class="topbar-search-input" id="topbar-search-input" placeholder="Search">
                    <div class="topbar-popover-list" id="topbar-search-results"></div>
                </div>
            `;

            const notifAnchor = document.createElement('div');
            notifAnchor.className = 'topbar-popover-anchor';
            notifAnchor.innerHTML = `
                <button type="button" class="topbar-icon-btn" id="topbar-notif-btn" aria-label="Notifications" title="Notifications & alerts">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>
                    <span class="topbar-notif-badge" id="topbar-notif-badge" style="display:none;">0</span>
                </button>
                <div class="topbar-popover notif-popover-panel" id="topbar-notif-popover">
                    <div class="topbar-popover-title">Alerts &amp; activity</div>
                    <div class="notif-toolbar">
                        <button type="button" class="notif-action-btn primary" id="notif-enable-btn">Enable Alerts</button>
                        <button type="button" class="notif-action-btn" id="notif-install-btn">Install App</button>
                        <button type="button" class="notif-action-btn" id="notif-read-btn">Mark read</button>
                        <button type="button" class="notif-action-btn" id="notif-clear-btn">Clear</button>
                    </div>
                    <div class="topbar-popover-list" id="topbar-notif-list" style="max-height: 300px; overflow-y: auto;"></div>
                </div>
            `;

            const avatarLink = document.createElement('a');
            avatarLink.href = 'dashboard.html';
            avatarLink.className = 'topbar-avatar';
            avatarLink.title = 'Main Summary';
            avatarLink.textContent = getUserInitials(
                sidebar.querySelector('.user-name-display')?.textContent
            );

            topActions.prepend(avatarLink);
            topActions.prepend(notifAnchor);
            topActions.prepend(searchAnchor);

            const searchBtn = searchAnchor.querySelector('#topbar-search-btn');
            const searchPop = searchAnchor.querySelector('#topbar-search-popover');
            const searchInput = searchAnchor.querySelector('#topbar-search-input');
            const searchResults = searchAnchor.querySelector('#topbar-search-results');
            const notifBtn = notifAnchor.querySelector('#topbar-notif-btn');
            const notifPop = notifAnchor.querySelector('#topbar-notif-popover');

            const quickItems = [
                { label: 'Main Summary', href: 'dashboard.html', tag: 'Page' },
                { label: 'Add Expense (Manual, OCR, CSV, SMS)', href: 'add-expense.html', tag: 'Page' },
                { label: 'Daily Budget & Transactions', href: 'daily-budget.html', tag: 'Page' },
                { label: 'Money Budgeting', href: 'budget.html', tag: 'Page' },
                { label: 'Change Exchange (P2P Cash & UPI Split)', href: 'change-exchange.html', tag: 'New' },
                { label: 'Visual Graphs & AI', href: 'analytics.html', tag: 'Page' },
                { label: 'Budget Process', href: 'process.html', tag: 'Page' },
                { label: 'Pro Access', href: 'subscription.html', tag: 'Page' }
            ];

            const renderSearchResults = (query) => {
                const q = query.trim().toLowerCase();
                const txMatches = getTransactions()
                    .filter(t => !q || t.title.toLowerCase().includes(q) || t.category.toLowerCase().includes(q))
                    .slice(0, 3)
                    .map(t => ({
                        label: `${t.title} (₹${Number(t.amount).toLocaleString('en-IN')})`,
                        href: 'daily-budget.html',
                        tag: t.type
                    }));
                const pageMatches = quickItems.filter(i => !q || i.label.toLowerCase().includes(q));
                const combined = [...pageMatches, ...txMatches].slice(0, 6);
                searchResults.innerHTML = combined.length
                    ? combined.map(item => `<a href="${item.href}" class="topbar-popover-item"><span>${item.label}</span><small style="color:var(--muted);">${item.tag}</small></a>`).join('')
                    : '<div class="topbar-popover-item"><span>No matches found</span></div>';
            };

            renderSearchResults('');

            searchBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                notifPop.classList.remove('open');
                searchPop.classList.toggle('open');
                if (searchPop.classList.contains('open')) {
                    setTimeout(() => searchInput.focus(), 50);
                }
            });

            searchInput.addEventListener('input', () => renderSearchResults(searchInput.value));

            const notifBadge = notifAnchor.querySelector('#topbar-notif-badge');
            const notifList = notifAnchor.querySelector('#topbar-notif-list');
            const enableBtn = notifAnchor.querySelector('#notif-enable-btn');
            const installBtn = notifAnchor.querySelector('#notif-install-btn');
            const readBtn = notifAnchor.querySelector('#notif-read-btn');
            const clearBtn = notifAnchor.querySelector('#notif-clear-btn');

            const formatAgo = (ts) => {
                const secs = Math.max(0, Math.floor((Date.now() - ts) / 1000));
                if (secs < 60) return 'now';
                if (secs < 3600) return `${Math.floor(secs / 60)}m`;
                if (secs < 86400) return `${Math.floor(secs / 3600)}h`;
                return `${Math.floor(secs / 86400)}d`;
            };

            const renderNotifCenter = () => {
                const api = window.SpendwiseNotify;
                if (!api) {
                    notifList.innerHTML = alerts.length
                        ? alerts.map(msg => `<a href="budget.html" class="notif-entry level-warning"><div class="notif-entry-title">${escapeHtml(msg)}</div></a>`).join('')
                        : `<div class="topbar-popover-item"><span>All caps within limit · Today ₹ ${metrics.todayExpense.toLocaleString('en-IN')}</span></div>`;
                    return;
                }
                const unread = api.getUnreadCount();
                if (unread > 0) {
                    notifBadge.style.display = 'inline-flex';
                    notifBadge.textContent = unread > 9 ? '9+' : String(unread);
                } else {
                    notifBadge.style.display = 'none';
                }

                const perm = api.getPermissionState();
                enableBtn.textContent = perm === 'granted' ? 'Alerts On' : 'Enable Alerts';
                enableBtn.disabled = perm === 'granted';
                installBtn.textContent = api.canInstallApp() ? 'Install App' : 'App Guide';

                const items = api.getHistory();
                if (!items.length) {
                    notifList.innerHTML = `<div class="topbar-popover-item"><span>All quiet — actions, map pins &amp; limits appear here.</span></div>`;
                    return;
                }
                notifList.innerHTML = items.slice(0, 25).map(n => `
                    <a href="${escapeHtml(n.href || '#')}" class="notif-entry level-${escapeHtml(n.level || 'info')} ${n.read ? '' : 'unread'}">
                        <div class="notif-entry-title">
                            <span>${escapeHtml(n.title)}</span>
                            <span class="notif-entry-time">${formatAgo(n.timestamp)}</span>
                        </div>
                        <div class="notif-entry-body">${escapeHtml(n.body)}</div>
                    </a>
                `).join('');
            };

            enableBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (window.SpendwiseNotify) window.SpendwiseNotify.requestPermission();
            });
            installBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (window.SpendwiseNotify) window.SpendwiseNotify.promptInstall();
            });
            readBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (window.SpendwiseNotify) window.SpendwiseNotify.markAllRead();
            });
            clearBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (window.SpendwiseNotify) window.SpendwiseNotify.clearAll();
            });

            window.addEventListener('spendwise:notify', renderNotifCenter);
            renderNotifCenter();

            notifBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                searchPop.classList.remove('open');
                notifPop.classList.toggle('open');
                if (notifPop.classList.contains('open')) {
                    renderNotifCenter();
                }
            });

            document.addEventListener('click', (e) => {
                if (!searchAnchor.contains(e.target)) searchPop.classList.remove('open');
                if (!notifAnchor.contains(e.target)) notifPop.classList.remove('open');
            });
        }
    }

    // Keyboard shortcuts: Cmd/Ctrl + B toggles sidebar, Escape closes mobile drawer & popovers
    document.addEventListener('keydown', (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
            e.preventDefault();
            toggleSidebar();
        } else if (e.key === 'Escape') {
            closeMobileSidebar();
            document.querySelectorAll('.topbar-popover.open').forEach(p => p.classList.remove('open'));
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    initSidebarAndHeader();
    initUserProfile();
    if (typeof window !== 'undefined' && window.SpendwiseNotify) {
        const bootKey = `spendwise_limit_boot_${new Date().toISOString().split('T')[0]}`;
        if (!sessionStorage.getItem(bootKey)) {
            sessionStorage.setItem(bootKey, '1');
            window.SpendwiseNotify.checkBudgetLimits(computeMetrics(), getBudgets());
        }
    }
});