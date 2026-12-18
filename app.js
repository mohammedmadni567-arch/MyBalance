const STORAGE_KEY = 'mybalance_final_data_v1';

const DEFAULT_DATA = {
  settings: {
    appName: 'MyBalance',
    tagline: 'CLASSIC WEALTH MANAGER',
    theme: 'gold',
    animation: 'classic',
    pin: ''
  },
  wallets: [
    { id: 'w_personal', name: 'Personal', icon: '💼', initial: 0 },
    { id: 'w_business', name: 'Qadri Perfumes', icon: '✨', initial: 0 },
    { id: 'w_savings', name: 'Savings Vault', icon: '🏛️', initial: 0 }
  ],
  transactions: [],
  goals: []
};

let state = loadData();
let selectedWalletFilter = 'all';
let currentTxFilter = 'all';
let searchQuery = '';
let modalTxType = 'income';
let pinBuffer = '';

function cloneObj(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneObj(DEFAULT_DATA);
    const parsed = JSON.parse(raw);
    return {
      settings: { ...DEFAULT_DATA.settings, ...(parsed.settings || {}) },
      wallets: Array.isArray(parsed.wallets) && parsed.wallets.length
        ? parsed.wallets
        : cloneObj(DEFAULT_DATA.wallets),
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      goals: Array.isArray(parsed.goals) ? parsed.goals : []
    };
  } catch {
    return cloneObj(DEFAULT_DATA);
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDateLabel(iso) {
  if (!iso) return '';
  const parts = String(iso).split('-');
  if (parts.length !== 3) return iso;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

function formatINR(num) {
  const n = Number(num) || 0;
  const sign = n < 0 ? '-' : '';
  return `${sign}₹${Math.abs(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function esc(str) {
  return String(str || '').replace(/[&<>"']/g, (m) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}

let toastTimer = null;
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ==================================================
   SPLASH SCREEN & SETTINGS
   ================================================== */
function applySettingsUI() {
  const s = state.settings;
  document.body.setAttribute('data-theme', s.theme || 'gold');
  document.title = s.appName;

  document.getElementById('headerTitle').textContent = s.appName;
  document.getElementById('headerSub').textContent = s.tagline;
  document.getElementById('splashTitle').textContent = s.appName;
  document.getElementById('splashSub').textContent = s.tagline;
  document.getElementById('pinBrandTitle').textContent = s.appName;

  document.getElementById('setAppName').value = s.appName;
  document.getElementById('setTagline').value = s.tagline;
  document.getElementById('setTheme').value = s.theme || 'gold';
  document.getElementById('setAnim').value = s.animation || 'classic';

  const hasPin = Boolean(s.pin && s.pin.length === 4);
  document.getElementById('lockHeaderBtn').style.display = hasPin ? 'inline-block' : 'none';
  document.getElementById('pinStatusText').textContent = hasPin
    ? 'PIN Lock is ON (App opens with your 4-digit PIN).'
    : 'PIN Lock is currently OFF.';
}

function runSplash(afterCallback) {
  const splash = document.getElementById('splash-screen');
  splash.className = `anim-${state.settings.animation || 'classic'}`;
  void splash.offsetWidth;
  setTimeout(() => {
    splash.classList.add('hide');
    if (typeof afterCallback === 'function') afterCallback();
  }, 1650);
}

function replaySplash() {
  const splash = document.getElementById('splash-screen');
  const clone = splash.cloneNode(true);
  clone.classList.remove('hide');
  splash.parentNode.replaceChild(clone, splash);
  runSplash();
}

function saveSettings() {
  state.settings.appName = document.getElementById('setAppName').value.trim() || 'MyBalance';
  state.settings.tagline = document.getElementById('setTagline').value.trim() || 'CLASSIC WEALTH MANAGER';
  state.settings.theme = document.getElementById('setTheme').value;
  state.settings.animation = document.getElementById('setAnim').value;
  saveData();
  applySettingsUI();
  showToast('Design Saved!');
}

/* ==================================================
   4-DIGIT PIN LOCK
   ================================================== */
function updatePinDots() {
  const dots = document.querySelectorAll('#pinDots .pin-dot');
  dots.forEach((d, idx) => {
    d.classList.toggle('filled', idx < pinBuffer.length);
  });
}

function lockNow() {
  if (!state.settings.pin || state.settings.pin.length !== 4) return;
  pinBuffer = '';
  updatePinDots();
  document.getElementById('pinMsg').textContent = 'Enter 4-Digit PIN to Unlock';
  document.getElementById('pin-lock-screen').classList.add('open');
}

function pinPress(digit) {
  if (pinBuffer.length >= 4) return;
  pinBuffer += digit;
  updatePinDots();

  if (pinBuffer.length === 4) {
    if (pinBuffer === state.settings.pin) {
      setTimeout(() => {
        document.getElementById('pin-lock-screen').classList.remove('open');
        pinBuffer = '';
        updatePinDots();
      }, 150);
    } else {
      const dotsWrap = document.getElementById('pinDots');
      document.getElementById('pinMsg').textContent = 'Wrong PIN! Try again';
      dotsWrap.classList.remove('shake');
      void dotsWrap.offsetWidth;
      dotsWrap.classList.add('shake');
      setTimeout(() => {
        pinBuffer = '';
        updatePinDots();
      }, 360);
    }
  }
}

function pinClear() {
  pinBuffer = '';
  updatePinDots();
}

function pinBackspace() {
  pinBuffer = pinBuffer.slice(0, -1);
  updatePinDots();
}

function savePinSetting() {
  const val = document.getElementById('setPinInput').value.trim();
  if (!/^\d{4}$/.test(val)) {
    return showToast('Enter exact 4 numbers (0-9)');
  }
  state.settings.pin = val;
  saveData();
  document.getElementById('setPinInput').value = '';
  applySettingsUI();
  showToast('4-Digit PIN Saved!');
}

function removePinSetting() {
  if (!state.settings.pin) return showToast('PIN is already OFF');
  if (!confirm('PIN Lock hatana hai?')) return;
  state.settings.pin = '';
  saveData();
  applySettingsUI();
  showToast('PIN Lock Removed');
}

/* ==================================================
   CALCULATIONS
   ================================================== */
function getWalletBalance(walletId) {
  const w = state.wallets.find((x) => x.id === walletId);
  if (!w) return 0;
  let bal = Number(w.initial) || 0;
  for (const tx of state.transactions) {
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'income' && tx.walletId === walletId) bal += amt;
    if (tx.type === 'expense' && tx.walletId === walletId) bal -= amt;
    if (tx.type === 'transfer') {
      if (tx.walletId === walletId) bal -= amt;
      if (tx.toWalletId === walletId) bal += amt;
    }
  }
  return bal;
}

function getWalletName(id) {
  const w = state.wallets.find((x) => x.id === id);
  return w ? `${w.icon} ${w.name}` : 'Deleted Wallet';
}

/* ==================================================
   RENDERING
   ================================================== */
function renderAll() {
  applySettingsUI();
  renderHeroAndWallets();
  renderMonthlySummary();
  renderTransactions();
  renderWalletsTab();
  renderGoals();
}

function renderHeroAndWallets() {
  let net = 0;
  let inc = 0;
  let exp = 0;

  if (selectedWalletFilter === 'all') {
    document.getElementById('activeWalletLabel').textContent = 'Total Net Balance';
    document.getElementById('heroBadge').textContent = 'ALL WALLETS';
    state.wallets.forEach((w) => { net += getWalletBalance(w.id); });
    state.transactions.forEach((tx) => {
      if (tx.type === 'income') inc += Number(tx.amount);
      if (tx.type === 'expense') exp += Number(tx.amount);
    });
  } else {
    const w = state.wallets.find((x) => x.id === selectedWalletFilter);
    document.getElementById('activeWalletLabel').textContent = w ? `${w.name} Balance` : 'Wallet Balance';
    document.getElementById('heroBadge').textContent = w ? w.name.toUpperCase() : 'WALLET';
    net = getWalletBalance(selectedWalletFilter);
    state.transactions.forEach((tx) => {
      if (tx.walletId === selectedWalletFilter && tx.type === 'income') inc += Number(tx.amount);
      if (tx.walletId === selectedWalletFilter && tx.type === 'expense') exp += Number(tx.amount);
    });
  }

  document.getElementById('totalBalance').textContent = formatINR(net);
  document.getElementById('totalIncome').textContent = formatINR(inc);
  document.getElementById('totalExpense').textContent = formatINR(exp);

  const strip = document.getElementById('homeWalletStrip');
  const allBal = state.wallets.reduce((sum, w) => sum + getWalletBalance(w.id), 0);

  let html = `
    <div class="wallet-chip ${selectedWalletFilter === 'all' ? 'active' : ''}" onclick="selectWalletFilter('all')">
      <div class="w-top"><span>◈</span><span>All Wallets</span></div>
      <div class="w-bal">${formatINR(allBal)}</div>
    </div>
  `;

  state.wallets.forEach((w) => {
    html += `
      <div class="wallet-chip ${selectedWalletFilter === w.id ? 'active' : ''}" onclick="selectWalletFilter('${w.id}')">
        <div class="w-top"><span>${esc(w.icon)}</span><span>${esc(w.name)}</span></div>
        <div class="w-bal">${formatINR(getWalletBalance(w.id))}</div>
      </div>
    `;
  });

  strip.innerHTML = html;
}

function renderMonthlySummary() {
  const now = new Date();
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthName = now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  document.getElementById('monthLabel').textContent = monthName;

  let mInc = 0;
  let mExp = 0;
  state.transactions.forEach((tx) => {
    if (!tx.isoDate || !tx.isoDate.startsWith(ym)) return;
    if (selectedWalletFilter !== 'all' && tx.walletId !== selectedWalletFilter) return;
    if (tx.type === 'income') mInc += Number(tx.amount);
    if (tx.type === 'expense') mExp += Number(tx.amount);
  });

  document.getElementById('monthIncome').textContent = `+${formatINR(mInc)}`;
  document.getElementById('monthExpense').textContent = `-${formatINR(mExp)}`;
}

function selectWalletFilter(id) {
  selectedWalletFilter = id;
  renderHeroAndWallets();
  renderMonthlySummary();
  renderTransactions();
}

function onSearchTx() {
  searchQuery = document.getElementById('txSearch').value.trim().toLowerCase();
  renderTransactions();
}

function setTxFilter(type, el) {
  currentTxFilter = type;
  document.querySelectorAll('.filter-row .filter-pill').forEach((b) => b.classList.remove('active'));
  if (el) el.classList.add('active');
  renderTransactions();
}

function renderTransactions() {
  const list = document.getElementById('txList');
  const filtered = state.transactions.filter((tx) => {
    if (selectedWalletFilter !== 'all') {
      const matchesWallet = tx.walletId === selectedWalletFilter || tx.toWalletId === selectedWalletFilter;
      if (!matchesWallet) return false;
    }
    if (currentTxFilter !== 'all' && tx.type !== currentTxFilter) return false;
    if (searchQuery) {
      const hay = `${tx.category || ''} ${tx.note || ''} ${tx.amount || ''} ${getWalletName(tx.walletId)}`.toLowerCase();
      if (!hay.includes(searchQuery)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    list.innerHTML = `<div class="empty-state">Koi entry nahi mili. Upar <b>+ Income</b> ya <b>- Expense</b> se entry add karen.</div>`;
    return;
  }

  list.innerHTML = filtered.slice(0, 80).map((tx) => {
    const isInc = tx.type === 'income';
    const isTr = tx.type === 'transfer';
    const cls = isInc ? 'text-in' : (isTr ? 'text-gold' : 'text-out');
    const prefix = isInc ? '+' : (isTr ? '⇄ ' : '-');
    const title = isTr
      ? `${getWalletName(tx.walletId)} → ${getWalletName(tx.toWalletId)}`
      : esc(tx.category || (isInc ? 'Income' : 'Expense'));
    const dateTxt = formatDateLabel(tx.isoDate || tx.date);
    const sub = `${isTr ? '' : getWalletName(tx.walletId) + ' • '}${dateTxt}${tx.note ? ' • ' + esc(tx.note) : ''}`;

    return `
      <div class="card-item">
        <div class="tx-left">
          <div class="tx-title">${title}</div>
          <div class="tx-meta">${sub}</div>
        </div>
        <div class="tx-right">
          <strong class="${cls}" style="font-size:14px;">${prefix}${formatINR(tx.amount)}</strong>
          ${!isTr ? `<button class="mini-action-btn" onclick="editTx('${tx.id}')" title="Edit">✎</button>` : ''}
          <button class="mini-action-btn del" onclick="deleteTx('${tx.id}')" title="Delete">🗑</button>
        </div>
      </div>
    `;
  }).join('');
}

function renderWalletsTab() {
  const wrap = document.getElementById('walletListFull');
  wrap.innerHTML = state.wallets.map((w) => {
    const bal = getWalletBalance(w.id);
    const count = state.transactions.filter((t) => t.walletId === w.id || t.toWalletId === w.id).length;
    return `
      <div class="card-item">
        <div class="tx-left">
          <div class="tx-title">${esc(w.icon)} ${esc(w.name)}</div>
          <div class="tx-meta">${count} entries • Opening: ${formatINR(w.initial)}</div>
        </div>
        <div class="tx-right">
          <strong class="text-gold" style="font-size:14px;">${formatINR(bal)}</strong>
          <button class="mini-action-btn" onclick="editWallet('${w.id}')" title="Edit">✎</button>
          ${state.wallets.length > 1 ? `<button class="mini-action-btn del" onclick="deleteWallet('${w.id}')" title="Delete">🗑</button>` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function renderGoals() {
  const wrap = document.getElementById('goalList');
  if (!state.goals.length) {
    wrap.innerHTML = `<div class="empty-state">Abhi koi savings goal nahi hai. Upar <b>+ New Goal</b> par tap karke target set karen.</div>`;
    return;
  }

  wrap.innerHTML = state.goals.map((g) => {
    const pct = Math.min(100, Math.round(((g.saved || 0) / (g.target || 1)) * 100));
    return `
      <div class="goal-card">
        <div class="goal-top">
          <strong>${esc(g.name)}</strong>
          <span class="text-gold" style="font-size:13px; font-weight:700;">${pct}%</span>
        </div>
        <div style="font-size:12px; color:var(--text-muted);">
          Saved: <b style="color:var(--text-main)">${formatINR(g.saved)}</b> / ${formatINR(g.target)}
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${pct}%"></div>
        </div>
        <div class="goal-actions">
          <button class="icon-btn" onclick="openGoalAddModal('${g.id}')">+ Add Money</button>
          <button class="mini-action-btn del" onclick="deleteGoal('${g.id}')" title="Delete">🗑</button>
        </div>
      </div>
    `;
  }).join('');
}

/* ==================================================
   NAVIGATION & MODALS
   ================================================== */
function switchTab(tab) {
  document.querySelectorAll('.tab-view').forEach((v) => v.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach((n) => n.classList.remove('active'));
  document.getElementById(`tab-${tab}`).classList.add('active');
  document.querySelector(`.nav-item[data-tab="${tab}"]`).classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function populateWalletSelect(selectId, includeNone = false) {
  const sel = document.getElementById(selectId);
  let html = includeNone ? `<option value="">Direct Save (Don't deduct from wallet)</option>` : '';
  html += state.wallets
    .map((w) => `<option value="${w.id}">${esc(w.icon)} ${esc(w.name)} (${formatINR(getWalletBalance(w.id))})</option>`)
    .join('');
  sel.innerHTML = html;
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

/* Transactions: Add & Edit */
function openTxModal(type) {
  document.getElementById('txModalTitle').textContent = 'Add Entry';
  document.getElementById('txEditId').value = '';
  populateWalletSelect('txWallet');
  if (selectedWalletFilter !== 'all') {
    document.getElementById('txWallet').value = selectedWalletFilter;
  }
  setModalType(type || 'income');
  document.getElementById('txAmount').value = '';
  document.getElementById('txCategory').value = '';
  document.getElementById('txDate').value = todayISO();
  document.getElementById('txNote').value = '';
  document.getElementById('txModal').classList.add('open');
}

function editTx(id) {
  const tx = state.transactions.find((t) => t.id === id);
  if (!tx) return;
  document.getElementById('txModalTitle').textContent = 'Edit Entry';
  document.getElementById('txEditId').value = tx.id;
  populateWalletSelect('txWallet');
  setModalType(tx.type);
  document.getElementById('txAmount').value = tx.amount;
  document.getElementById('txWallet').value = tx.walletId;
  document.getElementById('txCategory').value = tx.category || '';
  document.getElementById('txDate').value = tx.isoDate || todayISO();
  document.getElementById('txNote').value = tx.note || '';
  document.getElementById('txModal').classList.add('open');
}

function setModalType(type) {
  modalTxType = type;
  document.getElementById('btnTypeIn').className = 'type-btn' + (type === 'income' ? ' active-in' : '');
  document.getElementById('btnTypeOut').className = 'type-btn' + (type === 'expense' ? ' active-out' : '');
}

function saveTransaction() {
  const editId = document.getElementById('txEditId').value;
  const amount = parseFloat(document.getElementById('txAmount').value);
  const walletId = document.getElementById('txWallet').value;
  const category = document.getElementById('txCategory').value.trim();
  const isoDate = document.getElementById('txDate').value || todayISO();
  const note = document.getElementById('txNote').value.trim();

  if (!amount || amount <= 0) return showToast('Sahi amount dalen');

  if (editId) {
    const idx = state.transactions.findIndex((t) => t.id === editId);
    if (idx !== -1) {
      state.transactions[idx] = {
        ...state.transactions[idx],
        type: modalTxType,
        amount,
        walletId,
        category: category || (modalTxType === 'income' ? 'Income' : 'Expense'),
        note,
        isoDate
      };
    }
    showToast('Entry Updated!');
  } else {
    state.transactions.unshift({
      id: 'tx_' + Date.now(),
      type: modalTxType,
      amount,
      walletId,
      category: category || (modalTxType === 'income' ? 'Income' : 'Expense'),
      note,
      isoDate
    });
    showToast('Entry Saved!');
  }

  saveData();
  closeModal('txModal');
  renderAll();
}

function deleteTx(id) {
  if (!confirm('Is entry ko delete karna hai?')) return;
  state.transactions = state.transactions.filter((t) => t.id !== id);
  saveData();
  renderAll();
  showToast('Entry Deleted');
}

/* Transfers */
function openTransferModal() {
  if (state.wallets.length < 2) return showToast('Transfer ke liye kam se kam 2 wallets chahiye');
  populateWalletSelect('trFrom');
  populateWalletSelect('trTo');
  document.getElementById('trTo').selectedIndex = 1;
  document.getElementById('trAmount').value = '';
  document.getElementById('trNote').value = '';
  document.getElementById('transferModal').classList.add('open');
}

function saveTransfer() {
  const from = document.getElementById('trFrom').value;
  const to = document.getElementById('trTo').value;
  const amount = parseFloat(document.getElementById('trAmount').value);
  const note = document.getElementById('trNote').value.trim();

  if (from === to) return showToast('Do alag wallets chunen');
  if (!amount || amount <= 0) return showToast('Sahi amount dalen');

  state.transactions.unshift({
    id: 'tr_' + Date.now(),
    type: 'transfer',
    amount,
    walletId: from,
    toWalletId: to,
    category: 'Transfer',
    note,
    isoDate: todayISO()
  });

  saveData();
  closeModal('transferModal');
  renderAll();
  showToast('Transfer Complete!');
}

/* Wallets: Add & Edit */
function openWalletModal() {
  document.getElementById('walletModalTitle').textContent = 'Create New Wallet';
  document.getElementById('wEditId').value = '';
  document.getElementById('wName').value = '';
  document.getElementById('wIcon').value = '💼';
  document.getElementById('wInit').value = '0';
  document.getElementById('walletModal').classList.add('open');
}

function editWallet(id) {
  const w = state.wallets.find((x) => x.id === id);
  if (!w) return;
  document.getElementById('walletModalTitle').textContent = 'Edit Wallet';
  document.getElementById('wEditId').value = w.id;
  document.getElementById('wName').value = w.name;
  document.getElementById('wIcon').value = w.icon || '💼';
  document.getElementById('wInit').value = w.initial || 0;
  document.getElementById('walletModal').classList.add('open');
}

function saveWallet() {
  const editId = document.getElementById('wEditId').value;
  const name = document.getElementById('wName').value.trim();
  const icon = document.getElementById('wIcon').value.trim() || '💼';
  const initial = parseFloat(document.getElementById('wInit').value) || 0;
  if (!name) return showToast('Wallet ka naam likhen');

  if (editId) {
    const idx = state.wallets.findIndex((w) => w.id === editId);
    if (idx !== -1) {
      state.wallets[idx] = { ...state.wallets[idx], name, icon, initial };
    }
    showToast('Wallet Updated!');
  } else {
    state.wallets.push({ id: 'w_' + Date.now(), name, icon, initial });
    showToast('Wallet Created!');
  }

  saveData();
  closeModal('walletModal');
  renderAll();
}

function deleteWallet(id) {
  if (!confirm('Yeh wallet delete karna hai?')) return;
  state.wallets = state.wallets.filter((w) => w.id !== id);
  if (selectedWalletFilter === id) selectedWalletFilter = 'all';
  saveData();
  renderAll();
  showToast('Wallet Removed');
}

/* Goals */
function openGoalModal() {
  document.getElementById('gName').value = '';
  document.getElementById('gTarget').value = '';
  document.getElementById('goalModal').classList.add('open');
}

function saveGoal() {
  const name = document.getElementById('gName').value.trim();
  const target = parseFloat(document.getElementById('gTarget').value);
  if (!name || !target || target <= 0) return showToast('Goal aur target amount dalen');

  state.goals.push({ id: 'g_' + Date.now(), name, target, saved: 0 });
  saveData();
  closeModal('goalModal');
  renderAll();
  showToast('Goal Created!');
}

function openGoalAddModal(goalId) {
  const g = state.goals.find((x) => x.id === goalId);
  if (!g) return;
  document.getElementById('goalAddId').value = goalId;
  document.getElementById('goalAddTitle').textContent = `Add to: ${g.name}`;
  document.getElementById('goalAddAmount').value = '';
  populateWalletSelect('goalAddWallet', true);
  document.getElementById('goalAddModal').classList.add('open');
}

function confirmAddToGoal() {
  const goalId = document.getElementById('goalAddId').value;
  const amount = parseFloat(document.getElementById('goalAddAmount').value);
  const deductWallet = document.getElementById('goalAddWallet').value;
  if (!amount || amount <= 0) return showToast('Sahi amount dalen');

  const g = state.goals.find((x) => x.id === goalId);
  if (!g) return;
  g.saved = (g.saved || 0) + amount;

  if (deductWallet) {
    state.transactions.unshift({
      id: 'tx_' + Date.now(),
      type: 'expense',
      amount,
      walletId: deductWallet,
      category: `Goal: ${g.name}`,
      note: 'Saved to Goal',
      isoDate: todayISO()
    });
  }

  saveData();
  closeModal('goalAddModal');
  renderAll();
  showToast('Savings Added!');
}

function deleteGoal(id) {
  if (!confirm('Yeh goal delete karna hai?')) return;
  state.goals = state.goals.filter((g) => g.id !== id);
  saveData();
  renderAll();
  showToast('Goal Deleted');
}

/* ==================================================
   CLASSIC 512px PNG ICON EXPORT, CSV & BACKUP
   ================================================== */
function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function downloadClassicIconPNG() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  const bg = ctx.createRadialGradient(256, 180, 20, 256, 256, 380);
  bg.addColorStop(0, '#133329');
  bg.addColorStop(0.55, '#0B1613');
  bg.addColorStop(1, '#050807');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  const gold = ctx.createLinearGradient(80, 80, 430, 430);
  gold.addColorStop(0, '#FCE79C');
  gold.addColorStop(0.45, '#D4AF37');
  gold.addColorStop(1, '#8C6715');

  ctx.strokeStyle = 'rgba(246, 223, 140, 0.48)';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 34, 34, 444, 444, 92);
  ctx.stroke();

  ctx.strokeStyle = gold;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(256, 256, 176, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(246, 223, 140, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(256, 256, 160, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(256, 104);
  ctx.lineTo(268, 118);
  ctx.lineTo(256, 132);
  ctx.lineTo(244, 118);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = gold;
  ctx.font = 'bold 146px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('MB', 256, 294);

  ctx.strokeStyle = gold;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(172, 336);
  ctx.lineTo(340, 336);
  ctx.stroke();

  ctx.fillStyle = '#0B1613';
  ctx.beginPath();
  ctx.arc(256, 336, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const link = document.createElement('a');
  link.download = 'icon-512.png';
  link.href = c.toDataURL('image/png');
  link.click();
  showToast('icon-512.png Downloaded!');
}

function exportCSV() {
  if (!state.transactions.length) return showToast('Export karne ke liye koi entry nahi hai');
  const rows = [['Date', 'Type', 'Wallet', 'To Wallet', 'Category', 'Amount (INR)', 'Note']];
  state.transactions.forEach((tx) => {
    const clean = (v) => `"${String(v || '').replace(/"/g, '""')}"`;
    rows.push([
      clean(tx.isoDate || tx.date),
      clean(tx.type),
      clean(getWalletName(tx.walletId)),
      clean(tx.toWalletId ? getWalletName(tx.toWalletId) : ''),
      clean(tx.category),
      tx.amount,
      clean(tx.note)
    ]);
  });
  const csv = rows.map((r) => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `MyBalance-Report-${todayISO()}.csv`;
  a.click();
  showToast('CSV Report Downloaded!');
}

function exportBackup() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `MyBalance-Backup-${todayISO()}.json`;
  a.click();
  showToast('JSON Backup Downloaded!');
}

function importBackup(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!data.wallets || !data.transactions) throw new Error('Invalid');
      state = {
        settings: { ...DEFAULT_DATA.settings, ...(data.settings || {}) },
        wallets: data.wallets,
        transactions: data.transactions,
        goals: data.goals || []
      };
      saveData();
      renderAll();
      showToast('Backup Restored!');
    } catch {
      showToast('Invalid Backup File');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
}

function resetAllData() {
  if (!confirm('Kya aap sara data clear karke app reset karna chahte hain?')) return;
  state = cloneObj(DEFAULT_DATA);
  saveData();
  selectedWalletFilter = 'all';
  renderAll();
  showToast('App Reset Complete');
}

/* ==================================================
   INIT, BACKDROP CLOSE & SERVICE WORKER
   ================================================== */
window.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.modal-backdrop').forEach((bg) => {
    bg.addEventListener('click', (e) => {
      if (e.target === bg) bg.classList.remove('open');
    });
  });

  renderAll();
  runSplash(() => {
    if (state.settings.pin && state.settings.pin.length === 4) {
      lockNow();
    }
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
});
