const express = require('express'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { parse } = require('./parser');
const DATA_DIR = path.join(__dirname, '..', 'data'), FILE = path.join(DATA_DIR, 'store.json'), PUB = path.join(__dirname, '..', 'public');
const uid = () => crypto.randomUUID();
const monthKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
const fmtDate = d => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });

function seed() {
  const y = new Date().getFullYear(), m = String(new Date().getMonth() + 1).padStart(2, '0');
  return {
    employer: 'Rajesh Sharma', folders: ['Home', 'Office'],
    workers: [
      { id: 'w1', name: 'Sunita Devi', role: 'Cook & Kitchen Help', folder: 'Home', phone: '9876543210', baseSalary: 8000, paidLeavesAllowed: 2, verified: true, linkingCode: '4821' },
      { id: 'w2', name: 'Ramesh Kumar', role: 'Office Helper & Driver', folder: 'Office', phone: '9876501234', baseSalary: 14000, paidLeavesAllowed: 3, verified: false, linkingCode: '7394' }],
    transactions: [{ id: 't1', workerId: 'w1', type: 'advance', amount: 500, days: 0, status: 'confirmed', employerAccepted: true, employeeAccepted: true, createdAt: `${y}-${m}-05T09:00:00.000Z`, date: '05 Nov' }]
  };
}
let store;
const save = () => { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(store, null, 2)); };
try { store = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { store = seed(); save(); }

function summary(w) {
  const mk = monthKey(), tx = store.transactions.filter(t => t.workerId === w.id && t.status === 'confirmed' && monthKey(new Date(t.createdAt)) === mk);
  const sum = ty => tx.filter(t => t.type === ty).reduce((a, t) => a + t.amount, 0);
  const leaveDays = tx.filter(t => t.type === 'leave').reduce((a, t) => a + (t.days || 1), 0);
  const unpaidDays = Math.max(0, leaveDays - w.paidLeavesAllowed), perDay = Math.round(w.baseSalary / 30);
  const advances = sum('advance'), bonuses = sum('bonus'), leaveDeduction = unpaidDays * perDay;
  return { advances, bonuses, leaveDays, unpaidDays, perDay, leaveDeduction, net: w.baseSalary - advances - leaveDeduction + bonuses, month: new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) };
}
const state = () => ({ ...store, workers: store.workers.map(w => ({ ...w, summary: summary(w) })), transactions: [...store.transactions].reverse() });

const app = express(); app.use(express.json());
app.get('/api/config', (_q, r) => { const k = process.env.GEMINI_API_KEY, set = !!k && !/your_optional/.test(k); r.json({ geminiKeySet: set, label: set ? 'Optional AI Key: Key detected (Built-in Bilingual Voice Engine still primary)' : 'Optional AI Key: Key not set (Built-in Bilingual Voice Engine Active)' }); });
app.get('/api/state', (_q, r) => r.json(state()));
app.post('/api/reset', (_q, r) => { store = seed(); save(); r.json(state()); });
app.post('/api/folders', (q, r) => { const n = String(q.body.name || '').trim(); if (!n) return r.status(400).json({ error: 'Folder ka naam likhein' }); if (!store.folders.some(f => f.toLowerCase() === n.toLowerCase())) store.folders.push(n); save(); r.json(state()); });

function addWorker(b) {
  const w = { id: uid(), name: b.name, role: b.role || 'Helper', folder: b.folder || store.folders[0], phone: b.phone || '', baseSalary: Number(b.baseSalary) || 0, paidLeavesAllowed: 2, verified: false, linkingCode: String(Math.floor(1000 + Math.random() * 9000)) };
  if (!store.folders.includes(w.folder)) store.folders.push(w.folder);
  store.workers.push(w); save(); return w;
}
app.post('/api/workers', (q, r) => { if (!q.body.name) return r.status(400).json({ error: 'Naam zaruri hai' }); const w = addWorker(q.body); r.json({ worker: w, state: state() }); });
app.post('/api/workers/:id/verify', (q, r) => {
  const w = store.workers.find(x => x.id === q.params.id); if (!w) return r.status(404).json({ error: 'Worker nahi mila' });
  if (String(q.body.code).trim() !== w.linkingCode) return r.status(400).json({ error: 'Galat code. Employee ki screen par dikh raha 4-digit code daalein.' });
  w.verified = true; save(); r.json(state());
});
function newTx(o) { const now = new Date(); const t = { id: uid(), workerId: o.workerId, type: o.type, amount: o.amount || 0, days: o.days || 0, status: 'pending', employerAccepted: true, employeeAccepted: false, createdAt: now.toISOString(), date: fmtDate(now) }; store.transactions.push(t); save(); return t; }
function respond(id, action) {
  const t = store.transactions.find(x => x.id === id); if (!t || t.status !== 'pending') return null;
  if (action === 'approve') { t.employeeAccepted = true; t.status = 'confirmed'; } else t.status = 'rejected';
  save(); return t;
}
app.post('/api/transactions/:id/respond', (q, r) => { const t = respond(q.params.id, q.body.action); if (!t) return r.status(400).json({ error: 'Koi pending request nahi' }); r.json(state()); });

app.post('/api/voice', (q, r) => {
  const { text, role, selectedWorkerId, folder } = q.body;
  const p = parse(text, { role, workers: store.workers, folders: store.folders, selectedWorkerId, selectedFolder: folder });
  const done = (message, speak) => r.json({ ok: true, intent: p.intent, message, speak: speak || message, state: state() });
  const fail = m => r.json({ ok: false, intent: p.intent, message: m, speak: m, state: state() });
  const inr = n => '₹' + Number(n).toLocaleString('en-IN');
  if (p.error) return fail(p.error);
  if (p.intent === 'ADD_WORKER') {
    const w = addWorker({ name: p.name, folder: p.folder, baseSalary: p.salary, phone: p.phone, role: p.roleLabel });
    return done(`${w.name} ${w.folder} folder mein jodi gayi (salary ${inr(w.baseSalary)}). Linking code ${w.linkingCode} — Employee View mein dikhega.`, `${w.name} जोड़ी गई। लिंकिंग कोड ${w.linkingCode.split('').join(' ')} है।`);
  }
  if (p.intent === 'CREATE_TRANSACTION') {
    const w = store.workers.find(x => x.id === p.workerId);
    if (!w.verified) return fail(`${w.name} abhi linked nahi hai. Pehle 4-digit code se verify karein.`);
    const t = newTx(p), first = w.name.split(' ')[0];
    const label = { advance: `${inr(t.amount)} advance`, bonus: `${inr(t.amount)} bonus`, leave: `${t.days} din ki chutti` }[t.type];
    return done(`${first} ke liye ${label} darj hua. ${first} ki manzoori ka intezaar hai — tab tak salary mein badlaav nahi.`, `${first} के लिए ${label} दर्ज हुआ। उनकी मंज़ूरी का इंतज़ार है।`);
  }
  if (p.intent === 'APPROVE_PENDING' || p.intent === 'REJECT_PENDING') {
    const t = store.transactions.filter(x => x.workerId === selectedWorkerId && x.status === 'pending').pop();
    if (!t) return fail('Abhi koi pending request nahi hai.');
    const ok = p.intent === 'APPROVE_PENDING'; respond(t.id, ok ? 'approve' : 'reject');
    return done(ok ? 'Manzoor ho gaya. Entry confirmed — salary update ho gayi.' : 'Entry reject kar di gayi. Salary mein koi badlaav nahi.', ok ? 'मंज़ूर हो गया। एंट्री कन्फर्म हो गई।' : 'एंट्री रद्द कर दी गई।');
  }
  fail(role === 'employee' ? 'Samajh nahi aaya. "Haan, manzoor hai" ya "Nahi, galat entry hai" bolein.' : 'Samajh nahi aaya. Jaise bolein: "Sunita took an advance of 2000".');
});
app.use(express.static(PUB)); app.get('*', (_q, r) => r.sendFile(path.join(PUB, 'index.html')));
app.listen(process.env.PORT || 3000, () => console.log('PagaarVoice running on port ' + (process.env.PORT || 3000)));
