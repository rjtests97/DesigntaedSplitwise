'use client';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plus, X, Check, ChevronRight, ArrowRight, Trash2, Sparkles,
  Receipt, Users, Home as HomeIcon, Calendar, Pencil, IndianRupee,
  PartyPopper, AlertCircle, MoreVertical, ArrowDownRight, ArrowUpRight,
  RefreshCw, Copy
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip
} from 'recharts';

/* ============================================================
   STORAGE (window.storage in artifact, localStorage on Vercel)
   ============================================================ */
const STORAGE_KEY = 'designated-splitwise-v1';
const storage = {
  async get(key) {
    try {
      if (typeof window !== 'undefined' && window.storage?.get) {
        const r = await window.storage.get(key);
        return r ? JSON.parse(r.value) : null;
      }
      if (typeof window !== 'undefined' && window.localStorage) {
        const v = window.localStorage.getItem(key);
        return v ? JSON.parse(v) : null;
      }
      return null;
    } catch { return null; }
  },
  async set(key, value) {
    try {
      if (typeof window !== 'undefined' && window.storage?.set) {
        await window.storage.set(key, JSON.stringify(value));
      } else if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, JSON.stringify(value));
      }
    } catch {}
  }
};

/* ============================================================
   CONSTANTS
   ============================================================ */
const CATEGORIES = [
  { id: 'Food',          emoji: '🍕', tint: 'bg-orange-50  text-orange-700  ring-orange-100'  },
  { id: 'Travel',        emoji: '✈️', tint: 'bg-sky-50     text-sky-700     ring-sky-100'     },
  { id: 'Stay',          emoji: '🏨', tint: 'bg-violet-50  text-violet-700  ring-violet-100'  },
  { id: 'Shopping',      emoji: '🛍️', tint: 'bg-pink-50    text-pink-700    ring-pink-100'    },
  { id: 'Entertainment', emoji: '🎬', tint: 'bg-emerald-50 text-emerald-700 ring-emerald-100' },
  { id: 'Misc',          emoji: '💫', tint: 'bg-stone-100  text-stone-700   ring-stone-200'   },
];

const SEED = {
  groupName: 'Goa Trip 2026',
  friends: [
    { id: 'f1', name: 'Rahul', upi: 'rahul@upi' },
    { id: 'f2', name: 'Amit',  upi: 'amit@upi'  },
    { id: 'f3', name: 'Neha',  upi: 'neha@upi'  },
    { id: 'f4', name: 'Priya', upi: 'priya@upi' },
  ],
  expenses: [
    { id: 'e1', date: '2026-01-12', description: 'Pizza dinner',     category: 'Food',          paidBy: 'f1', amount: 1200, splitType: 'equal',  splitWith: ['f1','f2','f3'], notes: '' },
    { id: 'e2', date: '2026-01-12', description: 'Cab to airport',   category: 'Travel',        paidBy: 'f2', amount:  450, splitType: 'equal',  splitWith: ['f1','f2'],       notes: '' },
    { id: 'e3', date: '2026-01-13', description: 'Hotel — night 1',  category: 'Stay',          paidBy: 'f4', amount: 4800, splitType: 'equal',  splitWith: ['f1','f2','f3','f4'], notes: 'Twin sharing' },
    { id: 'e4', date: '2026-01-14', description: 'Souvenirs',        category: 'Shopping',      paidBy: 'f3', amount:  900, splitType: 'custom', splitWith: ['f1','f2','f3'], customShares: { f1: 200, f2: 300, f3: 400 }, notes: 'Different gifts' },
    { id: 'e5', date: '2026-01-14', description: 'Beach activities', category: 'Entertainment', paidBy: 'f1', amount: 1600, splitType: 'equal',  splitWith: ['f1','f2','f3','f4'], notes: '' },
  ],
};

/* ============================================================
   COMPUTATIONS
   ============================================================ */
function computeBalances(friends, expenses) {
  const map = new Map(friends.map(f => [f.id, { ...f, paid: 0, owed: 0, net: 0 }]));
  expenses.forEach(e => {
    if (!e.amount || !e.paidBy || !e.splitWith?.length) return;
    const payer = map.get(e.paidBy);
    if (payer) payer.paid += e.amount;
    if (e.splitType === 'equal') {
      const share = e.amount / e.splitWith.length;
      e.splitWith.forEach(fid => {
        const f = map.get(fid);
        if (f) f.owed += share;
      });
    } else if (e.splitType === 'custom' && e.customShares) {
      Object.entries(e.customShares).forEach(([fid, amt]) => {
        const f = map.get(fid);
        if (f) f.owed += Number(amt) || 0;
      });
    }
  });
  return Array.from(map.values()).map(b => ({
    ...b,
    paid: Math.round(b.paid * 100) / 100,
    owed: Math.round(b.owed * 100) / 100,
    net:  Math.round((b.paid - b.owed) * 100) / 100,
  }));
}

function optimizeSettlements(balances) {
  const creditors = balances.filter(b => b.net >  0.01).map(b => ({ ...b })).sort((a,b) => b.net - a.net);
  const debtors   = balances.filter(b => b.net < -0.01).map(b => ({ ...b, net: -b.net })).sort((a,b) => b.net - a.net);
  const out = [];
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].net, creditors[j].net);
    const amt = Math.round(pay * 100) / 100;
    if (amt > 0.01) out.push({
      from:   debtors[i].name,   fromId: debtors[i].id,
      to:     creditors[j].name, toId:   creditors[j].id,
      toUpi:  creditors[j].upi,
      amount: amt,
    });
    debtors[i].net -= pay;
    creditors[j].net -= pay;
    if (debtors[i].net   < 0.01) i++;
    if (creditors[j].net < 0.01) j++;
  }
  return out;
}

const fmt = (n) => '₹' + Math.abs(Math.round(n)).toLocaleString('en-IN');
const fmt2 = (n) => '₹' + Math.abs(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ============================================================
   ROOT APP
   ============================================================ */
export default function App() {
  const [hydrated, setHydrated] = useState(false);
  const [groupName, setGroupName] = useState(SEED.groupName);
  const [friends, setFriends]     = useState(SEED.friends);
  const [expenses, setExpenses]   = useState(SEED.expenses);
  const [tab, setTab]             = useState('home');
  const [modal, setModal]         = useState(null);    // 'expense' | 'person' | 'editGroup' | null
  const [editingExpense, setEditingExpense] = useState(null);
  const [editingPerson, setEditingPerson]   = useState(null);
  const [toast, setToast] = useState(null);

  // Inject custom fonts once
  useEffect(() => {
    if (document.getElementById('ds-fonts')) return;
    const link = document.createElement('link');
    link.id = 'ds-fonts';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600;9..144,700&family=Geist:wght@400;500;600;700&display=swap';
    document.head.appendChild(link);
  }, []);

  // Hydrate from storage
  useEffect(() => {
    (async () => {
      const saved = await storage.get(STORAGE_KEY);
      if (saved) {
        setGroupName(saved.groupName ?? SEED.groupName);
        setFriends(saved.friends ?? SEED.friends);
        setExpenses(saved.expenses ?? SEED.expenses);
      }
      setHydrated(true);
    })();
  }, []);

  // Persist on change
  useEffect(() => {
    if (!hydrated) return;
    storage.set(STORAGE_KEY, { groupName, friends, expenses });
  }, [hydrated, groupName, friends, expenses]);

  const balances    = useMemo(() => computeBalances(friends, expenses), [friends, expenses]);
  const settlements = useMemo(() => optimizeSettlements(balances), [balances]);

  const flash = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  /* ---- mutations ---- */
  const saveExpense = (data) => {
    if (editingExpense) {
      setExpenses(prev => prev.map(x => x.id === editingExpense.id ? { ...x, ...data } : x));
      flash('Expense updated ✓');
    } else {
      setExpenses(prev => [{ id: newId(), ...data }, ...prev]);
      flash('Expense added ✓');
    }
    setEditingExpense(null);
    setModal(null);
  };
  const deleteExpense = (id) => {
    setExpenses(prev => prev.filter(x => x.id !== id));
    flash('Expense deleted');
  };
  const savePerson = (data) => {
    if (editingPerson) {
      setFriends(prev => prev.map(f => f.id === editingPerson.id ? { ...f, ...data } : f));
      flash('Person updated ✓');
    } else {
      setFriends(prev => [...prev, { id: newId(), ...data }]);
      flash('Person added ✓');
    }
    setEditingPerson(null);
    setModal(null);
  };
  const deletePerson = (id) => {
    const inUse = expenses.some(e => e.paidBy === id || e.splitWith?.includes(id));
    if (inUse) { flash('Can\'t delete — they\'re in some expenses'); return; }
    setFriends(prev => prev.filter(f => f.id !== id));
    flash('Person removed');
  };
  const resetAll = () => {
    setGroupName(SEED.groupName);
    setFriends(SEED.friends);
    setExpenses(SEED.expenses);
    flash('Reset to sample data');
  };
  const clearAll = () => {
    setExpenses([]);
    flash('All expenses cleared');
  };

  return (
    <>
      {/* Global styles + base background */}
      <style>{`
        :root {
          --cream:      #FBF8F1;
          --cream-dim:  #F5F0E5;
          --ink:        #0F2421;
          --ink-soft:   #4F635F;
          --ink-faint:  #8A9A95;
          --mint:       #00A085;
          --mint-deep:  #047857;
          --mint-pale:  #E6F6F1;
          --coral:      #E25E54;
          --coral-pale: #FBEDEB;
          --sage:       #5B8A6B;
          --sage-pale:  #EBF3EE;
          --line:       rgba(15, 36, 33, 0.08);
          --line-soft:  rgba(15, 36, 33, 0.05);
        }
        .ds-app {
          font-family: 'Geist', -apple-system, BlinkMacSystemFont, system-ui, sans-serif;
          background: var(--cream);
          color: var(--ink);
          min-height: 100vh;
          font-feature-settings: 'ss01', 'cv11';
          -webkit-font-smoothing: antialiased;
        }
        .ds-serif {
          font-family: 'Fraunces', Georgia, serif;
          font-variation-settings: 'opsz' 144;
          letter-spacing: -0.02em;
        }
        .ds-num { font-variant-numeric: tabular-nums; }
        .ds-grain {
          background-image:
            radial-gradient(rgba(15,36,33,0.025) 1px, transparent 1px);
          background-size: 14px 14px;
        }
        .ds-card { background: #fff; border: 1px solid var(--line); border-radius: 18px; }
        .ds-divider { border-top: 1px solid var(--line); }
        .ds-tap { -webkit-tap-highlight-color: transparent; user-select: none; }
        .ds-tap:active { transform: scale(0.98); }
        .ds-sheet-enter {
          animation: dsSheetIn 0.32s cubic-bezier(0.22, 1, 0.36, 1);
        }
        @keyframes dsSheetIn {
          from { transform: translateY(100%); }
          to   { transform: translateY(0); }
        }
        .ds-fade-in { animation: dsFade 0.4s ease both; }
        @keyframes dsFade { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
        .ds-press { transition: transform 0.12s ease, background 0.18s ease; }
        .ds-press:active { transform: scale(0.97); }
        input, select, textarea, button { font-family: inherit; }
        input[type=number]::-webkit-outer-spin-button,
        input[type=number]::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
        input[type=number] { -moz-appearance: textfield; }
        .ds-no-scroll { overflow: hidden; }
        .ds-scroll-y { overflow-y: auto; -webkit-overflow-scrolling: touch; }
      `}</style>

      <div className="ds-app">
        {/* App shell — max 480px on desktop, full width on mobile */}
        <div className="relative mx-auto" style={{ maxWidth: 480, paddingBottom: 120 }}>

          {/* Top bar */}
          <header className="sticky top-0 z-30 backdrop-blur" style={{ background: 'rgba(251,248,241,0.85)' }}>
            <div className="flex items-center justify-between px-5 pt-6 pb-3">
              <div>
                <div className="text-[10px] tracking-[0.22em] font-semibold uppercase" style={{ color: 'var(--ink-faint)' }}>
                  Designated
                </div>
                <button
                  onClick={() => setModal('editGroup')}
                  className="ds-tap mt-0.5 flex items-center gap-1.5 text-[15px] font-semibold"
                  style={{ color: 'var(--ink)' }}
                >
                  <span>{groupName || 'Untitled group'}</span>
                  <Pencil size={12} style={{ color: 'var(--ink-faint)' }} />
                </button>
              </div>
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center ds-tap"
                style={{ background: 'var(--ink)', color: 'var(--cream)' }}
              >
                <span className="ds-serif text-lg font-semibold">D</span>
              </div>
            </div>
          </header>

          {/* Page content */}
          <main className="px-5">
            {tab === 'home'     && <HomePage    groupName={groupName} friends={friends} expenses={expenses} balances={balances} settlements={settlements} goTab={setTab} onAddPerson={() => { setEditingPerson(null); setModal('person'); }} />}
            {tab === 'activity' && <ActivityPage expenses={expenses} friends={friends} onEdit={(e) => { setEditingExpense(e); setModal('expense'); }} onDelete={deleteExpense} />}
            {tab === 'people'   && <PeoplePage  friends={friends} balances={balances} settlements={settlements} expenses={expenses} groupName={groupName}
                                       onAddPerson={() => { setEditingPerson(null); setModal('person'); }}
                                       onEditPerson={(p) => { setEditingPerson(p); setModal('person'); }}
                                       onDeletePerson={deletePerson}
                                       onEditGroup={() => setModal('editGroup')}
                                       onResetAll={resetAll}
                                       onClearAll={clearAll}
                                  />}
          </main>

          {/* Bottom nav + add button */}
          <BottomNav
            tab={tab}
            setTab={setTab}
            onAdd={() => { setEditingExpense(null); setModal('expense'); }}
          />

          {/* Toast */}
          {toast && (
            <div className="fixed z-50 left-1/2 -translate-x-1/2 px-4 py-2.5 rounded-full text-[13px] font-medium ds-fade-in"
                 style={{ bottom: 110, background: 'var(--ink)', color: 'var(--cream)', boxShadow: '0 10px 30px rgba(15,36,33,0.18)' }}>
              {toast}
            </div>
          )}

          {/* Modals */}
          {modal === 'expense' && (
            <ExpenseSheet
              friends={friends}
              expense={editingExpense}
              onClose={() => { setModal(null); setEditingExpense(null); }}
              onSave={saveExpense}
              onDelete={editingExpense ? () => { deleteExpense(editingExpense.id); setModal(null); setEditingExpense(null); } : null}
            />
          )}
          {modal === 'person' && (
            <PersonSheet
              person={editingPerson}
              onClose={() => { setModal(null); setEditingPerson(null); }}
              onSave={savePerson}
            />
          )}
          {modal === 'editGroup' && (
            <GroupSheet
              groupName={groupName}
              onSave={(name) => { setGroupName(name); setModal(null); flash('Group renamed ✓'); }}
              onClose={() => setModal(null)}
            />
          )}
        </div>
      </div>
    </>
  );
}

/* ============================================================
   HOME
   ============================================================ */
function HomePage({ groupName, friends, expenses, balances, settlements, goTab, onAddPerson }) {
  const total       = expenses.reduce((s, e) => s + (e.amount || 0), 0);
  const owed        = balances.filter(b => b.net < -0.01).length;
  const receives    = balances.filter(b => b.net >  0.01).length;
  const settled     = balances.length > 0 && settlements.length === 0;

  // Monthly trend (last 6 months including current)
  const trend = useMemo(() => {
    const buckets = {};
    expenses.forEach(e => {
      const d = new Date(e.date);
      if (isNaN(d)) return;
      const k = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
      buckets[k] = (buckets[k] || 0) + (e.amount || 0);
    });
    const now = new Date();
    const out = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const k = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
      out.push({
        label: d.toLocaleString('en', { month: 'short' }),
        total: buckets[k] || 0,
      });
    }
    return out;
  }, [expenses]);

  if (friends.length === 0) {
    return (
      <div className="pt-8 ds-fade-in">
        <h1 className="ds-serif text-[40px] leading-[1.05] font-medium" style={{ color: 'var(--ink)' }}>
          Start by adding<br />the crew.
        </h1>
        <p className="mt-3 text-[14.5px]" style={{ color: 'var(--ink-soft)' }}>
          Designated needs to know who's splitting before it can do the math.
        </p>
        <button
          onClick={onAddPerson}
          className="ds-press mt-6 w-full h-14 rounded-2xl flex items-center justify-center gap-2 font-semibold text-[15px]"
          style={{ background: 'var(--ink)', color: 'var(--cream)' }}
        >
          <Plus size={18} /> Add first person
        </button>
      </div>
    );
  }

  return (
    <div className="ds-fade-in pt-2">
      {/* Hero — total spent */}
      <section className="pt-3 pb-5">
        <div className="text-[11px] uppercase tracking-[0.2em] font-semibold" style={{ color: 'var(--ink-faint)' }}>
          {expenses.length === 0 ? 'No expenses yet' : 'Total logged'}
        </div>
        <div className="mt-1 flex items-baseline gap-1">
          <span className="ds-serif ds-num font-medium leading-none" style={{ fontSize: 64, color: 'var(--ink)' }}>
            {fmt(total).replace('₹','')}
          </span>
          <span className="ds-serif text-2xl font-medium" style={{ color: 'var(--ink-faint)' }}>₹</span>
        </div>
        <div className="mt-2 text-[13.5px]" style={{ color: 'var(--ink-soft)' }}>
          {expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'} • {friends.length} {friends.length === 1 ? 'person' : 'people'}
        </div>
      </section>

      {/* Settlement card */}
      <section className="mt-1">
        {settled ? (
          <div className="ds-card p-5 flex items-start gap-3"
               style={{ background: 'linear-gradient(135deg, var(--mint-pale) 0%, #fff 60%)' }}>
            <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
                 style={{ background: 'var(--mint)' }}>
              <PartyPopper size={18} color="#fff" />
            </div>
            <div>
              <div className="font-semibold text-[15px]" style={{ color: 'var(--ink)' }}>All settled up</div>
              <div className="text-[13px] mt-0.5" style={{ color: 'var(--ink-soft)' }}>
                {expenses.length > 0 ? 'Nobody owes anyone. Beautifully clean books.' : 'Add an expense to get going.'}
              </div>
            </div>
          </div>
        ) : (
          <button onClick={() => goTab('people')} className="ds-press ds-card p-5 w-full text-left"
                  style={{ background: 'linear-gradient(135deg, var(--cream-dim) 0%, #fff 70%)' }}>
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] uppercase tracking-[0.18em] font-semibold" style={{ color: 'var(--ink-faint)' }}>
                  Needs settling
                </div>
                <div className="ds-serif text-[28px] mt-1 font-medium leading-tight" style={{ color: 'var(--ink)' }}>
                  {settlements.length} {settlements.length === 1 ? 'transfer' : 'transfers'}
                </div>
                <div className="text-[13px] mt-1" style={{ color: 'var(--ink-soft)' }}>
                  {receives} {receives === 1 ? 'receives' : 'receive'} • {owed} {owed === 1 ? 'owes' : 'owe'}
                </div>
              </div>
              <ChevronRight size={20} style={{ color: 'var(--ink-faint)' }} />
            </div>
            <div className="mt-4 space-y-2">
              {settlements.slice(0, 2).map((s, i) => (
                <div key={i} className="flex items-center gap-2 text-[14px]">
                  <Avatar name={s.from} size={26} />
                  <span className="font-medium" style={{ color: 'var(--ink)' }}>{s.from}</span>
                  <ArrowRight size={14} style={{ color: 'var(--ink-faint)' }} />
                  <Avatar name={s.to} size={26} />
                  <span className="font-medium" style={{ color: 'var(--ink)' }}>{s.to}</span>
                  <span className="ml-auto ds-num font-semibold" style={{ color: 'var(--mint-deep)' }}>{fmt(s.amount)}</span>
                </div>
              ))}
              {settlements.length > 2 && (
                <div className="text-[12.5px] pt-1" style={{ color: 'var(--ink-faint)' }}>
                  + {settlements.length - 2} more
                </div>
              )}
            </div>
          </button>
        )}
      </section>

      {/* Balance pills */}
      <section className="mt-7">
        <SectionLabel>Where everyone stands</SectionLabel>
        <div className="mt-3 space-y-2">
          {balances.map(b => <BalanceRow key={b.id} b={b} />)}
        </div>
      </section>

      {/* Trend */}
      {expenses.length > 0 && (
        <section className="mt-7">
          <SectionLabel>6-month spending</SectionLabel>
          <div className="ds-card mt-3 p-4">
            <div style={{ width: '100%', height: 130 }}>
              <ResponsiveContainer>
                <LineChart data={trend} margin={{ top: 8, right: 6, bottom: 0, left: 0 }}>
                  <XAxis dataKey="label"
                         tick={{ fontSize: 11, fill: 'var(--ink-faint)' }}
                         axisLine={false} tickLine={false} />
                  <YAxis hide />
                  <Tooltip
                    contentStyle={{ background: 'var(--ink)', border: 'none', borderRadius: 10, padding: '6px 10px', color: '#fff', fontSize: 12 }}
                    labelStyle={{ color: '#fff', fontSize: 11, opacity: 0.7 }}
                    formatter={(v) => [fmt(v), 'Total']}
                  />
                  <Line type="monotone" dataKey="total"
                        stroke="var(--mint)"
                        strokeWidth={2.5}
                        dot={{ r: 3, fill: 'var(--mint)', strokeWidth: 0 }}
                        activeDot={{ r: 5, fill: 'var(--mint-deep)' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}

      {/* Recent activity */}
      {expenses.length > 0 && (
        <section className="mt-7">
          <div className="flex items-center justify-between">
            <SectionLabel>Recent</SectionLabel>
            <button onClick={() => goTab('activity')}
                    className="ds-tap text-[12.5px] font-medium" style={{ color: 'var(--mint-deep)' }}>
              See all <ChevronRight size={12} className="inline -mt-0.5" />
            </button>
          </div>
          <div className="mt-3 space-y-2">
            {[...expenses].slice(0, 4).map(e => (
              <ExpenseRow key={e.id} e={e} friends={friends} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/* ============================================================
   ACTIVITY
   ============================================================ */
function ActivityPage({ expenses, friends, onEdit, onDelete }) {
  const [filter, setFilter] = useState('all');  // 'all' | <categoryId> | <friendId>

  const filtered = useMemo(() => {
    let list = [...expenses];
    if (filter === 'all') return list.sort((a,b) => (b.date || '').localeCompare(a.date || ''));
    if (filter.startsWith('cat:'))    return list.filter(e => e.category === filter.slice(4)).sort((a,b) => (b.date||'').localeCompare(a.date||''));
    if (filter.startsWith('person:')) return list.filter(e => e.paidBy === filter.slice(7) || e.splitWith?.includes(filter.slice(7))).sort((a,b) => (b.date||'').localeCompare(a.date||''));
    return list;
  }, [expenses, filter]);

  // Group by date
  const groups = useMemo(() => {
    const g = {};
    filtered.forEach(e => {
      const k = e.date || 'undated';
      (g[k] = g[k] || []).push(e);
    });
    return Object.entries(g).sort(([a],[b]) => b.localeCompare(a));
  }, [filtered]);

  return (
    <div className="ds-fade-in pt-2">
      <h1 className="ds-serif text-[32px] font-medium mt-1" style={{ color: 'var(--ink)' }}>Activity</h1>
      <p className="text-[13.5px] mt-1" style={{ color: 'var(--ink-soft)' }}>
        {expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'} logged.
      </p>

      {/* Filter chips */}
      <div className="mt-5 -mx-5 px-5 overflow-x-auto pb-1" style={{ WebkitOverflowScrolling: 'touch' }}>
        <div className="flex gap-2 whitespace-nowrap">
          <Chip active={filter === 'all'} onClick={() => setFilter('all')}>All</Chip>
          {CATEGORIES.map(c => (
            <Chip key={c.id} active={filter === 'cat:'+c.id} onClick={() => setFilter('cat:'+c.id)}>
              {c.emoji} {c.id}
            </Chip>
          ))}
          {friends.map(f => (
            <Chip key={f.id} active={filter === 'person:'+f.id} onClick={() => setFilter('person:'+f.id)}>
              {f.name}
            </Chip>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center mt-16">
          <div className="ds-serif text-[22px]" style={{ color: 'var(--ink)' }}>No expenses here yet</div>
          <div className="text-[13px] mt-1.5" style={{ color: 'var(--ink-soft)' }}>Tap the + to log one.</div>
        </div>
      ) : (
        <div className="mt-5 space-y-6">
          {groups.map(([date, items]) => (
            <div key={date}>
              <div className="text-[11px] uppercase tracking-[0.18em] font-semibold mb-2" style={{ color: 'var(--ink-faint)' }}>
                {formatDateGroup(date)}
              </div>
              <div className="space-y-2">
                {items.map(e => (
                  <ExpenseRow key={e.id} e={e} friends={friends} onClick={() => onEdit(e)} expanded />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function formatDateGroup(iso) {
  if (!iso || iso === 'undated') return 'No date';
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  const today = new Date();
  const yest  = new Date(); yest.setDate(yest.getDate() - 1);
  const isSame = (a,b) => a.toDateString() === b.toDateString();
  if (isSame(d, today)) return 'Today';
  if (isSame(d, yest))  return 'Yesterday';
  return d.toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
}

/* ============================================================
   PEOPLE / SETTLE / SETTINGS
   ============================================================ */
function PeoplePage({ friends, balances, settlements, expenses, groupName,
                     onAddPerson, onEditPerson, onDeletePerson,
                     onEditGroup, onResetAll, onClearAll }) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <div className="ds-fade-in pt-2 pb-6">
      <h1 className="ds-serif text-[32px] font-medium mt-1" style={{ color: 'var(--ink)' }}>Settle &amp; people</h1>

      {/* Settlement plan */}
      <section className="mt-6">
        <SectionLabel>The plan</SectionLabel>
        {settlements.length === 0 ? (
          <div className="ds-card mt-3 p-5 text-center" style={{ background: 'var(--mint-pale)' }}>
            <PartyPopper size={26} style={{ color: 'var(--mint-deep)' }} className="mx-auto" />
            <div className="mt-2 font-semibold" style={{ color: 'var(--ink)' }}>All square.</div>
            <div className="text-[13px] mt-0.5" style={{ color: 'var(--ink-soft)' }}>Nothing to settle.</div>
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            {settlements.map((s, i) => <SettlementRow key={i} s={s} />)}
            <div className="text-[12px] mt-3 px-2" style={{ color: 'var(--ink-faint)' }}>
              <Sparkles size={11} className="inline -mt-0.5 mr-1" />
              Optimised to the minimum number of transfers.
            </div>
          </div>
        )}
      </section>

      {/* Friends */}
      <section className="mt-8">
        <div className="flex items-center justify-between">
          <SectionLabel>The crew</SectionLabel>
          <button onClick={onAddPerson} className="ds-tap flex items-center gap-1 text-[12.5px] font-semibold" style={{ color: 'var(--mint-deep)' }}>
            <Plus size={14} /> Add person
          </button>
        </div>
        <div className="mt-3 space-y-2">
          {friends.length === 0 && (
            <div className="text-[13px]" style={{ color: 'var(--ink-soft)' }}>
              No one yet. Add the first person.
            </div>
          )}
          {friends.map(f => {
            const bal = balances.find(b => b.id === f.id);
            return (
              <div key={f.id} className="ds-card p-3.5 flex items-center gap-3">
                <Avatar name={f.name} size={38} />
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate" style={{ color: 'var(--ink)' }}>{f.name}</div>
                  {f.upi && <div className="text-[12px] truncate" style={{ color: 'var(--ink-faint)' }}>{f.upi}</div>}
                </div>
                {bal && (
                  <div className="text-right">
                    <div className="ds-num font-semibold text-[14px]"
                         style={{ color: bal.net > 0.01 ? 'var(--sage)' : bal.net < -0.01 ? 'var(--coral)' : 'var(--ink-faint)' }}>
                      {bal.net > 0 ? '+' : bal.net < 0 ? '−' : ''}{fmt(bal.net)}
                    </div>
                    <div className="text-[10.5px] uppercase tracking-wider" style={{ color: 'var(--ink-faint)' }}>
                      {bal.net > 0.01 ? 'gets back' : bal.net < -0.01 ? 'owes' : 'settled'}
                    </div>
                  </div>
                )}
                <button onClick={() => onEditPerson(f)} className="ds-tap w-8 h-8 -mr-1 flex items-center justify-center rounded-full" style={{ color: 'var(--ink-faint)' }}>
                  <Pencil size={14} />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Group settings */}
      <section className="mt-8">
        <SectionLabel>This group</SectionLabel>
        <div className="ds-card mt-3">
          <button onClick={onEditGroup} className="ds-tap w-full px-4 py-3.5 flex items-center justify-between">
            <span className="text-[14px]" style={{ color: 'var(--ink)' }}>Group name</span>
            <span className="flex items-center gap-2 text-[14px]" style={{ color: 'var(--ink-faint)' }}>
              {groupName} <ChevronRight size={14} />
            </span>
          </button>
          <div className="ds-divider" />
          <button onClick={() => setConfirmClear(true)} className="ds-tap w-full px-4 py-3.5 text-left text-[14px]"
                  style={{ color: 'var(--ink)' }}>
            Clear all expenses
            <span className="block text-[12px] mt-0.5" style={{ color: 'var(--ink-faint)' }}>Keeps the friend list.</span>
          </button>
          <div className="ds-divider" />
          <button onClick={() => setConfirmReset(true)} className="ds-tap w-full px-4 py-3.5 text-left text-[14px]"
                  style={{ color: 'var(--coral)' }}>
            Reset to sample data
            <span className="block text-[12px] mt-0.5" style={{ color: 'var(--ink-faint)' }}>Replaces everything with the demo group.</span>
          </button>
        </div>
        <div className="text-[11px] mt-4 px-1 text-center" style={{ color: 'var(--ink-faint)' }}>
          Designated Splitwise · data lives on this device
        </div>
      </section>

      {confirmReset && (
        <ConfirmSheet
          title="Reset to sample data?"
          body="This replaces your friends and expenses with the demo group. Can't be undone."
          danger
          onConfirm={() => { onResetAll(); setConfirmReset(false); }}
          onCancel={() => setConfirmReset(false)}
        />
      )}
      {confirmClear && (
        <ConfirmSheet
          title="Clear all expenses?"
          body="Every expense gets deleted. Friends stay. Can't be undone."
          danger
          onConfirm={() => { onClearAll(); setConfirmClear(false); }}
          onCancel={() => setConfirmClear(false)}
        />
      )}
    </div>
  );
}

/* ============================================================
   PRIMITIVES
   ============================================================ */
function SectionLabel({ children }) {
  return (
    <div className="text-[11px] uppercase tracking-[0.2em] font-semibold" style={{ color: 'var(--ink-faint)' }}>
      {children}
    </div>
  );
}

function Avatar({ name, size = 32 }) {
  const initials = (name || '?').trim().split(/\s+/).map(s => s[0]).slice(0, 2).join('').toUpperCase();
  // deterministic color based on name
  const palette = [
    ['#FDE6D6','#9A4A1F'], ['#E0F0E4','#2E6647'], ['#DFE9F8','#1E4D8C'],
    ['#F4E2EE','#8C2966'], ['#FDF1CB','#7A5A12'], ['#E9E1F9','#4A2C8C'],
  ];
  let sum = 0; for (let i = 0; i < (name||'').length; i++) sum += name.charCodeAt(i);
  const [bg, fg] = palette[sum % palette.length];
  return (
    <div className="rounded-full flex items-center justify-center flex-shrink-0 font-semibold"
         style={{ width: size, height: size, background: bg, color: fg, fontSize: size * 0.4 }}>
      {initials || '?'}
    </div>
  );
}

function Chip({ active, onClick, children }) {
  return (
    <button onClick={onClick}
            className="ds-tap px-3.5 h-9 rounded-full text-[13px] font-medium border transition-colors"
            style={{
              background: active ? 'var(--ink)' : '#fff',
              color: active ? 'var(--cream)' : 'var(--ink)',
              borderColor: active ? 'var(--ink)' : 'var(--line)',
            }}>
      {children}
    </button>
  );
}

function BalanceRow({ b }) {
  const pos = b.net > 0.01, neg = b.net < -0.01;
  return (
    <div className="ds-card px-4 py-3 flex items-center gap-3">
      <Avatar name={b.name} size={34} />
      <div className="min-w-0 flex-1">
        <div className="font-medium truncate" style={{ color: 'var(--ink)' }}>{b.name}</div>
        <div className="text-[12px]" style={{ color: 'var(--ink-faint)' }}>
          paid {fmt(b.paid)} · owes {fmt(b.owed)}
        </div>
      </div>
      <div className="text-right">
        <div className="ds-num ds-serif font-medium" style={{
          fontSize: 19,
          color: pos ? 'var(--sage)' : neg ? 'var(--coral)' : 'var(--ink-faint)'
        }}>
          {pos ? '+' : neg ? '−' : ''}{fmt(b.net)}
        </div>
        <div className="text-[10.5px] uppercase tracking-wider mt-0.5" style={{
          color: pos ? 'var(--sage)' : neg ? 'var(--coral)' : 'var(--ink-faint)'
        }}>
          {pos ? 'receives' : neg ? 'owes' : 'settled'}
        </div>
      </div>
    </div>
  );
}

function ExpenseRow({ e, friends, onClick, expanded }) {
  const payer = friends.find(f => f.id === e.paidBy);
  const cat = CATEGORIES.find(c => c.id === e.category) || CATEGORIES[5];
  const splitNames = (e.splitWith || []).map(id => friends.find(f => f.id === id)?.name).filter(Boolean);
  return (
    <button onClick={onClick}
            className="ds-tap ds-press ds-card w-full p-3.5 flex items-center gap-3 text-left"
            style={{ cursor: onClick ? 'pointer' : 'default' }}>
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center text-[20px] ring-1 ${cat.tint}`}>
        {cat.emoji}
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-medium truncate" style={{ color: 'var(--ink)' }}>{e.description}</div>
        <div className="text-[12px] truncate" style={{ color: 'var(--ink-faint)' }}>
          {payer?.name || '—'} paid · {e.splitType === 'equal' ? `split ${splitNames.length}-ways` : `custom split`}
          {expanded && e.notes ? ` · ${e.notes}` : ''}
        </div>
      </div>
      <div className="text-right">
        <div className="ds-num font-semibold" style={{ color: 'var(--ink)' }}>{fmt(e.amount)}</div>
        <div className="text-[10.5px] uppercase tracking-wider mt-0.5" style={{ color: 'var(--ink-faint)' }}>
          {e.category}
        </div>
      </div>
    </button>
  );
}

function SettlementRow({ s }) {
  const copy = () => {
    const text = `${s.from} pays ${s.to} ${fmt2(s.amount)}${s.toUpi ? ` (${s.toUpi})` : ''}`;
    navigator.clipboard?.writeText(text);
  };
  return (
    <div className="ds-card p-4">
      <div className="flex items-center gap-2">
        <Avatar name={s.from} size={32} />
        <span className="font-medium" style={{ color: 'var(--ink)' }}>{s.from}</span>
        <ArrowRight size={16} style={{ color: 'var(--ink-faint)' }} />
        <Avatar name={s.to} size={32} />
        <span className="font-medium" style={{ color: 'var(--ink)' }}>{s.to}</span>
        <span className="ml-auto ds-num ds-serif font-medium text-[20px]" style={{ color: 'var(--mint-deep)' }}>{fmt(s.amount)}</span>
      </div>
      {s.toUpi && (
        <div className="mt-2.5 pt-2.5 flex items-center justify-between" style={{ borderTop: '1px solid var(--line-soft)' }}>
          <div className="text-[12px]" style={{ color: 'var(--ink-faint)' }}>
            Pay to <span className="font-medium" style={{ color: 'var(--ink-soft)' }}>{s.toUpi}</span>
          </div>
          <button onClick={copy} className="ds-tap flex items-center gap-1 text-[12px] font-medium" style={{ color: 'var(--mint-deep)' }}>
            <Copy size={11} /> Copy
          </button>
        </div>
      )}
    </div>
  );
}

/* ============================================================
   BOTTOM NAV
   ============================================================ */
function BottomNav({ tab, setTab, onAdd }) {
  const items = [
    { id: 'home',     label: 'Home',     Icon: HomeIcon },
    { id: 'activity', label: 'Activity', Icon: Receipt  },
    { id: 'people',   label: 'People',   Icon: Users    },
  ];
  return (
    <div className="fixed bottom-0 left-0 right-0 z-30">
      <div className="mx-auto" style={{ maxWidth: 480 }}>
        <div className="relative px-4 pb-4 pt-2"
             style={{ background: 'linear-gradient(to top, var(--cream) 60%, transparent)' }}>
          <nav className="ds-card flex items-center justify-around relative" style={{ padding: '6px 8px' }}>
            {items.slice(0, 1).map(({ id, label, Icon }) => (
              <NavButton key={id} active={tab === id} onClick={() => setTab(id)} Icon={Icon} label={label} />
            ))}
            <div className="w-14 h-14 flex items-center justify-center">{/* spacer for FAB */}</div>
            {items.slice(1).map(({ id, label, Icon }) => (
              <NavButton key={id} active={tab === id} onClick={() => setTab(id)} Icon={Icon} label={label} />
            ))}
          </nav>
          <button onClick={onAdd}
                  className="ds-press absolute left-1/2 -translate-x-1/2 rounded-full flex items-center justify-center"
                  style={{
                    bottom: 28, width: 60, height: 60,
                    background: 'var(--ink)', color: 'var(--cream)',
                    boxShadow: '0 14px 30px rgba(15,36,33,0.28), 0 0 0 4px var(--cream)'
                  }}>
            <Plus size={26} strokeWidth={2.4} />
          </button>
        </div>
      </div>
    </div>
  );
}

function NavButton({ active, onClick, Icon, label }) {
  return (
    <button onClick={onClick}
            className="ds-tap flex-1 flex flex-col items-center justify-center gap-0.5 py-2"
            style={{ color: active ? 'var(--ink)' : 'var(--ink-faint)' }}>
      <Icon size={20} strokeWidth={active ? 2.2 : 1.8} />
      <span className="text-[10px] font-medium tracking-wide">{label}</span>
    </button>
  );
}

/* ============================================================
   SHEETS (modals)
   ============================================================ */
function Sheet({ title, onClose, children, footer }) {
  // Lock body scroll
  useEffect(() => {
    document.body.classList.add('ds-no-scroll');
    return () => document.body.classList.remove('ds-no-scroll');
  }, []);
  return (
    <div className="fixed inset-0 z-40">
      <div onClick={onClose} className="absolute inset-0" style={{ background: 'rgba(15,36,33,0.4)' }} />
      <div className="absolute bottom-0 left-0 right-0 mx-auto ds-sheet-enter"
           style={{ maxWidth: 480, background: 'var(--cream)', borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '92vh' }}>
        <div className="flex items-center justify-between px-5 pt-4 pb-3">
          <h2 className="ds-serif text-[22px] font-medium" style={{ color: 'var(--ink)' }}>{title}</h2>
          <button onClick={onClose} className="ds-tap w-9 h-9 rounded-full flex items-center justify-center"
                  style={{ background: 'rgba(15,36,33,0.06)', color: 'var(--ink)' }}>
            <X size={18} />
          </button>
        </div>
        <div className="ds-scroll-y px-5 pb-4" style={{ maxHeight: 'calc(92vh - 160px)' }}>
          {children}
        </div>
        {footer && (
          <div className="px-5 pt-3 pb-5" style={{ background: 'var(--cream)', borderTop: '1px solid var(--line)' }}>
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

function FieldLabel({ children }) {
  return <div className="text-[11px] uppercase tracking-[0.18em] font-semibold mt-4 mb-1.5"
              style={{ color: 'var(--ink-faint)' }}>{children}</div>;
}

function ExpenseSheet({ friends, expense, onClose, onSave, onDelete }) {
  const todayISO = new Date().toISOString().slice(0, 10);
  const [date, setDate]               = useState(expense?.date || todayISO);
  const [description, setDescription] = useState(expense?.description || '');
  const [category, setCategory]       = useState(expense?.category || 'Food');
  const [amount, setAmount]           = useState(expense?.amount?.toString() || '');
  const [paidBy, setPaidBy]           = useState(expense?.paidBy || friends[0]?.id || '');
  const [splitType, setSplitType]     = useState(expense?.splitType || 'equal');
  const [splitWith, setSplitWith]     = useState(expense?.splitWith || friends.map(f => f.id));
  const [customShares, setCustomShares] = useState(expense?.customShares || {});
  const [notes, setNotes]             = useState(expense?.notes || '');
  const [err, setErr]                 = useState('');
  const descRef = useRef(null);

  useEffect(() => { if (!expense) descRef.current?.focus(); }, [expense]);

  const toggleSplit = (id) => {
    setSplitWith(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const customTotal = useMemo(
    () => splitWith.reduce((s, id) => s + (Number(customShares[id]) || 0), 0),
    [splitWith, customShares]
  );

  const handleSave = () => {
    if (!description.trim()) return setErr('Add a description.');
    const amt = parseFloat(amount);
    if (!(amt > 0))           return setErr('Amount must be greater than 0.');
    if (!paidBy)              return setErr('Pick who paid.');
    if (splitWith.length === 0) return setErr('Pick at least one person to split with.');
    if (splitType === 'custom') {
      if (Math.abs(customTotal - amt) > 0.01) {
        return setErr(`Custom shares add up to ${fmt2(customTotal)} but expense is ${fmt2(amt)}.`);
      }
    }
    const data = {
      date, description: description.trim(), category, amount: amt, paidBy,
      splitType, splitWith,
      customShares: splitType === 'custom'
        ? Object.fromEntries(splitWith.map(id => [id, Number(customShares[id]) || 0]))
        : undefined,
      notes: notes.trim(),
    };
    onSave(data);
  };

  return (
    <Sheet title={expense ? 'Edit expense' : 'New expense'} onClose={onClose}
           footer={
             <div className="flex gap-2">
               {onDelete && (
                 <button onClick={onDelete} className="ds-press h-12 px-4 rounded-2xl font-semibold"
                         style={{ background: 'var(--coral-pale)', color: 'var(--coral)' }}>
                   <Trash2 size={16} />
                 </button>
               )}
               <button onClick={handleSave} className="ds-press flex-1 h-12 rounded-2xl font-semibold"
                       style={{ background: 'var(--ink)', color: 'var(--cream)' }}>
                 {expense ? 'Save changes' : 'Add expense'}
               </button>
             </div>
           }>

      <FieldLabel>Date</FieldLabel>
      <Input type="date" value={date} onChange={e => setDate(e.target.value)} />

      <FieldLabel>Description</FieldLabel>
      <Input ref={descRef} placeholder="Pizza dinner" value={description} onChange={e => setDescription(e.target.value)} />

      <FieldLabel>Category</FieldLabel>
      <div className="grid grid-cols-3 gap-2">
        {CATEGORIES.map(c => (
          <button key={c.id} onClick={() => setCategory(c.id)}
                  className="ds-tap h-14 rounded-xl flex flex-col items-center justify-center text-[12px] font-medium border-2"
                  style={{
                    background: category === c.id ? 'var(--ink)' : '#fff',
                    color: category === c.id ? 'var(--cream)' : 'var(--ink)',
                    borderColor: category === c.id ? 'var(--ink)' : 'var(--line)',
                  }}>
            <span className="text-[18px] leading-none mb-0.5">{c.emoji}</span>
            {c.id}
          </button>
        ))}
      </div>

      <FieldLabel>Amount</FieldLabel>
      <div className="relative">
        <span className="absolute left-4 top-1/2 -translate-y-1/2 ds-serif text-[20px]" style={{ color: 'var(--ink-faint)' }}>₹</span>
        <input type="number" inputMode="decimal" placeholder="0" value={amount} onChange={e => setAmount(e.target.value)}
               className="ds-num ds-serif w-full h-16 rounded-2xl px-12 outline-none text-[28px] font-medium"
               style={{ background: '#fff', border: '1px solid var(--line)', color: 'var(--ink)' }} />
      </div>

      <FieldLabel>Paid by</FieldLabel>
      <div className="flex flex-wrap gap-2">
        {friends.map(f => (
          <button key={f.id} onClick={() => setPaidBy(f.id)}
                  className="ds-tap flex items-center gap-1.5 h-10 pl-1.5 pr-3 rounded-full border-2 text-[13px] font-medium"
                  style={{
                    background: paidBy === f.id ? 'var(--ink)' : '#fff',
                    color:      paidBy === f.id ? 'var(--cream)' : 'var(--ink)',
                    borderColor: paidBy === f.id ? 'var(--ink)' : 'var(--line)',
                  }}>
            <Avatar name={f.name} size={26} />
            {f.name}
          </button>
        ))}
      </div>

      <FieldLabel>Split between</FieldLabel>
      <div className="flex flex-wrap gap-2">
        {friends.map(f => {
          const on = splitWith.includes(f.id);
          return (
            <button key={f.id} onClick={() => toggleSplit(f.id)}
                    className="ds-tap flex items-center gap-1.5 h-10 pl-1.5 pr-3 rounded-full border-2 text-[13px] font-medium"
                    style={{
                      background: on ? 'var(--mint)' : '#fff',
                      color:      on ? '#fff'         : 'var(--ink)',
                      borderColor: on ? 'var(--mint)' : 'var(--line)',
                    }}>
              <Avatar name={f.name} size={26} />
              {f.name}
              {on && <Check size={13} strokeWidth={2.6} className="ml-0.5" />}
            </button>
          );
        })}
      </div>

      <FieldLabel>How to split</FieldLabel>
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => setSplitType('equal')}
                className="ds-tap h-12 rounded-xl text-[13px] font-semibold border-2"
                style={{
                  background: splitType === 'equal' ? 'var(--ink)' : '#fff',
                  color:      splitType === 'equal' ? 'var(--cream)' : 'var(--ink)',
                  borderColor: splitType === 'equal' ? 'var(--ink)' : 'var(--line)',
                }}>
          Equal
        </button>
        <button onClick={() => setSplitType('custom')}
                className="ds-tap h-12 rounded-xl text-[13px] font-semibold border-2"
                style={{
                  background: splitType === 'custom' ? 'var(--ink)' : '#fff',
                  color:      splitType === 'custom' ? 'var(--cream)' : 'var(--ink)',
                  borderColor: splitType === 'custom' ? 'var(--ink)' : 'var(--line)',
                }}>
          Custom amounts
        </button>
      </div>

      {splitType === 'custom' && splitWith.length > 0 && (
        <div className="mt-3 ds-card p-3 space-y-2">
          {splitWith.map(id => {
            const f = friends.find(x => x.id === id);
            if (!f) return null;
            return (
              <div key={id} className="flex items-center gap-3">
                <Avatar name={f.name} size={28} />
                <span className="flex-1 text-[13.5px]" style={{ color: 'var(--ink)' }}>{f.name}</span>
                <div className="relative w-28">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[13px]" style={{ color: 'var(--ink-faint)' }}>₹</span>
                  <input type="number" inputMode="decimal" placeholder="0"
                         value={customShares[id] ?? ''}
                         onChange={e => setCustomShares(s => ({ ...s, [id]: e.target.value }))}
                         className="ds-num w-full h-9 pl-6 pr-2 rounded-lg outline-none text-[13.5px] text-right"
                         style={{ background: 'var(--cream)', border: '1px solid var(--line)', color: 'var(--ink)' }} />
                </div>
              </div>
            );
          })}
          <div className="ds-divider pt-2 flex justify-between text-[12px]">
            <span style={{ color: 'var(--ink-faint)' }}>Custom total</span>
            <span className="ds-num font-semibold"
                  style={{ color: Math.abs(customTotal - (parseFloat(amount) || 0)) < 0.01 ? 'var(--mint-deep)' : 'var(--coral)' }}>
              {fmt2(customTotal)} / {fmt2(parseFloat(amount) || 0)}
            </span>
          </div>
        </div>
      )}

      <FieldLabel>Notes (optional)</FieldLabel>
      <Input placeholder="Add a note…" value={notes} onChange={e => setNotes(e.target.value)} />

      {err && (
        <div className="mt-4 flex items-start gap-2 p-3 rounded-xl text-[13px]"
             style={{ background: 'var(--coral-pale)', color: 'var(--coral)' }}>
          <AlertCircle size={15} className="flex-shrink-0 mt-0.5" /> {err}
        </div>
      )}

      <div style={{ height: 8 }} />
    </Sheet>
  );
}

const Input = React.forwardRef(function Input(props, ref) {
  return (
    <input ref={ref} {...props}
           className="w-full h-12 rounded-xl px-4 outline-none text-[15px]"
           style={{ background: '#fff', border: '1px solid var(--line)', color: 'var(--ink)' }} />
  );
});

function PersonSheet({ person, onClose, onSave }) {
  const [name, setName] = useState(person?.name || '');
  const [upi, setUpi]   = useState(person?.upi  || '');
  const [err, setErr]   = useState('');
  const ref = useRef(null);
  useEffect(() => { if (!person) ref.current?.focus(); }, [person]);
  const save = () => {
    if (!name.trim()) return setErr('Name is required.');
    onSave({ name: name.trim(), upi: upi.trim() });
  };
  return (
    <Sheet title={person ? 'Edit person' : 'Add person'} onClose={onClose}
           footer={
             <button onClick={save} className="ds-press w-full h-12 rounded-2xl font-semibold"
                     style={{ background: 'var(--ink)', color: 'var(--cream)' }}>
               {person ? 'Save changes' : 'Add to group'}
             </button>
           }>
      <FieldLabel>Name</FieldLabel>
      <Input ref={ref} placeholder="e.g. Rahul" value={name} onChange={e => setName(e.target.value)} />
      <FieldLabel>UPI handle (optional)</FieldLabel>
      <Input placeholder="rahul@upi" value={upi} onChange={e => setUpi(e.target.value)} />
      <div className="text-[12px] mt-2" style={{ color: 'var(--ink-faint)' }}>
        UPI shows up next to their name in the Settle plan.
      </div>
      {err && (
        <div className="mt-4 flex items-start gap-2 p-3 rounded-xl text-[13px]"
             style={{ background: 'var(--coral-pale)', color: 'var(--coral)' }}>
          <AlertCircle size={15} /> {err}
        </div>
      )}
      <div style={{ height: 8 }} />
    </Sheet>
  );
}

function GroupSheet({ groupName, onSave, onClose }) {
  const [name, setName] = useState(groupName || '');
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus(); ref.current?.select?.(); }, []);
  return (
    <Sheet title="Rename group" onClose={onClose}
           footer={
             <button onClick={() => onSave(name.trim() || 'Untitled group')}
                     className="ds-press w-full h-12 rounded-2xl font-semibold"
                     style={{ background: 'var(--ink)', color: 'var(--cream)' }}>
               Save
             </button>
           }>
      <FieldLabel>Group name</FieldLabel>
      <Input ref={ref} value={name} onChange={e => setName(e.target.value)} placeholder="Goa Trip 2026" />
      <div style={{ height: 8 }} />
    </Sheet>
  );
}

function ConfirmSheet({ title, body, danger, onConfirm, onCancel }) {
  return (
    <Sheet title={title} onClose={onCancel}
           footer={
             <div className="flex gap-2">
               <button onClick={onCancel} className="ds-press flex-1 h-12 rounded-2xl font-semibold"
                       style={{ background: 'rgba(15,36,33,0.06)', color: 'var(--ink)' }}>
                 Cancel
               </button>
               <button onClick={onConfirm} className="ds-press flex-1 h-12 rounded-2xl font-semibold"
                       style={{ background: danger ? 'var(--coral)' : 'var(--ink)', color: '#fff' }}>
                 {danger ? 'Yes, do it' : 'Confirm'}
               </button>
             </div>
           }>
      <p className="text-[14px] leading-relaxed pt-1" style={{ color: 'var(--ink-soft)' }}>{body}</p>
      <div style={{ height: 8 }} />
    </Sheet>
  );
}
