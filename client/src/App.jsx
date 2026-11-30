import { useEffect, useRef, useState, useCallback } from 'react';
import { Mic, Volume2, Plus, RotateCcw, Receipt, Check, X, ChevronDown, ChevronUp, Users, Briefcase, Copy, Printer, FolderPlus, KeyRound, Bell, Link2 } from 'lucide-react';

const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
const api = async (u, m = 'GET', b) => { const r = await fetch(u, { method: m, headers: { 'Content-Type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Kuch galat ho gaya'); return j; };
function speak(text, lang = 'hi-IN') {
  if (!('speechSynthesis' in window) || !text) return; speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text), vs = speechSynthesis.getVoices();
  u.voice = vs.find(v => v.lang === lang) || vs.find(v => v.lang === 'hi-IN') || vs.find(v => v.lang === 'en-IN') || null; u.lang = u.voice?.lang || lang; u.rate = 0.95; speechSynthesis.speak(u);
}
const TYPE = { advance: 'Advance', leave: 'Chutti', bonus: 'Bonus' };
const txLabel = t => t.type === 'leave' ? `${t.days} din chutti` : `${inr(t.amount)} ${TYPE[t.type]}`;
const txSpeech = (t, emp) => `${emp} ने ${t.type === 'leave' ? t.days + ' दिन की छुट्टी' : '₹' + t.amount + (t.type === 'advance' ? ' एडवांस' : ' बोनस')} दर्ज किया है। मंज़ूर करने के लिए हाँ बोलें या Accept दबाएँ।`;
const BADGE = { pending: 'bg-amber-100 text-amber-800 border-amber-300', confirmed: 'bg-emerald-100 text-emerald-800 border-emerald-300', rejected: 'bg-rose-100 text-rose-700 border-rose-300' };
const Badge = ({ s }) => <span className={`text-xs font-bold px-2 py-0.5 rounded border ${BADGE[s]}`}>{s.toUpperCase()}</span>;
const Card = ({ className = '', ...p }) => <div className={`bg-white border border-stone-200 rounded-xl shadow-sm ${className}`} {...p} />;

function VoiceConsole({ role, onText, result, samples }) {
  const [lang, setLang] = useState('hi-IN'), [listening, setListening] = useState(false), [interim, setInterim] = useState(''), recRef = useRef(null);
  const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const toggle = () => {
    if (listening) { recRef.current?.stop(); return; }
    if (!SR) { setInterim('Is browser mein mic support nahi hai — neeche ke sample pills try karein.'); return; }
    const r = new SR(); r.lang = lang; r.interimResults = true; r.continuous = false; recRef.current = r; let final = '';
    r.onresult = e => { let t = ''; for (const x of e.results) { t += x[0].transcript; if (x.isFinal) final = t; } setInterim(t); };
    r.onerror = e => setInterim(e.error === 'not-allowed' ? 'Mic ki permission do, ya sample pills use karein.' : 'Mic error: ' + e.error);
    r.onend = () => { setListening(false); if (final) onText(final); };
    r.start(); setListening(true); setInterim('');
  };
  const pill = role === 'employer' ? 'bg-emerald-50 border-emerald-300 text-emerald-900 hover:bg-emerald-100' : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100';
  return (
    <Card className="p-5 text-center">
      <div className="flex justify-end mb-2"><select aria-label="Voice language" value={lang} onChange={e => setLang(e.target.value)} className="text-sm border border-stone-300 rounded-lg px-2 py-1 bg-white">
        <option value="hi-IN">हिन्दी / Hinglish</option><option value="mr-IN">मराठी</option><option value="en-IN">English (India)</option></select></div>
      <div className="relative inline-flex items-center justify-center">
        {listening && <span className="absolute inset-0 rounded-full bg-rose-400 opacity-60 animate-ping" />}
        <button onClick={toggle} aria-label={listening ? 'Stop listening' : 'Push to talk'} className={`relative w-24 h-24 rounded-full text-white shadow-lg flex items-center justify-center transition ${listening ? 'bg-rose-600' : role === 'employer' ? 'bg-emerald-800 hover:bg-emerald-900' : 'bg-amber-600 hover:bg-amber-700'}`}><Mic size={38} /></button>
      </div>
      <p className="mt-3 text-sm font-medium text-stone-600">{listening ? 'Sun raha hoon… boliye' : 'Mic dabakar bolein'}</p>
      <div className="mt-2 min-h-[2.5rem] rounded-lg bg-stone-100 px-3 py-2 text-sm text-stone-700 italic">{interim || 'Aapki awaaz yahan dikhegi…'}</div>
      {result && <div className={`mt-3 rounded-lg border px-3 py-2 text-left text-sm flex gap-2 items-start ${result.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
        <p className="flex-1">{result.message}</p>
        <button onClick={() => speak(result.speak)} className="shrink-0 flex items-center gap-1 font-semibold underline"><Volume2 size={16} />Listen Again</button></div>}
      <div className="mt-4"><p className="text-xs font-semibold text-stone-500 mb-2">Try Saying (Simulate Voice)</p>
        <div className="flex flex-wrap justify-center gap-2">{samples.map(s => <button key={s} onClick={() => { setInterim(s); onText(s); }} className={`text-sm px-3 py-1.5 rounded-full border ${pill}`}>“{s}”</button>)}</div></div>
    </Card>);
}

function ReceiptModal({ w, employer, onClose }) {
  const [copied, setCopied] = useState(false), s = w.summary;
  const text = `*PagaarVoice – Monthly Receipt (${s.month})*\nEmployer: ${employer}\nEmployee: ${w.name}\nFolder: ${w.folder}\nBase Salary: ${inr(w.baseSalary)}\nAdvances (approved): -${inr(s.advances)}\nChutti deduction: -${inr(s.leaveDeduction)}\nBonus (approved): +${inr(s.bonuses)}\n*Net Payable: ${inr(s.net)}*\nDono ki manzoori se verified.`;
  const rows = [['Employer', employer], ['Employee', w.name], ['Workplace Folder', w.folder], ['Base Salary', inr(w.baseSalary)], ['Approved Advances', '− ' + inr(s.advances)], [`Unpaid Chutti (${s.leaveDays} din, ${w.paidLeavesAllowed} free)`, '− ' + inr(s.leaveDeduction)], ['Approved Bonuses', '+ ' + inr(s.bonuses)]];
  return (<div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
    <div className="print-area bg-white rounded-xl max-w-md w-full p-6 border border-stone-200" onClick={e => e.stopPropagation()}>
      <div className="flex justify-between items-start"><div><h2 className="text-xl font-bold text-emerald-900">Monthly Payment Receipt</h2><p className="text-sm text-stone-500">{s.month}</p></div><button className="no-print" onClick={onClose} aria-label="Close"><X /></button></div>
      <dl className="mt-4 divide-y divide-stone-100">{rows.map(([k, v]) => <div key={k} className="flex justify-between py-2 text-sm"><dt className="text-stone-600">{k}</dt><dd className="num">{v}</dd></div>)}</dl>
      <div className="mt-3 flex justify-between items-center rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-3"><span className="font-semibold text-emerald-900">Net Payable Balance</span><span className="num text-2xl text-emerald-900">{inr(s.net)}</span></div>
      <div className="no-print mt-4 flex gap-2">
        <button onClick={() => { navigator.clipboard?.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }} className="flex-1 flex items-center justify-center gap-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg py-2 font-semibold">{copied ? <><Check size={18} />Copied!</> : <><Copy size={18} />Copy WhatsApp Receipt</>}</button>
        <button onClick={() => window.print()} className="px-3 border border-stone-300 rounded-lg" aria-label="Print"><Printer size={18} /></button></div>
    </div></div>);
}

function Ledger({ txs, workers }) {
  const name = id => workers.find(w => w.id === id)?.name.split(' ')[0] || '?';
  return (<Card className="p-4"><h3 className="font-bold mb-3">Dual-Consent Notifications & Ledger</h3>
    {txs.length === 0 ? <p className="text-sm text-stone-500">Abhi koi entry nahi. Mic dabakar pehli entry bolein.</p> :
      <ul className="divide-y divide-stone-100">{txs.map(t => <li key={t.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
        <div><p className="font-semibold">{name(t.workerId)} · <span className="num">{txLabel(t)}</span> <span className="text-stone-400 font-normal">{t.date}</span></p>
          <p className="text-xs text-stone-500">Employer: {t.employerAccepted ? 'Accepted' : 'Waiting'} · Employee: {t.employeeAccepted ? 'Accepted' : t.status === 'rejected' ? 'Rejected' : 'Waiting'}</p></div><Badge s={t.status} /></li>)}</ul>}</Card>);
}

function Gateway({ onPick }) {
  return (<div className="min-h-screen flex flex-col items-center justify-center px-4"><div className="max-w-xl w-full text-center">
    <div className="inline-flex w-16 h-16 rounded-2xl bg-emerald-800 text-white items-center justify-center mb-4"><Mic size={32} /></div>
    <h1 className="text-4xl font-extrabold text-emerald-900">PagaarVoice</h1><p className="mt-1 text-stone-600">Bol Kar Hisab, Bharose Ka Pagaar</p>
    <p className="mt-4 text-sm text-stone-500 max-w-md mx-auto">Pagaar, udhaar aur chutti ka hisab — bolkar likhein. Salary tabhi badalti hai jab dono taraf se manzoori ho.</p>
    <div className="mt-8 grid sm:grid-cols-2 gap-4">
      <button onClick={() => onPick('employer')} className="text-left bg-white border-2 border-stone-200 hover:border-emerald-800 rounded-xl p-5 transition"><Briefcase className="text-emerald-800 mb-2" /><p className="font-bold">Login as Owner / Employer</p><p className="text-sm text-stone-500">Rajesh Sharma</p></button>
      <button onClick={() => onPick('employee')} className="text-left bg-white border-2 border-stone-200 hover:border-amber-600 rounded-xl p-5 transition"><Users className="text-amber-600 mb-2" /><p className="font-bold">Login as Employee / Worker</p><p className="text-sm text-stone-500">Apna hisab dekhein aur manzoor karein</p></button></div></div></div>);
}

export default function App() {
  const [role, setRole] = useState(null), [data, setData] = useState(null), [cfg, setCfg] = useState(null), [folder, setFolder] = useState('Home'), [selW, setSelW] = useState('w1'), [empW, setEmpW] = useState('w1');
  const [result, setResult] = useState(null), [open, setOpen] = useState(true), [receipt, setReceipt] = useState(null), [showForm, setShowForm] = useState(false), [err, setErr] = useState(''), [codes, setCodes] = useState({});
  const [form, setForm] = useState({ name: '', role: '', folder: 'Home', baseSalary: '', phone: '' });
  const spoken = useRef('');
  const refresh = useCallback(() => api('/api/state').then(setData).catch(e => setErr(e.message)), []);
  useEffect(() => { refresh(); api('/api/config').then(setCfg); speechSynthesis?.getVoices?.(); }, [refresh]);

  const workers = data?.workers || [], txs = data?.transactions || [];
  const pending = txs.filter(t => t.status === 'pending');
  const empWorker = workers.find(w => w.id === empW) || workers[0];
  const empPending = empWorker && empWorker.verified ? pending.filter(t => t.workerId === empWorker.id) : [];
  const first = empPending[0];

  // Auto Hindi audio alert when Employee View opens / a new request arrives
  useEffect(() => {
    if (role !== 'employee' || !empWorker) return;
    const key = first ? 'tx' + first.id : !empWorker.verified ? 'link' + empWorker.id : '';
    if (!key || spoken.current === key) return; spoken.current = key;
    if (first) speak(txSpeech(first, data.employer));
    else speak(`${data.employer} ने आपको लिंक करने का अनुरोध भेजा है। आपका कोड ${empWorker.linkingCode.split('').join(' ')} है।`);
  }, [role, first?.id, empWorker?.id, empWorker?.verified]);
  useEffect(() => { if (role !== 'employee') spoken.current = ''; }, [role]);

  const submit = async text => {
    try { const r = await api('/api/voice', 'POST', { text, role, selectedWorkerId: role === 'employee' ? empWorker?.id : selW, folder }); setData(r.state); setResult(r); speak(r.speak); }
    catch (e) { setResult({ ok: false, message: e.message, speak: e.message }); }
  };
  const act = async (fn) => { try { setErr(''); setData(await fn()); } catch (e) { setErr(e.message); } };
  const reset = () => act(() => api('/api/reset', 'POST')).then(() => { setResult(null); setFolder('Home'); setSelW('w1'); setEmpW('w1'); spoken.current = ''; });

  if (!role) return <Gateway onPick={r => setRole(r)} />;
  if (!data) return <p className="p-8">Loading…</p>;
  const isEmp = role === 'employee';
  const shown = workers.filter(w => w.folder === folder);

  return (<div className="min-h-screen pb-16">
    <header className="no-print sticky top-0 z-40 bg-emerald-900 text-white shadow">
      <div className="max-w-4xl mx-auto px-4 py-2.5 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 font-extrabold text-lg"><Mic size={20} />PagaarVoice</div>
        <div className="flex items-center gap-2">
          <div className="relative flex bg-emerald-950 rounded-full p-0.5 text-sm font-semibold">
            <button onClick={() => setRole('employer')} className={`px-3 py-1 rounded-full ${!isEmp ? 'bg-white text-emerald-900' : 'text-emerald-100'}`}>Employer (Rajesh)</button>
            <button onClick={() => setRole('employee')} className={`px-3 py-1 rounded-full ${isEmp ? 'bg-amber-500 text-white' : 'text-emerald-100'}`}>Employee View</button>
            {pending.length > 0 && !isEmp && <span className="absolute -top-1 -right-1 w-3 h-3 bg-rose-500 rounded-full border-2 border-emerald-900" title="Pending approvals" />}</div>
          <button onClick={reset} className="flex items-center gap-1 text-sm px-2.5 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-700"><RotateCcw size={14} />Reset Demo</button></div></div>
      <div className="bg-emerald-950 text-emerald-200 text-xs text-center py-1 px-2">{cfg?.label}</div>
    </header>

    <main className="max-w-4xl mx-auto px-4 mt-4 space-y-4">
      {err && <div className="rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm px-3 py-2">{err}</div>}
      <Card className="no-print">
        <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between px-4 py-3 font-bold text-emerald-900">60-Second Demo Walkthrough {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}</button>
        {open && <ol className="px-4 pb-4 text-sm text-stone-700 space-y-1.5 list-decimal list-inside">
          <li>Employer (Rajesh) ke roop mein bolkar advance / chutti likhein ya naya employee jodein.</li>
          <li>Employee View (Sunita) par jaayein — pending kharcha Hindi mein bolkar sunaya jaayega.</li>
          <li>“Haan, manzoor hai” bolein ya Accept dabayein — salary <b>dono ke accept</b> karne ke baad hi kategi.</li></ol>}
      </Card>

      <div className="no-print"><VoiceConsole role={role} onText={submit} result={result} key={role}
        samples={isEmp ? ['Haan, manzoor hai', 'Nahi, galat entry hai'] : ['Sunita took an advance of 2000', 'Sunita ne aaj chutti li', 'Nayi employee jodo Meena Office salary 6000 number 9876500001']} /></div>

      {!isEmp ? (<>
        <div className="no-print flex items-center gap-2 flex-wrap">
          {data.folders.map(f => <button key={f} onClick={() => setFolder(f)} className={`px-4 py-1.5 rounded-full text-sm font-semibold border ${folder === f ? 'bg-emerald-800 text-white border-emerald-800' : 'bg-white border-stone-300 text-stone-700'}`}>{f}</button>)}
          <button onClick={() => { const n = prompt('Naye folder ka naam?'); if (n) act(() => api('/api/folders', 'POST', { name: n })).then(() => setFolder(n.trim())); }} className="px-3 py-1.5 rounded-full text-sm border border-dashed border-emerald-700 text-emerald-800 flex items-center gap-1"><FolderPlus size={14} />New Folder</button>
          <button onClick={() => { setForm({ ...form, folder }); setShowForm(!showForm); }} className="ml-auto px-3 py-1.5 rounded-lg text-sm bg-emerald-800 text-white flex items-center gap-1"><Plus size={14} />Add Employee</button></div>
        {showForm && <Card className="p-4 grid sm:grid-cols-5 gap-2 text-sm no-print">
          {[['name', 'Name'], ['role', 'Role'], ['baseSalary', 'Monthly Salary'], ['phone', 'Mobile Number']].map(([k, l]) => <input key={k} placeholder={l} value={form[k]} onChange={e => setForm({ ...form, [k]: e.target.value })} className="border border-stone-300 rounded-lg px-2 py-1.5" />)}
          <select value={form.folder} onChange={e => setForm({ ...form, folder: e.target.value })} className="border border-stone-300 rounded-lg px-2 py-1.5">{data.folders.map(f => <option key={f}>{f}</option>)}</select>
          <button className="sm:col-span-5 bg-emerald-800 text-white rounded-lg py-2 font-semibold" onClick={() => form.name.trim() ? act(() => api('/api/workers', 'POST', form).then(r => r.state)).then(() => { setShowForm(false); setFolder(form.folder); setForm({ name: '', role: '', folder, baseSalary: '', phone: '' }); }) : setErr('Employee ka naam likhein')}>Save employee</button></Card>}
        {shown.length === 0 && <p className="text-sm text-stone-500 text-center py-6">Is folder mein koi employee nahi. “Add Employee” dabayein ya bolkar jodein.</p>}
        <div className="grid sm:grid-cols-2 gap-3">{shown.map(w => <Card key={w.id} onClick={() => setSelW(w.id)} className={`p-4 cursor-pointer ${selW === w.id ? 'ring-2 ring-emerald-700' : ''}`}>
          <div className="flex justify-between items-start"><div><p className="font-bold">{w.name}</p><p className="text-xs text-stone-500">{w.role} · {w.phone || 'no number'}</p></div>
            {w.verified ? <span className="text-xs font-bold text-emerald-800 flex items-center gap-1"><Check size={14} />Linked / Verified</span> : <span className="text-xs font-bold text-amber-700 bg-amber-100 rounded px-2 py-0.5">Waiting for Code</span>}</div>
          {w.verified ? <>
            <p className="mt-3 text-xs text-stone-500">Net Payable · {w.summary.month}</p><p className="num text-3xl text-emerald-900">{inr(w.summary.net)}</p>
            <p className="text-xs text-stone-500 mt-1">Base {inr(w.baseSalary)} · Advance −{inr(w.summary.advances)} · Chutti −{inr(w.summary.leaveDeduction)} · Bonus +{inr(w.summary.bonuses)}</p>
            <button onClick={e => { e.stopPropagation(); setReceipt(w); }} className="no-print mt-3 text-sm flex items-center gap-1 border border-stone-300 rounded-lg px-3 py-1.5 hover:bg-stone-50"><Receipt size={15} />Receipt</button></> :
            <div className="mt-3" onClick={e => e.stopPropagation()}><p className="text-xs text-stone-600 mb-1">Employee View mein dikhne wala 4-digit code daalein:</p>
              <div className="flex gap-2"><input inputMode="numeric" maxLength={4} placeholder="0000" value={codes[w.id] || ''} onChange={e => setCodes({ ...codes, [w.id]: e.target.value.replace(/\D/g, '') })} className="w-24 border border-stone-300 rounded-lg px-2 py-1.5 text-center tracking-widest num" />
                <button onClick={() => act(() => api(`/api/workers/${w.id}/verify`, 'POST', { code: codes[w.id] }))} className="bg-emerald-800 text-white rounded-lg px-3 text-sm font-semibold flex items-center gap-1"><KeyRound size={14} />Verify</button></div></div>}
        </Card>)}</div>
        <Ledger txs={txs.filter(t => workers.find(w => w.id === t.workerId)?.folder === folder)} workers={workers} />
      </>) : (<>
        <Card className="p-4"><label className="text-sm font-semibold text-stone-600">Main kaun hoon?</label>
          <select value={empWorker?.id} onChange={e => setEmpW(e.target.value)} className="mt-1 w-full border border-stone-300 rounded-lg px-3 py-2">{workers.map(w => <option key={w.id} value={w.id}>{w.name} ({w.folder})</option>)}</select></Card>
        {empWorker && !empWorker.verified && <Card className="p-5 border-amber-300 bg-amber-50"><div className="flex items-center gap-2 font-bold text-amber-900"><Link2 size={18} />{data.employer} ne aapko link karne ka request bheja hai</div>
          <p className="text-sm text-amber-900 mt-1">Ye code {data.employer} ko batayein:</p><p className="num text-5xl tracking-[0.4em] text-amber-700 mt-2">{empWorker.linkingCode}</p>
          <button onClick={() => speak(`आपका कोड ${empWorker.linkingCode.split('').join(' ')} है।`)} className="mt-2 text-sm underline flex items-center gap-1"><Volume2 size={14} />Code suniye</button></Card>}
        {empWorker?.verified && <Card className="p-4"><p className="text-xs text-stone-500">{empWorker.name} · Net Payable · {empWorker.summary.month}</p><p className="num text-4xl text-emerald-900">{inr(empWorker.summary.net)}</p>
          <p className="text-xs text-stone-500 mt-1">Base {inr(empWorker.baseSalary)} · Advance −{inr(empWorker.summary.advances)} · Chutti −{inr(empWorker.summary.leaveDeduction)} · Bonus +{inr(empWorker.summary.bonuses)}</p></Card>}
        {empPending.map(t => <Card key={t.id} className="p-4 border-amber-400 bg-amber-50"><div className="flex items-center gap-2 text-amber-900 font-bold"><Bell size={18} />{data.employer} ne {txLabel(t)} darj kiya hai</div>
          <p className="text-sm text-amber-900 mt-1">Aapki manzoori ke bina salary nahi badlegi.</p>
          <div className="mt-3 flex gap-2"><button onClick={() => act(() => api(`/api/transactions/${t.id}/respond`, 'POST', { action: 'approve' }))} className="flex-1 bg-emerald-800 text-white rounded-lg py-2 font-semibold flex items-center justify-center gap-1"><Check size={18} />Accept</button>
            <button onClick={() => act(() => api(`/api/transactions/${t.id}/respond`, 'POST', { action: 'reject' }))} className="flex-1 bg-white border border-rose-300 text-rose-700 rounded-lg py-2 font-semibold flex items-center justify-center gap-1"><X size={18} />Reject</button>
            <button onClick={() => speak(txSpeech(t, data.employer))} className="px-3 border border-stone-300 bg-white rounded-lg" aria-label="Read aloud"><Volume2 size={18} /></button></div></Card>)}
        {empWorker?.verified && empPending.length === 0 && <p className="text-sm text-center text-stone-500">Koi pending request nahi. Employer View mein jaakar entry banayein.</p>}
        <Ledger txs={txs.filter(t => t.workerId === empWorker?.id)} workers={workers} />
      </>)}
    </main>
    {receipt && <ReceiptModal w={workers.find(w => w.id === receipt.id)} employer={data.employer} onClose={() => setReceipt(null)} />}
  </div>);
}
