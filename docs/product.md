# Spendwise — Product Definition

## Overview
Spendwise is a personal cash-flow, daily allowance, and monthly budget ledger built in INR for users operating in a hybrid Cash + UPI environment.

## Problem Statement
Users juggle both UPI/digital payments and physical cash daily:
1. Finding small change (`₹10`, `₹20`, `₹50`, `₹100`) for large notes (`₹500`) in autos, street stalls, campuses, and travel routes creates everyday friction.
2. Cash spends frequently go unrecorded while digital payments stay siloed, causing total daily spend to be underestimated.

## MVP Scope (Hyperlocal Change Exchange Track)
Integrate a zero-custody, offline-matching **Hyperlocal Change Exchange** module directly inside Spendwise:
1. **Change Radar**: Discover verified local anchor hubs (canteens, tea stalls, pharmacies, xerox shops) and peer listings within 250m–1km, toggle `Need Change` vs `Have Change`, and post listings with 30-minute auto-expiry.
2. **Safe Handshake**: Match on a public meeting spot, exchange a 4-digit verification PIN upon physical note swap, and award karma points to balance supply and demand.
3. **Today's Cash vs. UPI Split**: Side-by-side daily spending summary (`Cash | UPI | Total`) with one-tap cash expense presets (`Auto ₹40`, `Chai ₹20`, `Metro ₹30`, `Snacks ₹50`) writing directly into Spendwise's main transaction ledger.

## Guardrails
- No digital money moves through Spendwise servers (peer-to-peer offline physical swap only).
- Start supply-first with trusted local anchor hubs and verified community labels.
- Optional convenience tip is logged as a Cash expense in the user's ledger if confirmed.
