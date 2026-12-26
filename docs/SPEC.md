MASTER PROMPT

Build a Complete Bangla Web-Based Accounting, Transparency Portal, and Financial Management System for a Joint Building Construction Project

1. PROJECT OVERVIEW

Create a professional, responsive, single-page or multi-view Bangla-language web application for managing and transparently presenting the financial accounts of a jointly owned 27-partner building construction project in Bangladesh.

The system must serve two distinct experiences:
- Public Member Transparency Portal: Open to all 27 members (read-only) so anyone can inspect total incoming money, total expenditure, cash balance, dues, penalties, charts, and click any item to drill down into underlying transactions and printable statements.
- Authenticated Admin Management Console: Protected by login so authorized administrators can keep records updated in real time (funding decisions, principal contributions, construction expenses, penalty collections, waivers/adjustments, expense categories, and member details).

Core requirements:
- Language: Bangla throughout the UI, labels, modals, charts, alerts, and printable statements.
- Currency: Bangladeshi Taka (৳).
- Calculations: Derived dynamically from ledger transactions rather than hardcoded totals.
- Auditability: Unique reference numbers, traceable history, no silent overwrites of financial history.

2. FUNDAMENTAL BUSINESS RULES

2.1 Equal Ownership and Contributions
- Exactly 27 equal partners with permanent IDs (e.g., M-01 to M-27).
- Equal financial obligation per funding decision; uneven payment timing or amounts are temporary.
- Automatically compute per member: cumulative required obligation, total principal deposited, principal outstanding, advance deposits, accrued penalties, penalty payments, outstanding penalties, and total payable.

2.2 Progress-Based Funding
- Support unlimited funding decisions without overwriting prior ones: decision number, decision date, purpose, total approved amount, per-member share (total ÷ 27), payment deadline, default monthly penalty (৳10,000), and remarks.
- Preserve historical decisions for reporting and per-obligation penalty tracking.

2.3 Flexible Member Payments
- Support multiple installments, different amounts, multiple deposits on the same day, before or after deadlines.
- Advance payments automatically reduce future obligations without double-counting.
- Payment methods: নগদ, ব্যাংক, বিকাশ, নগদ (মোবাইল ব্যাংকিং), অন্যান্য.

3. LATE-PAYMENT PENALTY SYSTEM

3.1 Penalty Rules
- Fixed ৳10,000 per month per overdue funding obligation (not percentage-based).
- 1 day past deadline triggers the first ৳10,000 penalty.
- Continuing penalties accumulate on calendar-month anniversaries of the deadline (not 30-day approximations).
- Partial payments keep the full ৳10,000 monthly penalty active while principal remains overdue on that obligation.
- Once principal for an obligation is fully paid, new penalties stop, but accrued penalties remain payable and are never auto-waived.
- Explicit waivers/adjustments require date, amount, reason, and authorization.
- Calculate penalties per funding decision using actual payment dates/allocation so historical accuracy is preserved.
- Separate principal contributions from penalty collections; penalties are income/cash inflow when collected, not construction expenses, and unpaid penalties are not cash.

4. REQUIRED PORTAL & DRILL-DOWN FEATURES (PUBLIC MEMBER VIEW)

4.1 Executive Dashboard (সারসংক্ষেপ)
- KPI cards: মোট সদস্য (27), মোট নির্ধারিত চাঁদা, মোট আদায়কৃত চাঁদা, মোট বকেয়া চাঁদা, মোট অগ্রিম জমা, মোট নির্মাণ ব্যয়, মোট ধার্যকৃত জরিমানা, মোট আদায়কৃত জরিমানা, মোট বকেয়া জরিমানা, বর্তমান নগদ স্থিতি, মোট প্রয়োজনীয় অতিরিক্ত অর্থ.
- Interactive charts: monthly collections vs. expenditure, expenditure by category, member contribution status, and outstanding principal vs. penalties.

4.2 Click-to-Inspect Drill-Downs (Core Requirement)
- Clicking Total Incoming Money (or sub-cards) opens a detailed ledger drawer/modal showing principal contributions and penalty collections with filters (member, date range, payment method, funding decision, receipt search).
- Clicking Total Expenditure (or any category bar/row) opens voucher-level expense details (date, voucher #, category, description, quantity, unit, rate, supplier, payment method, remarks).
- Clicking Cash Balance reconciles opening balance + principal receipts + penalty collections − construction expenses.
- Clicking any member row or opening Individual Statement (সদস্যভিত্তিক বিবরণী) shows obligation breakdown, deposits, advances, penalty history, penalty payments, remaining liabilities, and a print-ready view.

4.3 Supporting Read-Only Views
- সদস্য তালিকা, চাঁদা নির্ধারণ, মাসিক আয়-ব্যয় (multi-year roll-forward), সদস্যভিত্তিক মাসিক জমা matrix, খরচের ধরন, জরিমানার হিসাব, and জরিমানা আদায়.

5. ADMIN LOGIN & REAL-TIME UPDATE WORKFLOW

5.1 Authentication & Access Control
- Admin login modal/screen with session handling and logout.
- Enforce role separation: public users cannot mutate records; admins can create, edit, and void/adjust (preferring reversal/adjustment entries over hard deletes for audit trails).

5.2 CRUD & Controls
- Manage members (names, phones, notes, active status).
- Add funding decisions (`÷ 27` auto-calculated).
- Record/edit principal contributions and penalty collections with duplicate receipt warnings, positive amount checks, valid member/decision checks, and date validation.
- Record/edit construction expenses supporting both `পরিমাণ × একক মূল্য` and direct total entry (e.g., labor).
- Manage editable expense categories.
- Record explicit penalty waivers/adjustments with reason and authorization.
- Backup/restore (JSON/CSV/XLSX export & import) so updates are never trapped in a single browser.

6. DATA PERSISTENCE & ARCHITECTURE

- Provide a clean separation between UI, calculation/penalty engine, and data layer.
- Default to a working client-side prototype (e.g., `localStorage` with seed/test scenarios) only if no backend is configured, and clearly structure the persistence layer so it can connect to a real cloud database + auth backend (such as PostgreSQL/Supabase or Firebase) for multi-user live updates across all 27 members.

7. VISUAL DESIGN & QUALITY

- Clean, modern card-based layout with accessible Bangla typography, tabular numerals for Taka amounts, clear badges for statuses (paid, overdue, advance, penalty due), responsive tables, and print CSS.
- Include clearly labeled fictional/demo data covering Scenarios A–H (on-time, 1-day delay, continued delay, late principal settlement, advance payment, partial payment, multiple funding decisions, partial penalty collection) with a one-click reset/clear-demo option for admins.

8. FINAL DELIVERABLE

- Working web application code with all views, drill-down modals, charts, penalty engine, and admin auth/CRUD.
- Brief Bangla & English setup notes covering:
  - How to log in and update records as admin.
  - How members inspect totals and click into details.
  - Limitations of local-only storage vs. shared cloud backend.
  - Assumptions requiring confirmation (auth provider, exact anniversary rounding edge cases, reversal vs. delete policy, multi-year start date).
