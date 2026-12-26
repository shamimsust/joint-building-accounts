# যৌথ ভবন নির্মাণ প্রকল্প — হিসাব ও স্বচ্ছতা পোর্টাল

## ১. চালানো
`index.html` ডাবল-ক্লিক করলেই ডেমো চলবে (ফন্ট ও XLSX-এর জন্য ইন্টারনেট লাগে)।

## ২. অ্যাডমিন হিসেবে হালনাগাদ
1. ডানের **অ্যাডমিন লগইন** চাপুন। ডেমো: `admin` / `admin123`; ক্লাউডে: আপনার ইমেইল ও পাসওয়ার্ড।
2. **অ্যাডমিন** ট্যাবে চাঁদা জমা, জরিমানা আদায়, খরচ, চাঁদা নির্ধারণ বা মওকুফ যোগ করুন।
3. ভুল হলে তালিকায় **সংশোধন** (পুরোনোটি বাতিল + নতুন রেকর্ড) বা **বাতিল** চাপুন; কারণ লিখতে হবে।
4. নিয়মিত JSON বা XLSX ব্যাকআপ রাখুন। CSV শুধু দেখার জন্য, রিস্টোর হয় না।

আসল হিসাব শুরুর আগে: **ডেমো মুছে খালি হিসাব** → সেটিংসে প্রকল্পের নাম, প্রারম্ভিক স্থিতি, শুরুর তারিখ → সদস্যদের নাম → পুরোনো নির্ধারণ ও জমা আসল তারিখসহ এন্ট্রি।

## ৩. সদস্যরা কীভাবে দেখবেন
সারসংক্ষেপের যেকোনো কার্ড, চার্টের বার বা তালিকার সারিতে চাপ দিলে বিস্তারিত খোলে। সদস্যের সারিতে চাপলে তার বিবরণী, সেখান থেকে **প্রিন্ট / PDF**।

## ৪. সবার জন্য অনলাইন (Supabase)
1. supabase.com-এ প্রজেক্ট খুলুন।
2. SQL Editor-এ `schema.sql` চালান।
3. Authentication-এ **নতুন সাইন-আপ বন্ধ** করুন, তারপর অ্যাডমিন ব্যবহারকারী তৈরি করুন।
4. SQL: `insert into public.admins select id from auth.users where email = 'আপনার@ইমেইল';`
5. `config.js`-এ Project URL ও **anon public** key দিন।
6. পুরো ফোল্ডার Netlify, Vercel বা যেকোনো static hosting-এ আপলোড করুন।

নতুন ক্লাউড হিসাব খালি থাকে; সেটিংস থেকে শুরু করুন।

**সতর্কতা:** এই সেটআপে লিংক জানা যে কেউ হিসাব ও সদস্যদের নাম দেখতে পারবে (ফোন ও নোট নয়)। শুধু সদস্যদের দেখাতে চাইলে `schema.sql`-এর `read_public` policy-তে `to authenticated` দিন এবং সদস্যদের অ্যাকাউন্ট বানান (অ্যাপে লগইন বর্তমানে শুধু অ্যাডমিনের জন্য, তাই সদস্য-লগইন আলাদা সংযোজন লাগবে)।

## ৫. লোকাল বনাম ক্লাউড
| | লোকাল/ডেমো | Supabase |
|---|---|---|
| ডেটা | শুধু এক ব্রাউজারে | সবার জন্য একই |
| লাইভ আপডেট | না | হ্যাঁ |
| নিরাপত্তা | নেই (পাসওয়ার্ড কোডেই আছে) | সার্ভারে যাচাই |
| ইতিহাস রক্ষা | অ্যাপের নিয়মে | ডেটাবেস মোছা/বদল আটকায় |

## ৬. নিশ্চিত করা দরকার এমন অনুমান
- **Auth:** Supabase ইমেইল-পাসওয়ার্ড।
- **জরিমানার তারিখ:** সময়সীমা ১০ জানু হলে ১ম জরিমানা ১১ জানু, ২য় ১০ ফেব্রু। ১০ ফেব্রু পরিশোধ করলেও ২য়টি ধার্য হয়। সেটিংসে "বার্ষিকীর পরদিন" বাছা যায়। ৩১ তারিখ ছোট মাসে শেষ দিনে ধরা হয়।
- **জমার সমন্বয়:** নির্দিষ্ট নির্ধারণ না বাছলে সবচেয়ে পুরোনো শেষ-তারিখের দায়ে আগে।
- **জনপ্রতি অংশ:** ভাগ না মিললে পয়সায় উপরের দিকে (সবার সমান)।
- **প্রয়োজনীয় অতিরিক্ত অর্থ:** বকেয়া চাঁদা (মেয়াদ বাকিসহ) + বকেয়া জরিমানা।
- **বাতিল নীতি:** কোনো আর্থিক রেকর্ড মোছা হয় না।
- **বহু বছর:** প্রথম লেনদেন বা "হিসাব শুরুর তারিখ" থেকে জের টানা।

## Setup notes (English)
- **Run:** open `index.html` for the demo (fictional data, this browser only). Demo admin: `admin` / `admin123` (not real security).
- **Admin:** log in, use the অ্যাডমিন tab to add entries; correct by সংশোধন (void + replacement) or বাতিল (void). Back up with JSON/XLSX.
- **Members:** tap any KPI card, chart bar or table row to drill down; tap a member for a printable statement.
- **Shared cloud:** run `schema.sql` in Supabase, disable public sign-ups, create the admin user, add it to `public.admins`, put URL + anon key in `config.js`, host the folder. Anyone with the link can read (except phones/notes).
- **Local-only limits:** no sharing, no live updates, no real access control; clearing browser data loses records.
- **To confirm:** auth provider; anniversary-day charging; oldest-first allocation; paisa rounding; definition of "additional money needed"; void-only policy; multi-year start date.
- **Tested:** engine unit tests, browser flows in local mode, and the SQL rules on PostgreSQL 16 with a stand-in auth schema. The Supabase connection itself has not been run against a live project.
- **Files:** `engine.js` (calculations), `data.js` (storage), `ui.js` (portal), `admin.js` (console).

## Tests
- `node --test test/engine.test.js`
- `python3 test/ui.py` (needs Playwright + Chromium and internet for the XLSX library)
- `test/rls.sql` → `schema.sql` → `test/rls2.sql` on a scratch PostgreSQL database (lines marked `expect-` should fail)

The original requirements are in `docs/SPEC.md`.
