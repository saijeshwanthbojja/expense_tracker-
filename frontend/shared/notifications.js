/**
 * Spendwise Unified Notification & PWA Engine
 * Works across:
 *  - Normal websites / desktop browsers (In-app Toast + Bell Feed + Web Notification API)
 *  - Installable Android & desktop PWAs (ServiceWorker showNotification + Vibration + Install Prompt)
 *
 * Fires notifications for:
 *  - Every expense limitation (85% warning & 100%+ exceeded for daily limit & category caps)
 *  - Every new item arriving in the Change Exchange Radar Map
 *  - Every MVP action (expense/income/investment add/delete, limit updates, listings, matches, PINs, swaps)
 */

(function (global) {
    const STORAGE_KEY = 'spendwise_notifications';
    const MAX_NOTIFICATIONS = 60;
    let swRegistration = null;
    let deferredInstallPrompt = null;
    let toastContainer = null;

    function getHistory() {
        try {
            const raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            return [];
        }
    }

    function saveHistory(list) {
        try {
            if (global.localStorage) {
                global.localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, MAX_NOTIFICATIONS)));
            }
        } catch (e) {}
    }

    function getUnreadCount() {
        return getHistory().filter((n) => !n.read).length;
    }

    function emitChange(item) {
        if (typeof global.dispatchEvent === 'function' && typeof global.CustomEvent === 'function') {
            global.dispatchEvent(new global.CustomEvent('spendwise:notify', {
                detail: { item, unread: getUnreadCount(), history: getHistory() }
            }));
        }
    }

    function ensureToastContainer() {
        if (typeof global.document === 'undefined' || !global.document.body) return null;
        if (toastContainer && global.document.body.contains(toastContainer)) return toastContainer;
        let el = global.document.getElementById('sw-toast-stack');
        if (!el) {
            el = global.document.createElement('div');
            el.id = 'sw-toast-stack';
            el.className = 'sw-toast-stack';
            el.setAttribute('aria-live', 'polite');
            global.document.body.appendChild(el);
        }
        toastContainer = el;
        return el;
    }

    function renderToast(item) {
        const stack = ensureToastContainer();
        if (!stack) return;

        const toast = global.document.createElement('div');
        toast.className = `sw-toast sw-toast-${item.level || 'info'}`;
        toast.setAttribute('role', 'status');

        const titleEl = global.document.createElement('div');
        titleEl.className = 'sw-toast-title';
        titleEl.textContent = item.title;

        const bodyEl = global.document.createElement('div');
        bodyEl.className = 'sw-toast-body';
        bodyEl.textContent = item.body;

        const closeBtn = global.document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'sw-toast-close';
        closeBtn.setAttribute('aria-label', 'Dismiss notification');
        closeBtn.textContent = '×';
        closeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            toast.remove();
        });

        const contentWrap = global.document.createElement('div');
        contentWrap.className = 'sw-toast-content';
        contentWrap.appendChild(titleEl);
        contentWrap.appendChild(bodyEl);

        toast.appendChild(contentWrap);
        toast.appendChild(closeBtn);

        if (item.href) {
            toast.style.cursor = 'pointer';
            toast.addEventListener('click', () => {
                global.location.href = item.href;
            });
        }

        stack.prepend(toast);
        while (stack.children.length > 4) {
            stack.lastElementChild.remove();
        }

        global.setTimeout(() => {
            toast.classList.add('leaving');
            global.setTimeout(() => toast.remove(), 220);
        }, item.level === 'danger' ? 6000 : 4200);
    }

    function sendNativeNotification(item) {
        const title = item.title;
        const options = {
            body: item.body,
            icon: '/icons/icon-192.png',
            badge: '/icons/icon-192.png',
            tag: item.tag || `spendwise-${item.category || 'event'}-${item.id}`,
            renotify: true,
            vibrate: item.level === 'danger' ? [180, 80, 180] : [100],
            data: { url: item.href || '/change-exchange.html' }
        };

        // Preferred for Android PWAs & installed desktop web apps
        if (swRegistration && typeof swRegistration.showNotification === 'function') {
            swRegistration.showNotification(title, options).catch(() => {});
            return;
        }

        // Standard Web Browser Notification API
        if (typeof global.Notification === 'function' && global.Notification.permission === 'granted') {
            try {
                const n = new global.Notification(title, options);
                n.onclick = () => {
                    try {
                        global.focus();
                        if (item.href) global.location.href = item.href;
                    } catch (e) {}
                    n.close();
                };
            } catch (e) {}
        }
    }

    function send(payload) {
        if (!payload || !payload.title) return null;
        const item = {
            id: payload.id || `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title: String(payload.title),
            body: String(payload.body || ''),
            level: payload.level || 'info', // info | success | warning | danger | map
            category: payload.category || 'mvp', // limit | map | swap | expense | system
            href: payload.href || '',
            tag: payload.tag || '',
            timestamp: payload.timestamp || Date.now(),
            read: false
        };

        const history = getHistory();
        history.unshift(item);
        saveHistory(history);

        renderToast(item);
        if (global.navigator && typeof global.navigator.vibrate === 'function' && (item.level === 'danger' || item.level === 'warning')) {
            try {
                global.navigator.vibrate(item.level === 'danger' ? [140, 60, 140] : [80]);
            } catch (e) {}
        }
        if (payload.native !== false) {
            sendNativeNotification(item);
        }
        emitChange(item);
        return item;
    }

    function markAllRead() {
        const list = getHistory().map((n) => ({ ...n, read: true }));
        saveHistory(list);
        emitChange(null);
        return list;
    }

    function clearAll() {
        saveHistory([]);
        emitChange(null);
    }

    function getPermissionState() {
        if (typeof global.Notification !== 'function') return 'unsupported';
        return global.Notification.permission;
    }

    async function requestPermission() {
        if (typeof global.Notification !== 'function') {
            send({
                title: 'In-app alerts active',
                body: 'This browser does not expose OS push notifications; all alerts still appear in the toast & bell feed.',
                level: 'info',
                category: 'system',
                native: false
            });
            return 'unsupported';
        }
        try {
            const res = await global.Notification.requestPermission();
            if (res === 'granted') {
                send({
                    title: 'Notifications enabled',
                    body: 'Expense limits, map arrivals, and every MVP action will notify you on web and Android.',
                    level: 'success',
                    category: 'system',
                    href: '/change-exchange.html'
                });
            }
            emitChange(null);
            return res;
        } catch (e) {
            return 'denied';
        }
    }

    /**
     * Checks daily budget limit & every category budget cap.
     * Fires warning at >= 85% and critical danger at >= 100%.
     * If `prevMetrics` is supplied, fires whenever a threshold is crossed or newly exceeded;
     * otherwise fires once per day/threshold bucket (via localStorage key).
     */
    function checkBudgetLimits(metrics, budgets, prevMetrics) {
        if (!metrics) return [];
        const alerts = [];
        const today = new Date().toISOString().split('T')[0];

        const dailyLimit = Number(metrics.dailyLimit) || 0;
        const todayExpense = Number(metrics.todayExpense) || 0;
        const prevToday = prevMetrics ? Number(prevMetrics.todayExpense) || 0 : null;

        if (dailyLimit > 0) {
            const pct = Math.round((todayExpense / dailyLimit) * 100);
            const prevPct = prevToday !== null ? Math.round((prevToday / dailyLimit) * 100) : -1;

            if (pct >= 100 && (prevPct === -1 || prevPct < 100 || todayExpense > prevToday)) {
                alerts.push(send({
                    title: `Daily limit reached (${pct}%)`,
                    body: `Spent ₹${todayExpense.toLocaleString('en-IN')} of ₹${dailyLimit.toLocaleString('en-IN')} today.`,
                    level: 'danger',
                    category: 'limit',
                    href: '/daily-budget.html',
                    tag: `limit-daily-100-${today}`
                }));
            } else if (pct >= 85 && pct < 100 && (prevPct === -1 || prevPct < 85)) {
                alerts.push(send({
                    title: `Approaching daily limit (${pct}%)`,
                    body: `₹${Math.max(0, dailyLimit - todayExpense).toLocaleString('en-IN')} remaining from your ₹${dailyLimit.toLocaleString('en-IN')} daily cap.`,
                    level: 'warning',
                    category: 'limit',
                    href: '/daily-budget.html',
                    tag: `limit-daily-85-${today}`
                }));
            }
        }

        const spentMap = metrics.categorySpentMap || {};
        const prevSpentMap = (prevMetrics && prevMetrics.categorySpentMap) || null;
        const budgetMap = budgets || {};

        Object.keys(budgetMap).forEach((cat) => {
            const cap = Number(budgetMap[cat]) || 0;
            if (cap <= 0) return;
            const spent = Number(spentMap[cat]) || 0;
            const pct = Math.round((spent / cap) * 100);
            const prevSpent = prevSpentMap ? (Number(prevSpentMap[cat]) || 0) : null;
            const prevPct = prevSpent !== null ? Math.round((prevSpent / cap) * 100) : -1;

            if (pct >= 100 && (prevPct === -1 || prevPct < 100 || spent > prevSpent)) {
                alerts.push(send({
                    title: `${cat} budget exceeded (${pct}%)`,
                    body: `₹${spent.toLocaleString('en-IN')} spent vs ₹${cap.toLocaleString('en-IN')} monthly cap.`,
                    level: 'danger',
                    category: 'limit',
                    href: '/budget.html',
                    tag: `limit-cat-100-${cat}-${today}`
                }));
            } else if (pct >= 85 && pct < 100 && (prevPct === -1 || prevPct < 85)) {
                alerts.push(send({
                    title: `${cat} nearing limit (${pct}%)`,
                    body: `₹${spent.toLocaleString('en-IN')} of ₹${cap.toLocaleString('en-IN')} used.`,
                    level: 'warning',
                    category: 'limit',
                    href: '/budget.html',
                    tag: `limit-cat-85-${cat}-${today}`
                }));
            }
        });

        return alerts;
    }

    function canInstallApp() {
        return Boolean(deferredInstallPrompt);
    }

    async function promptInstall() {
        if (!deferredInstallPrompt) {
            send({
                title: 'Install Spendwise App',
                body: 'In Chrome/Edge on Android or Desktop, open the browser menu and tap "Install app" or "Add to Home screen".',
                level: 'info',
                category: 'system',
                native: false
            });
            return false;
        }
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        emitChange(null);
        if (choice && choice.outcome === 'accepted') {
            send({
                title: 'Spendwise installed!',
                body: 'You can now launch Spendwise directly from your home screen or app drawer.',
                level: 'success',
                category: 'system'
            });
            return true;
        }
        return false;
    }

    function registerServiceWorker() {
        if (typeof global.navigator === 'undefined' || !('serviceWorker' in global.navigator)) return;
        global.navigator.serviceWorker.register('/sw.js')
            .then((reg) => {
                swRegistration = reg;
            })
            .catch(() => {});
    }

    if (typeof global.addEventListener === 'function') {
        global.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            deferredInstallPrompt = e;
            emitChange(null);
        });
        global.addEventListener('appinstalled', () => {
            deferredInstallPrompt = null;
            send({
                title: 'Spendwise app ready',
                body: 'Installed as an app — offline mode and notifications are active.',
                level: 'success',
                category: 'system'
            });
        });
        global.addEventListener('load', registerServiceWorker);
    }

    global.SpendwiseNotify = {
        send,
        getHistory,
        getUnreadCount,
        markAllRead,
        clearAll,
        getPermissionState,
        requestPermission,
        checkBudgetLimits,
        canInstallApp,
        promptInstall
    };
})(typeof window !== 'undefined' ? window : globalThis);
