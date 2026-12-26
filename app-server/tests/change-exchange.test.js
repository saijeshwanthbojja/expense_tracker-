const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { app } = require('../server');
const { createChangeExchangeRouter, LISTING_TTL_MS } = require('../routes/changeExchange');

function startTempServer() {
    return new Promise((resolve) => {
        const srv = app.listen(0, '127.0.0.1', () => {
            const addr = srv.address();
            resolve({ server: srv, baseUrl: `http://127.0.0.1:${addr.port}` });
        });
    });
}

function stopServer(srv) {
    return new Promise((resolve) => srv.close(resolve));
}

test('Static MVP assets serve cleanly (change-exchange.html, shared.js, shared.css)', async () => {
    const { server, baseUrl } = await startTempServer();
    try {
        for (const asset of ['/change-exchange.html', '/shared.js', '/shared.css', '/dashboard.html']) {
            const res = await fetch(`${baseUrl}${asset}`);
            assert.equal(res.status, 200, `${asset} should return 200`);
            const body = await res.text();
            assert.ok(body.length > 200, `${asset} should have content`);
            if (asset === '/change-exchange.html') {
                assert.match(body, /Change Radar/);
                assert.match(body, /Safe Handshake/);
                assert.match(body, /Cash vs\. UPI Split/);
            }
            if (asset === '/dashboard.html') {
                assert.match(body, /change-exchange\.html/);
            }
        }
    } finally {
        await stopServer(server);
    }
});

test('Full Change Exchange API lifecycle (filter, post, validate, match, wrong PIN, confirm PIN, karma, cancel, delete)', async () => {
    const { server, baseUrl } = await startTempServer();
    try {
        // 1. Status starts with seeded karma & anchor hubs
        const status0 = await (await fetch(`${baseUrl}/api/change-exchange/status`)).json();
        assert.equal(status0.success, true);
        assert.equal(status0.karmaPoints, 25);
        assert.ok(status0.activeListingsCount >= 4);

        // 2. Filter by mode and maxDistance
        const haveRes = await (await fetch(`${baseUrl}/api/change-exchange/listings?mode=have&maxDistance=250`)).json();
        assert.equal(haveRes.success, true);
        assert.ok(haveRes.listings.length >= 2);
        assert.ok(haveRes.listings.every(l => l.mode === 'have' && l.distanceMeters <= 250));

        // 3. Invalid filter rejected with 400
        const badFilter = await fetch(`${baseUrl}/api/change-exchange/listings?mode=invalid`);
        assert.equal(badFilter.status, 400);

        // 4. Validation rejects mismatched denomination sum
        const badDenom = await fetch(`${baseUrl}/api/change-exchange/listings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                mode: 'need',
                amount: 500,
                denominations: { '50': 5 },
                meetingSpot: 'Main Gate'
            })
        });
        assert.equal(badDenom.status, 400);

        // 5. Create valid listing with 30-min TTL
        const createRes = await fetch(`${baseUrl}/api/change-exchange/listings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                mode: 'need',
                ownerName: 'Test Student',
                amount: 500,
                denominations: { '100': 3, '50': 4 },
                distanceMeters: 90,
                meetingSpot: 'Block A Stairs',
                tip: 5,
                notes: 'Need auto change'
            })
        });
        assert.equal(createRes.status, 201);
        const created = await createRes.json();
        assert.equal(created.listing.status, 'active');
        const ttl = created.listing.expiresAt - created.listing.createdAt;
        assert.equal(ttl, LISTING_TTL_MS);

        // 6. Match listing -> generates 4-digit PIN
        const matchRes = await fetch(`${baseUrl}/api/change-exchange/listings/${created.listing.id}/match`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ requesterName: 'Peer Helper' })
        });
        assert.equal(matchRes.status, 201);
        const { match } = await matchRes.json();
        assert.match(match.swapPin, /^\d{4}$/);

        // 7. Double-matching rejected with 409
        const doubleMatch = await fetch(`${baseUrl}/api/change-exchange/listings/${created.listing.id}/match`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
        });
        assert.equal(doubleMatch.status, 409);

        // 8. Quick message works
        const msgRes = await fetch(`${baseUrl}/api/change-exchange/matches/${match.id}/message`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: 'At the stairs now', sender: 'you' })
        });
        assert.equal(msgRes.status, 201);

        // 9. Wrong PIN rejected with 400
        const wrongPin = match.swapPin === '0000' ? '1111' : '0000';
        const badConfirm = await fetch(`${baseUrl}/api/change-exchange/matches/${match.id}/confirm`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pin: wrongPin })
        });
        assert.equal(badConfirm.status, 400);

        // 10. Correct PIN confirms swap and awards +10 karma for supplying change
        const goodConfirm = await fetch(`${baseUrl}/api/change-exchange/matches/${match.id}/confirm`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pin: match.swapPin })
        });
        assert.equal(goodConfirm.status, 200);
        const confirmed = await goodConfirm.json();
        assert.equal(confirmed.karmaEarned, 10);
        assert.equal(confirmed.karmaPoints, 35);
        assert.equal(confirmed.completedSwaps, 3);

        // 11. Cancel flow re-opens listing
        const hubMatch = await (await fetch(`${baseUrl}/api/change-exchange/listings/hub-canteen/match`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ requesterName: 'Tester' })
        })).json();
        const cancelRes = await fetch(`${baseUrl}/api/change-exchange/matches/${hubMatch.match.id}/cancel`, {
            method: 'POST'
        });
        assert.equal(cancelRes.status, 200);
        const postCancelList = await (await fetch(`${baseUrl}/api/change-exchange/listings?mode=have`)).json();
        const hub = postCancelList.listings.find(l => l.id === 'hub-canteen');
        assert.equal(hub.status, 'active');

        // 12. Delete listing cleans up
        const delRes = await fetch(`${baseUrl}/api/change-exchange/listings/${created.listing.id}`, {
            method: 'DELETE'
        });
        assert.equal(delRes.status, 200);
    } finally {
        await stopServer(server);
    }
});

test('30-minute auto-expiry prunes stale listings', () => {
    const router = createChangeExchangeRouter();
    const target = router._state.listings.find(l => l.id === 'peer-ananya');
    assert.ok(target);
    assert.equal(target.status, 'active');
    router._pruneExpired(target.expiresAt + 1000);
    assert.equal(target.status, 'expired');
});

test('shared.js getCashUpiSplit() accurately separates Cash, UPI, and Other expenses', () => {
    const sharedCode = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'shared', 'shared.js'), 'utf8');
    const today = '2026-12-22';
    const store = new Map([
        ['spendwise_transactions', JSON.stringify([
            { id: '1', title: 'Auto', amount: 40, type: 'expense', category: 'Travel', date: today, payment: 'Cash' },
            { id: '2', title: 'Chai', amount: 20, type: 'expense', category: 'Food / grocery', date: today, payment: 'Cash' },
            { id: '3', title: 'Groceries', amount: 140, type: 'expense', category: 'Food / grocery', date: today, payment: 'UPI / QR' },
            { id: '4', title: 'Metro Card', amount: 100, type: 'expense', category: 'Travel', date: today, payment: 'Credit Card' },
            { id: '5', title: 'Salary', amount: 50000, type: 'income', category: 'Others', date: today, payment: 'Net Banking' },
            { id: '6', title: 'Yesterday Cash', amount: 999, type: 'expense', category: 'Others', date: '2026-12-21', payment: 'Cash' }
        ])]
    ]);

    const sandbox = {
        console,
        Date,
        localStorage: {
            getItem: (k) => (store.has(k) ? store.get(k) : null),
            setItem: (k, v) => store.set(k, v),
            removeItem: (k) => store.delete(k)
        },
        document: {
            addEventListener: () => {},
            querySelector: () => null,
            querySelectorAll: () => []
        }
    };

    vm.runInNewContext(sharedCode, sandbox);
    const split = sandbox.getCashUpiSplit(today);

    assert.equal(split.cash, 60);
    assert.equal(split.upi, 140);
    assert.equal(split.other, 100);
    assert.equal(split.total, 300);
    assert.equal(split.cashPct, 20);
    assert.equal(split.upiPct, 47);
    assert.equal(split.otherPct, 33);
});


test('PWA manifest, icons, service worker, and Radar Map serve cleanly', async () => {
    const { server, baseUrl } = await startTempServer();
    try {
        // Manifest JSON
        const manifestRes = await fetch(`${baseUrl}/manifest.webmanifest`);
        assert.equal(manifestRes.status, 200);
        const manifest = await manifestRes.json();
        assert.equal(manifest.display, 'standalone');
        assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2);
        assert.ok(Array.isArray(manifest.shortcuts) && manifest.shortcuts.length >= 2);

        // Service worker & icons
        for (const asset of ['/sw.js', '/notifications.js', '/icons/icon.svg', '/icons/icon-192.png', '/icons/icon-512.png']) {
            const res = await fetch(`${baseUrl}${asset}`);
            assert.equal(res.status, 200, `${asset} should return 200`);
            const buf = await res.arrayBuffer();
            assert.ok(buf.byteLength > 100, `${asset} should be non-empty`);
        }

        // HTML pages wire manifest + notifications.js + Radar Map
        const cxHtml = await (await fetch(`${baseUrl}/change-exchange.html`)).text();
        assert.match(cxHtml, /manifest\.webmanifest/);
        assert.match(cxHtml, /notifications\.js/);
        assert.match(cxHtml, /radar-map-svg/);
        assert.match(cxHtml, /btn-simulate-arrival/);

        const dashHtml = await (await fetch(`${baseUrl}/dashboard.html`)).text();
        assert.match(dashHtml, /manifest\.webmanifest/);
        assert.match(dashHtml, /notifications\.js/);
    } finally {
        await stopServer(server);
    }
});

test('Backend event stream records every MVP action and map arrival', async () => {
    const { server, baseUrl } = await startTempServer();
    try {
        const initEvt = await (await fetch(`${baseUrl}/api/change-exchange/events?since=0`)).json();
        assert.equal(initEvt.success, true);
        assert.ok(initEvt.events.some(e => e.type === 'map_ready'));
        const cursor = initEvt.latestId;

        // Post new map pin
        const created = await (await fetch(`${baseUrl}/api/change-exchange/listings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                mode: 'have',
                ownerName: 'Event Hub',
                amount: 200,
                denominations: { '20': 10 },
                distanceMeters: 150,
                bearingDeg: 45,
                meetingSpot: 'Gate 2'
            })
        })).json();
        assert.equal(created.success, true);

        // Match -> wrong PIN -> confirm -> delete
        const matched = await (await fetch(`${baseUrl}/api/change-exchange/listings/${created.listing.id}/match`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ requesterName: 'QA User' })
        })).json();

        await fetch(`${baseUrl}/api/change-exchange/matches/${matched.match.id}/message`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: 'On my way' })
        });

        await fetch(`${baseUrl}/api/change-exchange/matches/${matched.match.id}/confirm`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pin: matched.match.swapPin === '9999' ? '8888' : '9999' })
        });

        await fetch(`${baseUrl}/api/change-exchange/matches/${matched.match.id}/confirm`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pin: matched.match.swapPin })
        });

        await fetch(`${baseUrl}/api/change-exchange/listings/${created.listing.id}`, { method: 'DELETE' });

        const after = await (await fetch(`${baseUrl}/api/change-exchange/events?since=${cursor}`)).json();
        const types = new Set(after.events.map(e => e.type));
        for (const expected of ['listing_created', 'match_created', 'match_message', 'pin_failed', 'swap_completed', 'listing_deleted']) {
            assert.ok(types.has(expected), `Expected event type "${expected}", got: ${[...types].join(', ')}`);
        }
    } finally {
        await stopServer(server);
    }
});

test('notifications.js dispatches alerts for limits (85% & 100%+), map arrivals, and unread counts', () => {
    const code = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'shared', 'notifications.js'), 'utf8');
    const store = new Map();
    const nativeCalls = [];

    function MockNotification(title, options) {
        nativeCalls.push({ title, options });
        this.close = () => {};
    }
    MockNotification.permission = 'granted';

    const sandbox = {
        console,
        Date,
        Math,
        setTimeout: () => 0,
        Notification: MockNotification,
        localStorage: {
            getItem: (k) => (store.has(k) ? store.get(k) : null),
            setItem: (k, v) => store.set(k, v),
            removeItem: (k) => store.delete(k)
        },
        navigator: {},
        addEventListener: () => {},
        dispatchEvent: () => {}
    };

    vm.runInNewContext(code, sandbox);
    const notifyApi = sandbox.SpendwiseNotify;
    assert.ok(notifyApi);

    // Map arrival alert
    notifyApi.send({ title: 'New pin on map', body: 'Canteen ₹500', level: 'map', category: 'map' });
    assert.equal(notifyApi.getUnreadCount(), 1);
    assert.equal(nativeCalls.length, 1);

    // Expense limit crossing: daily 85%+ and category 100%+
    const prev = { todayExpense: 1000, dailyLimit: 2000, categorySpentMap: { 'Food / grocery': 900 } };
    const next = { todayExpense: 1750, dailyLimit: 2000, categorySpentMap: { 'Food / grocery': 1100 } };
    const alerts = notifyApi.checkBudgetLimits(next, { 'Food / grocery': 1000 }, prev);

    assert.equal(alerts.length, 2);
    assert.match(alerts[0].title, /Approaching daily limit/i);
    assert.equal(alerts[0].level, 'warning');
    assert.match(alerts[1].title, /budget exceeded/i);
    assert.equal(alerts[1].level, 'danger');
    assert.equal(notifyApi.getUnreadCount(), 3);
    assert.equal(nativeCalls.length, 3);

    notifyApi.markAllRead();
    assert.equal(notifyApi.getUnreadCount(), 0);
    notifyApi.clearAll();
    assert.equal(notifyApi.getHistory().length, 0);
});
