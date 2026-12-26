/**
 * Hyperlocal Change Exchange Router (Express 4.x)
 *
 * Offline P2P note-breaking matching engine:
 * - Zero custody: Spendwise never holds user funds or processes digital cash transfers.
 * - Supply-first seeding: trusted local anchor hubs (canteen, tea stall, xerox, pharmacy).
 * - 30-minute auto-expiry TTL on every listing so stale pins disappear automatically.
 * - Safe Handshake: 4-digit cryptographic Swap PIN + karma reward on physical exchange.
 */

const express = require('express');
const crypto = require('crypto');

const LISTING_TTL_MS = 30 * 60 * 1000; // 30 minutes
const ALLOWED_MODES = new Set(['have', 'need']);
const ALLOWED_DENOMINATIONS = new Set([10, 20, 50, 100, 200, 500]);

function createSeedListings(now = Date.now()) {
    return [
        {
            id: 'hub-canteen',
            mode: 'have',
            ownerName: 'Main Block Canteen',
            verified: true,
            isAnchorHub: true,
            trustScore: 4.9,
            swapsCompleted: 142,
            amount: 500,
            denominations: { '100': 3, '50': 4 },
            distanceMeters: 120,
            bearingDeg: 35,
            meetingSpot: 'Main Canteen Counter #2',
            tip: 0,
            notes: 'Breaking ₹500 notes into ₹100s & ₹50s between 9 AM – 6 PM.',
            status: 'active',
            createdAt: now,
            expiresAt: now + 6 * 60 * 60 * 1000 // Anchor hubs stay active for 6h in demo
        },
        {
            id: 'hub-tea-stall',
            mode: 'have',
            ownerName: 'Raju Tea Stall',
            verified: true,
            isAnchorHub: true,
            trustScore: 4.8,
            swapsCompleted: 96,
            amount: 200,
            denominations: { '20': 5, '10': 10 },
            distanceMeters: 210,
            bearingDeg: 115,
            meetingSpot: 'East Gate Tea Corner',
            tip: 0,
            notes: 'Plenty of ₹10 and ₹20 notes after morning rush.',
            status: 'active',
            createdAt: now,
            expiresAt: now + 6 * 60 * 60 * 1000
        },
        {
            id: 'hub-xerox',
            mode: 'have',
            ownerName: 'Campus Xerox & Print',
            verified: true,
            isAnchorHub: true,
            trustScore: 4.9,
            swapsCompleted: 74,
            amount: 500,
            denominations: { '50': 6, '20': 10 },
            distanceMeters: 340,
            bearingDeg: 210,
            meetingSpot: 'Library Basement Print Desk',
            tip: 0,
            notes: 'Happy to swap loose ₹50/₹20 notes for crisp ₹500 notes.',
            status: 'active',
            createdAt: now,
            expiresAt: now + 6 * 60 * 60 * 1000
        },
        {
            id: 'peer-ananya',
            mode: 'need',
            ownerName: 'Ananya R. (Campus ID)',
            verified: true,
            isAnchorHub: false,
            trustScore: 4.7,
            swapsCompleted: 11,
            amount: 500,
            denominations: { '100': 3, '50': 4 },
            distanceMeters: 280,
            bearingDeg: 300,
            meetingSpot: 'Main Gate Auto Stand',
            tip: 5,
            notes: 'Need small notes for auto ride back home.',
            status: 'active',
            createdAt: now,
            expiresAt: now + LISTING_TTL_MS
        },
        {
            id: 'hub-pharmacy',
            mode: 'need',
            ownerName: 'MedPlus Corner Pharmacy',
            verified: true,
            isAnchorHub: true,
            trustScore: 4.9,
            swapsCompleted: 63,
            amount: 500,
            denominations: { '20': 10, '10': 30 },
            distanceMeters: 480,
            bearingDeg: 165,
            meetingSpot: 'Corner Pharmacy Billing Counter',
            tip: 10,
            notes: 'Looking for ₹10/₹20 change for cash customers.',
            status: 'active',
            createdAt: now,
            expiresAt: now + 6 * 60 * 60 * 1000
        }
    ];
}

function normalizeDenominations(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        return { error: 'Denominations must be an object mapping note values to counts.' };
    }
    const cleaned = {};
    let total = 0;
    for (const [denomStr, rawCount] of Object.entries(input)) {
        const denom = Number(denomStr);
        const count = Number(rawCount);
        if (!ALLOWED_DENOMINATIONS.has(denom)) {
            return { error: `Unsupported denomination: ${denomStr}. Allowed: 10, 20, 50, 100, 200, 500.` };
        }
        if (!Number.isInteger(count) || count < 0 || count > 200) {
            return { error: `Invalid count for ₹${denom}. Must be an integer between 0 and 200.` };
        }
        if (count > 0) {
            cleaned[String(denom)] = count;
            total += denom * count;
        }
    }
    if (total <= 0) {
        return { error: 'At least one denomination count must be greater than 0.' };
    }
    return { cleaned, total };
}

function createChangeExchangeRouter() {
    const router = express.Router();

    const state = {
        listings: createSeedListings(),
        matches: [],
        karmaPoints: 25,
        completedSwaps: 2,
        events: [],
        nextEventId: 1
    };

    function recordEvent(type, title, body, level = 'info', meta = {}) {
        const evt = {
            id: state.nextEventId++,
            type,
            title,
            body,
            level,
            meta,
            timestamp: Date.now()
        };
        state.events.push(evt);
        if (state.events.length > 100) {
            state.events.splice(0, state.events.length - 100);
        }
        return evt;
    }

    recordEvent(
        'map_ready',
        'Change Radar map live',
        `${state.listings.length} verified hubs & peers active within 500 m.`,
        'map'
    );

    function pruneExpired(now = Date.now()) {
        state.listings.forEach(item => {
            if (item.status === 'active' && item.expiresAt <= now) {
                item.status = 'expired';
                recordEvent(
                    'listing_expired',
                    'Map pin expired',
                    `${item.ownerName} (₹${item.amount}) reached its 30-min expiry.`,
                    'warning',
                    { listingId: item.id }
                );
            }
        });
    }

    function generatePin() {
        return String(crypto.randomInt(1000, 10000));
    }

    // GET /api/change-exchange/events?since=<eventId>
    router.get('/events', (req, res) => {
        pruneExpired();
        const since = Number(req.query.since) || 0;
        const events = state.events.filter(e => e.id > since);
        const latestId = state.events.length ? state.events[state.events.length - 1].id : since;
        res.json({
            success: true,
            latestId,
            events
        });
    });

    // GET /api/change-exchange/status
    router.get('/status', (req, res) => {
        pruneExpired();
        const activeListings = state.listings.filter(l => l.status === 'active');
        const openMatches = state.matches.filter(m => m.status === 'pending');
        res.json({
            success: true,
            karmaPoints: state.karmaPoints,
            completedSwaps: state.completedSwaps,
            activeListingsCount: activeListings.length,
            openMatchesCount: openMatches.length,
            openMatches,
            recentCompleted: state.matches.filter(m => m.status === 'completed').slice(0, 10)
        });
    });

    // GET /api/change-exchange/listings?mode=have|need&maxDistance=1000
    router.get('/listings', (req, res) => {
        pruneExpired();
        const { mode, maxDistance, includeExpired } = req.query;

        let items = state.listings.filter(l =>
            includeExpired === 'true' ? true : l.status === 'active' || l.status === 'matched'
        );

        if (mode && mode !== 'all') {
            if (!ALLOWED_MODES.has(mode)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid mode filter. Use "have", "need", or "all".'
                });
            }
            items = items.filter(l => l.mode === mode);
        }

        if (maxDistance !== undefined && maxDistance !== '' && maxDistance !== 'all') {
            const dist = Number(maxDistance);
            if (Number.isNaN(dist) || dist <= 0) {
                return res.status(400).json({
                    success: false,
                    message: 'maxDistance must be a positive number in meters.'
                });
            }
            items = items.filter(l => l.distanceMeters <= dist);
        }

        items.sort((a, b) => a.distanceMeters - b.distanceMeters);

        res.json({
            success: true,
            count: items.length,
            listings: items
        });
    });

    // POST /api/change-exchange/listings
    router.post('/listings', (req, res) => {
        pruneExpired();
        const {
            mode,
            ownerName,
            amount,
            denominations,
            distanceMeters = 150,
            meetingSpot,
            tip = 0,
            notes = ''
        } = req.body || {};

        if (!ALLOWED_MODES.has(mode)) {
            return res.status(400).json({
                success: false,
                message: 'mode is required and must be "have" or "need".'
            });
        }

        const numericAmount = Number(amount);
        if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 5000) {
            return res.status(400).json({
                success: false,
                message: 'amount must be a number between 1 and 5000 INR.'
            });
        }

        const spot = typeof meetingSpot === 'string' ? meetingSpot.trim() : '';
        if (!spot) {
            return res.status(400).json({
                success: false,
                message: 'meetingSpot is required (use a public landmark).'
            });
        }

        const numericTip = Number(tip) || 0;
        if (numericTip < 0 || numericTip > 50) {
            return res.status(400).json({
                success: false,
                message: 'tip must be between ₹0 and ₹50.'
            });
        }

        const numericDist = Number(distanceMeters);
        if (!Number.isFinite(numericDist) || numericDist < 0 || numericDist > 5000) {
            return res.status(400).json({
                success: false,
                message: 'distanceMeters must be between 0 and 5000.'
            });
        }

        let cleanDenoms = denominations;
        if (denominations) {
            const parsed = normalizeDenominations(denominations);
            if (parsed.error) {
                return res.status(400).json({ success: false, message: parsed.error });
            }
            if (parsed.total !== numericAmount) {
                return res.status(400).json({
                    success: false,
                    message: `Denomination total (₹${parsed.total}) must equal amount (₹${numericAmount}).`
                });
            }
            cleanDenoms = parsed.cleaned;
        } else {
            cleanDenoms = { '50': Math.max(1, Math.floor(numericAmount / 50)) };
        }

        const now = Date.now();
        const listing = {
            id: `cx-${crypto.randomBytes(4).toString('hex')}`,
            mode,
            ownerName: (typeof ownerName === 'string' && ownerName.trim()) ? ownerName.trim().slice(0, 60) : 'Verified Member',
            verified: true,
            isAnchorHub: false,
            trustScore: 4.8,
            swapsCompleted: state.completedSwaps,
            amount: numericAmount,
            denominations: cleanDenoms,
            distanceMeters: Math.round(numericDist),
            bearingDeg: Number.isFinite(Number(req.body.bearingDeg)) ? ((Number(req.body.bearingDeg) % 360) + 360) % 360 : crypto.randomInt(0, 360),
            meetingSpot: spot.slice(0, 120),
            tip: numericTip,
            notes: typeof notes === 'string' ? notes.trim().slice(0, 200) : '',
            status: 'active',
            createdAt: now,
            expiresAt: now + LISTING_TTL_MS
        };

        state.listings.unshift(listing);
        recordEvent(
            'listing_created',
            `New map pin: ${listing.mode === 'have' ? 'Has Change' : 'Needs Change'} ₹${listing.amount}`,
            `${listing.ownerName} at ${listing.meetingSpot} (${listing.distanceMeters} m away).`,
            'map',
            { listingId: listing.id, mode: listing.mode, amount: listing.amount }
        );
        res.status(201).json({
            success: true,
            message: 'Listing posted with 30-minute auto-expiry.',
            listing
        });
    });

    // DELETE /api/change-exchange/listings/:id
    router.delete('/listings/:id', (req, res) => {
        const idx = state.listings.findIndex(l => l.id === req.params.id);
        if (idx === -1) {
            return res.status(404).json({ success: false, message: 'Listing not found.' });
        }
        const [removed] = state.listings.splice(idx, 1);
        state.matches = state.matches.filter(m => m.listingId !== removed.id || m.status === 'completed');
        recordEvent(
            'listing_deleted',
            'Map pin removed',
            `${removed.ownerName} (₹${removed.amount}) was removed from Change Radar.`,
            'info',
            { listingId: removed.id }
        );
        res.json({ success: true, message: 'Listing removed.', id: removed.id });
    });

    // POST /api/change-exchange/listings/:id/match
    router.post('/listings/:id/match', (req, res) => {
        pruneExpired();
        const listing = state.listings.find(l => l.id === req.params.id);
        if (!listing) {
            return res.status(404).json({ success: false, message: 'Listing not found.' });
        }
        if (listing.status !== 'active') {
            return res.status(409).json({
                success: false,
                message: `Listing is currently ${listing.status} and cannot be matched.`
            });
        }

        const requesterName = (req.body && typeof req.body.requesterName === 'string' && req.body.requesterName.trim())
            ? req.body.requesterName.trim().slice(0, 60)
            : 'Alex Explorer';
        const meetingSpot = (req.body && typeof req.body.meetingSpot === 'string' && req.body.meetingSpot.trim())
            ? req.body.meetingSpot.trim().slice(0, 120)
            : listing.meetingSpot;

        const match = {
            id: `mt-${crypto.randomBytes(4).toString('hex')}`,
            listingId: listing.id,
            listingMode: listing.mode,
            ownerName: listing.ownerName,
            requesterName,
            amount: listing.amount,
            denominations: listing.denominations,
            tip: listing.tip,
            meetingSpot,
            swapPin: generatePin(),
            status: 'pending',
            messages: [
                {
                    sender: 'system',
                    text: `Safe Handshake started. Meet at ${meetingSpot} and verify the 4-digit PIN after counting physical notes.`,
                    at: Date.now()
                }
            ],
            createdAt: Date.now(),
            completedAt: null,
            karmaEarned: 0
        };

        listing.status = 'matched';
        state.matches.unshift(match);
        recordEvent(
            'match_created',
            'Safe Handshake started',
            `${requesterName} matched with ${listing.ownerName} (₹${listing.amount}) at ${meetingSpot}.`,
            'info',
            { matchId: match.id, listingId: listing.id }
        );

        res.status(201).json({
            success: true,
            message: 'Match created. Share the 4-digit PIN only after verifying physical notes.',
            match
        });
    });

    // POST /api/change-exchange/matches/:matchId/message
    router.post('/matches/:matchId/message', (req, res) => {
        const match = state.matches.find(m => m.id === req.params.matchId);
        if (!match) {
            return res.status(404).json({ success: false, message: 'Match not found.' });
        }
        if (match.status !== 'pending') {
            return res.status(409).json({ success: false, message: 'Cannot message a closed match.' });
        }
        const text = (req.body && typeof req.body.text === 'string') ? req.body.text.trim() : '';
        if (!text) {
            return res.status(400).json({ success: false, message: 'Message text is required.' });
        }
        const msg = {
            sender: (req.body.sender === 'peer') ? 'peer' : 'you',
            text: text.slice(0, 200),
            at: Date.now()
        };
        match.messages.push(msg);
        recordEvent(
            'match_message',
            'New handshake message',
            `${msg.sender === 'you' ? 'You' : match.ownerName}: ${msg.text}`,
            'info',
            { matchId: match.id }
        );
        res.status(201).json({ success: true, message: msg, match });
    });

    // POST /api/change-exchange/matches/:matchId/confirm
    router.post('/matches/:matchId/confirm', (req, res) => {
        const match = state.matches.find(m => m.id === req.params.matchId);
        if (!match) {
            return res.status(404).json({ success: false, message: 'Match not found.' });
        }
        if (match.status !== 'pending') {
            return res.status(409).json({
                success: false,
                message: `Match is already ${match.status}.`
            });
        }

        const pin = (req.body && req.body.pin !== undefined) ? String(req.body.pin).trim() : '';
        if (pin !== match.swapPin) {
            recordEvent(
                'pin_failed',
                'Swap PIN mismatch',
                `Rejected PIN attempt for ${match.ownerName} (₹${match.amount}).`,
                'danger',
                { matchId: match.id }
            );
            return res.status(400).json({
                success: false,
                message: 'Invalid 4-digit Swap PIN. Confirm the code after exchanging physical notes.'
            });
        }

        // Reward more karma when supplying small change (addresses the P2P free-riding problem)
        const karmaEarned = match.listingMode === 'need' ? 10 : 5;
        match.status = 'completed';
        match.completedAt = Date.now();
        match.karmaEarned = karmaEarned;
        match.messages.push({
            sender: 'system',
            text: `Swap verified! Earned +${karmaEarned} karma points.`,
            at: Date.now()
        });

        const listing = state.listings.find(l => l.id === match.listingId);
        if (listing) {
            listing.status = 'completed';
            listing.swapsCompleted += 1;
        }

        state.karmaPoints += karmaEarned;
        state.completedSwaps += 1;
        recordEvent(
            'swap_completed',
            `Swap verified (+${karmaEarned} pts)`,
            `Completed ₹${match.amount} swap with ${match.ownerName}. Karma: ${state.karmaPoints} pts.`,
            'success',
            { matchId: match.id, karmaEarned }
        );

        res.json({
            success: true,
            message: `Physical swap confirmed! +${karmaEarned} karma awarded.`,
            karmaEarned,
            karmaPoints: state.karmaPoints,
            completedSwaps: state.completedSwaps,
            match
        });
    });

    // POST /api/change-exchange/matches/:matchId/cancel
    router.post('/matches/:matchId/cancel', (req, res) => {
        const match = state.matches.find(m => m.id === req.params.matchId);
        if (!match) {
            return res.status(404).json({ success: false, message: 'Match not found.' });
        }
        if (match.status !== 'pending') {
            return res.status(409).json({
                success: false,
                message: `Match is already ${match.status}.`
            });
        }

        match.status = 'cancelled';
        const listing = state.listings.find(l => l.id === match.listingId);
        if (listing && listing.status === 'matched') {
            listing.status = 'active';
        }
        recordEvent(
            'match_cancelled',
            'Handshake cancelled',
            `${match.ownerName} (₹${match.amount}) is active on the map again.`,
            'warning',
            { matchId: match.id }
        );

        res.json({
            success: true,
            message: 'Handshake cancelled and listing re-opened.',
            match
        });
    });

    // Exposed helper for automated unit tests (never called in production)
    router._state = state;
    router._pruneExpired = pruneExpired;

    return router;
}

module.exports = {
    createChangeExchangeRouter,
    LISTING_TTL_MS
};
