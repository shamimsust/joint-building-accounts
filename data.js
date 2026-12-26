/* ডেটা স্তর: একই ইন্টারফেস — LocalStore (প্রোটোটাইপ) ও SupabaseStore (শেয়ার্ড ক্লাউড) */
(function () {
'use strict';
const COLS = ['members', 'private', 'categories', 'decisions', 'payments', 'penaltyPayments', 'expenses', 'waivers', 'audit'];
const LEDGER = ['decisions', 'payments', 'penaltyPayments', 'expenses', 'waivers', 'audit'];
const KEY = 'jbcp-state-v1';
const clone = o => JSON.parse(JSON.stringify(o));

class LocalStore {
  constructor() { this.mode = 'local'; this.persistent = true; }
  async init() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { this.persistent = false; }
    try { this.state = raw ? JSON.parse(raw) : Seed.demo(); } catch (e) { this.state = Seed.demo(); }
    try { this.admin = sessionStorage.getItem('jbcp-admin') === '1'; } catch (e) { this.admin = false; }
    return this.state;
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.state)); } catch (e) { this.persistent = false; } }
  onChange(cb) { window.addEventListener('storage', e => { if (e.key === KEY && e.newValue) { this.state = JSON.parse(e.newValue); cb(); } }); }
  isAdmin() { return this.admin; }
  async signIn(user, pass) {
    // শুধু ডেমোর জন্য — এটি প্রকৃত নিরাপত্তা নয়
    if (user !== 'admin' || pass !== 'admin123') throw new Error('ইউজারনেম বা পাসওয়ার্ড ভুল');
    this.admin = true; try { sessionStorage.setItem('jbcp-admin', '1'); } catch (e) {}
  }
  async signOut() { this.admin = false; try { sessionStorage.removeItem('jbcp-admin'); } catch (e) {} }
  async add(col, obj) { this.state[col].push(obj); this.save(); }
  async update(col, obj) {
    if (col === 'settings') this.state.settings = obj;
    else { const i = this.state[col].findIndex(x => x.id === obj.id); if (i < 0) this.state[col].push(obj); else this.state[col][i] = obj; }
    this.save();
  }
  async voidRecord(col, id, info) { const r = this.state[col].find(x => x.id === id); if (!r || r.void) throw new Error('রেকর্ডটি পাওয়া যায়নি বা আগেই বাতিল'); r.void = info; this.save(); }
  async correct(col, oldId, info, obj) { await this.voidRecord(col, oldId, info); await this.add(col, obj); }
  async replaceAll(state) { this.state = clone(state); this.save(); }
}

class SupabaseStore {
  constructor(url, key) { this.mode = 'cloud'; this.persistent = true; this.db = window.supabase.createClient(url, key); this.admin = false; }
  async init() {
    const { data } = await this.db.auth.getSession();
    await this.checkAdmin(data.session);
    return this.load();
  }
  async checkAdmin(session) {
    this.admin = false;
    if (!session) return;
    const { data, error } = await this.db.rpc('is_admin');
    this.admin = !error && data === true;
  }
  async load() {
    const s = Seed.blank(); s.private = [];
    const byId = {}; COLS.forEach(c => byId[c] = new Map(s[c].map(x => [x.id, x])));
    for (let from = 0; ; from += 1000) {
      const { data, error } = await this.db.from('records').select('kind,id,data').order('created_at').order('id').range(from, from + 999);
      if (error) throw new Error('ক্লাউড থেকে ডেটা আনা যায়নি: ' + error.message);
      for (const r of data) {
        if (r.kind === 'settings') s.settings = r.data;
        else if (byId[r.kind]) byId[r.kind].set(r.id, r.data);
      }
      if (data.length < 1000) break;
    }
    COLS.forEach(c => s[c] = [...byId[c].values()]);
    return (this.state = s);
  }
  onChange(cb) {
    let t;
    this.db.channel('records').on('postgres_changes', { event: '*', schema: 'public', table: 'records' }, () => {
      clearTimeout(t); t = setTimeout(async () => { try { await this.load(); cb(); } catch (e) { console.error(e); } }, 400);
    }).subscribe();
  }
  isAdmin() { return this.admin; }
  async signIn(email, password) {
    const { data, error } = await this.db.auth.signInWithPassword({ email, password });
    if (error) throw new Error('লগইন ব্যর্থ: ' + error.message);
    await this.checkAdmin(data.session);
    if (!this.admin) { await this.db.auth.signOut(); throw new Error('এই অ্যাকাউন্টের অ্যাডমিন অনুমতি নেই'); }
    await this.load();
  }
  async signOut() { await this.db.auth.signOut(); this.admin = false; await this.load(); }
  check(error) { if (error) throw new Error(error.code === '23505' ? 'একই রেফারেন্স নম্বর আগে থেকেই আছে; আবার চেষ্টা করুন' : 'সংরক্ষণ ব্যর্থ: ' + error.message); }
  async add(col, obj) { const { error } = await this.db.from('records').insert({ kind: col, id: obj.id, data: obj }); this.check(error); await this.load(); }
  async update(col, obj) { const { error } = await this.db.from('records').upsert({ kind: col, id: obj.id, data: obj }, { onConflict: 'kind,id' }); this.check(error); await this.load(); }
  async voidRecord(col, id, info) { const { error } = await this.db.rpc('void_record', { p_kind: col, p_id: id, p_info: info }); this.check(error); await this.load(); }
  async correct(col, oldId, info, obj) { const { error } = await this.db.rpc('correct_record', { p_kind: col, p_old_id: oldId, p_info: info, p_new: obj }); this.check(error); await this.load(); }
  // ক্লাউডে কিছু মোছা হয় না: শুধু নতুন রেকর্ড যোগ হয়
  async importMerge(state) {
    await this.load();
    const rows = [];
    for (const c of COLS) { const have = new Set(this.state[c].map(x => x.id)); for (const x of state[c] || []) if (!have.has(x.id) || c === 'members' || c === 'private' || c === 'categories') rows.push({ kind: c, id: x.id, data: x }); }
    rows.push({ kind: 'settings', id: 'settings', data: { ...state.settings, demo: false } });
    for (let i = 0; i < rows.length; i += 500) {
      const chunk = rows.slice(i, i + 500);
      const mutable = chunk.filter(r => !LEDGER.includes(r.kind)), ledger = chunk.filter(r => LEDGER.includes(r.kind));
      if (mutable.length) this.check((await this.db.from('records').upsert(mutable, { onConflict: 'kind,id' })).error);
      if (ledger.length) this.check((await this.db.from('records').insert(ledger)).error);
    }
    await this.load();
  }
}

window.Data = {
  COLS, LEDGER,
  create() {
    const c = window.APP_CONFIG || {};
    if (c.supabaseUrl && c.supabaseAnonKey) {
      if (!window.supabase) throw new Error('Supabase লাইব্রেরি লোড হয়নি; ইন্টারনেট সংযোগ দেখুন');
      return new SupabaseStore(c.supabaseUrl, c.supabaseAnonKey);
    }
    return new LocalStore();
  }
};
})();
