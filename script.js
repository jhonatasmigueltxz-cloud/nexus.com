/* nexusvendas.com — Loja Blox Fruits + Painel do Dono (localStorage) */
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const K = { products: 'bf_products_v1', cart: 'bf_cart_v1', orders: 'bf_orders_v1', settings: 'bf_settings_v1', admin: 'bf_admin_v1', session: 'bf_admin_session', accounts: 'bf_accounts_v1' };
const CATS = {
  contas:      { label: 'Conta',              pill: '🎮 Contas',              emoji: '👤' },
  armas:       { label: 'Espada / Arma',      pill: '⚔️ Espadas',             emoji: '⚔️' },
  outros:      { label: 'Outros / Serviço',   pill: '✨ Outros',              emoji: '✨' },
};
const load = (k, fb) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? fb; } catch { return fb; } };
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const money = n => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim());

/* ---------- Pix copia e cola (BR Code / EMV) ---------- */
function pixField(id, value) { return id + String(value.length).padStart(2, '0') + value; }
function pixNorm(s, max) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}
function pixCRC16(str) {
  let crc = 0xFFFF;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
    crc &= 0xFFFF;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}
/* Gera o código Pix copia e cola do pedido. Retorna '' se o dono não configurou a chave. */
function pixPayloadFor(amount, txid) {
  const key = (settings.pix || '').trim();
  if (!key) return '';
  const name = pixNorm(settings.pixName || settings.name || 'BF STORE', 25) || 'BF STORE';
  const city = pixNorm(settings.pixCity || 'SAO PAULO', 15) || 'SAO PAULO';
  const ref = String(txid || 'BFSTORE').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || 'BFSTORE';
  const merchant = pixField('00', 'br.gov.bcb.pix') + pixField('01', key.slice(0, 77));
  let p = pixField('00', '01') + pixField('26', merchant) + pixField('52', '0000') + pixField('53', '986');
  if (Number(amount) > 0) p += pixField('54', Number(amount).toFixed(2));
  p += pixField('58', 'BR') + pixField('59', name) + pixField('60', city) + pixField('62', pixField('05', ref)) + '6304';
  return p + pixCRC16(p);
}
function qrImgHTML(data, size = 220) {
  if (!data) return '';
  return `<div style="text-align:center;margin:.6rem 0"><img src="https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&data=${encodeURIComponent(data)}" alt="QR Code Pix" style="width:190px;height:190px;border-radius:12px;background:#fff;padding:8px" loading="lazy" onerror="this.closest('div').remove()"></div>`;
}
async function copyText(txt, label = 'Código Pix copiado! Cole no app do seu banco.') {
  try { await navigator.clipboard.writeText(txt); }
  catch {
    const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta);
    ta.select(); try { document.execCommand('copy'); } catch { /* sem clipboard */ } ta.remove();
  }
  toast('✅ ' + label);
}

/* ---------- Dados iniciais ---------- */
const SEED = [
  { id: uid() + '1', category: 'contas', name: 'Conta Full Lv. 2550 — Buddha V2', description: 'Conta pronta para tudo: raça V4, Godhuman, espadas completas e muito bounty. Ideal para Sea 3 e raid.', details: ['Lv. 2550', 'Buddha V2 desperta', 'Godhuman', '30M Bounty', 'Full Gear'], price: 89.90, oldPrice: 139.90, stock: 3, emoji: '🍎', theme: 'red', badge: 'Mais vendida', image: '', active: true },
  { id: uid() + '2', category: 'contas', name: 'Conta Gear 5 — Lv. 2700', description: 'Conta focada em Gear 5 com Dough V2, Cursed Dual Katana e itens raros já farmados.', details: ['Lv. 2700', 'Gear 5', 'CDK', '25M Bounty', 'True Triple Katana'], price: 129.90, oldPrice: 189.90, stock: 2, emoji: '☁️', theme: 'purple', badge: 'Premium', image: '', active: true },
  { id: uid() + '3', category: 'contas', name: 'Conta Iniciante Lv. 1500', description: 'Perfeita para começar na frente: já no Sea 2, com fruta boa e dinheiro para começar.', details: ['Lv. 1500', 'Sea 2', 'Fruta Dough', '2M Bounty'], price: 39.90, oldPrice: 59.90, stock: 5, emoji: '⛵', theme: 'blue', badge: '', image: '', active: true },
  { id: uid() + '7', category: 'armas', name: 'Soul Guitar + CDK (Combo)', description: 'Combo completo: Soul Guitar e Cursed Dual Katana já com sua conta. Entrega via farm/trade conforme o caso.', details: ['Soul Guitar', 'Cursed Dual Katana', 'Mastery alta'], price: 79.90, oldPrice: 119.90, stock: 2, emoji: '🎸', theme: 'purple', badge: 'Combo', image: '', active: true },
  { id: uid() + '8', category: 'armas', name: 'True Triple Katana', description: 'True Triple Katana entregue na sua conta, com mastery farmada.', details: ['Mastery 600+', 'Entrega na conta'], price: 54.90, oldPrice: 74.90, stock: 3, emoji: '⚔️', theme: 'blue', badge: '', image: '', active: true },
  { id: uid() + '13', category: 'outros', name: 'Serviço: Up de Level (100 níveis)', description: 'Subimos 100 níveis na sua conta com farm seguro e acompanhamento por prints no seu e-mail.', details: ['100 níveis', 'Printes de progresso', 'Prazo combinado'], price: 29.90, oldPrice: 49.90, stock: 5, emoji: '📈', theme: 'green', badge: 'Serviço', image: '', active: true },
  { id: uid() + '14', category: 'outros', name: 'Serviço: Farm Godhuman completo', description: 'Farm completo da Godhuman (matéria + bosses) feito por nós na sua conta.', details: ['Godhuman garantida', 'Acompanhe o progresso'], price: 59.90, oldPrice: 89.90, stock: 3, emoji: '🥋', theme: 'gold', badge: 'Serviço', image: '', active: true },
];
if (!localStorage.getItem(K.products)) save(K.products, SEED);
let products = load(K.products, []);
let cart = load(K.cart, []);            // [{id, qty}]
let orders = load(K.orders, []);        // [{id, items, total, customer, status, createdAt}]
let accounts = load(K.accounts, []);    // [{id, nick, password, email, level, productId, notes, status, createdAt}] — cofre do dono
const DISCORD_DEFAULT_URL = 'https://discord.com/users/1391081086498508870';
let settings = Object.assign({ name: 'nexusvendas.com', whatsapp: '', supportEmail: '', discordSupport: DISCORD_DEFAULT_URL, pixServerUrl: '', pix: '', pixName: '', pixCity: '', aiEndpoint: '', aiApiKey: '', aiName: 'Miguel', couponCode: '', couponPct: 0, announce: '' }, load(K.settings, {}));
let appliedCoupon = load('bf_coupon_v1', null); // {code} aplicado pelo cliente neste navegador
/* Chave Pix do dono (migração única: preenche só se ainda não houver chave salva) */
if (!settings._pixV1) {
  if (!(settings.pix || '').trim()) settings.pix = 'polinatadigital@gmail.com';
  if (!(settings.pixName || '').trim()) settings.pixName = 'POLINATA DIGITAL';
  settings._pixV1 = 1;
  save(K.settings, settings);
}

const filter = { cat: 'todos', query: '', sort: 'featured' };
const byId = id => products.find(p => p.id === id);
/* Migração única: a loja passou a vender só contas, espadas e serviços */
if (!settings._catsV1) {
  const removedCats = ['frutas', 'gamepasses', 'robux'];
  const before = products.length;
  products = products.filter(p => !removedCats.includes(p.category));
  cart = cart.filter(c => byId(c.id));
  if (products.length !== before) { save(K.products, products); save(K.cart, cart); }
  settings._catsV1 = 1;
  save(K.settings, settings);
}
/* Migração única: contato pelo WhatsApp/Discord virou e-mail */
if (!settings._emailV1) {
  if (!(settings.supportEmail || '').trim() && (settings.whatsapp || '').includes('@')) settings.supportEmail = settings.whatsapp.trim();
  settings._emailV1 = 1;
  save(K.settings, settings);
}
/* Migração única: o atendente passou a se chamar Miguel */
if (!settings._nameV1) {
  if ((settings.aiName || '').trim().toLowerCase() === 'lucas') settings.aiName = 'Miguel';
  settings._nameV1 = 1;
  save(K.settings, settings);
}
/* Migração única: o nome da loja passou a ser nexusvendas.com */
if (!settings._storeNameV1) {
  if ((settings.name || '').trim() === 'BF Store') settings.name = 'nexusvendas.com';
  settings._storeNameV1 = 1;
  save(K.settings, settings);
}
/* Migração única: a loja passou a se chamar nexusvendas.com */
if (!settings._storeNameV2) {
  const curName = (settings.name || '').trim();
  if (curName === 'Nexus Store' || curName === 'BF Store') settings.name = 'nexusvendas.com';
  settings._storeNameV2 = 1;
  save(K.settings, settings);
}
/* Migração única: estoque das compras pendentes antigas voltava a valer até a confirmação */
if (!settings._stockV1) {
  let changed = false;
  orders.forEach(o => {
    if (o.status === 'pendente' && o._stockBaixado === undefined) {
      o.items.forEach(it => { const p = byId(it.id); if (p) p.stock += it.qty; });
      o._stockBaixado = false;
      changed = true;
    }
  });
  if (changed) { save(K.products, products); save(K.orders, orders); }
  settings._stockV1 = 1;
  save(K.settings, settings);
}
const isLogged = () => sessionStorage.getItem(K.session) === '1' && !!localStorage.getItem(K.admin);

/* ---------- Toast ---------- */
let toastTimer;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3200); }

/* ---------- Configurações da loja ---------- */
function applySettings() {
  const sn = (settings.name || 'nexusvendas.com').trim() || 'nexusvendas.com';
  const snParts = sn.split(' ');
  const dotCom = sn.match(/^(.*?)(\.com)$/i);
  $('#storeNameLogo').innerHTML = dotCom ? `${esc(dotCom[1])}<em>${esc(dotCom[2])}</em>` : (snParts.length > 1 ? `${esc(snParts.slice(0, -1).join(' '))} <em>${esc(snParts[snParts.length - 1])}</em>` : esc(sn));
  $('#storeNameFooter').textContent = settings.name || 'nexusvendas.com';
  document.title = `${settings.name || 'nexusvendas.com'} — Contas e Itens Blox Fruits`;
  if ((settings.announce || '').trim()) $('#announceBar').textContent = settings.announce;
  const nm = (settings.aiName || 'Miguel').trim() || 'Miguel';
  const av = $('#aiAvatar'); if (av) av.textContent = nm.charAt(0).toUpperCase();
  const bn = $('#aiBotName'); if (bn) bn.textContent = `${nm} • Assistente IA`;
  const fb = $('#aiFabLabel'); if (fb) fb.textContent = `Falar com ${nm.split(' ')[0]}`;
  const discordUrl = (settings.discordSupport || '').trim() || DISCORD_DEFAULT_URL;
  $$('[data-discord-link]').forEach(a => { a.href = discordUrl; });
}

/* ---------- Loja: categorias e produtos ---------- */
const GAME_TILE_INFO = {
  contas: { theme: 'red', title: 'Contas Blox Fruits', tag: '100% TESTADAS' },
  armas: { theme: 'blue', title: 'Espadas Lendárias', tag: 'CDK • TTK • SOUL GUITAR' },
  outros: { theme: 'pink', title: 'Serviços', tag: 'UP DE LEVEL E FARM' },
};
function renderGameTiles() {
  const el = $('#gameTiles'); if (!el) return;
  el.innerHTML = Object.entries(CATS).map(([k, v]) => {
    const n = products.filter(p => p.active && p.category === k).length;
    const t = GAME_TILE_INFO[k];
    return `<button class="game-tile" data-catlink="${k}"><span class="game-tile-media theme-${t.theme}">${v.emoji}</span><span class="game-tile-body"><strong>${t.title}</strong><small>${t.tag}</small><span>⚡ ${n ? 'CONFERIR PRODUTOS' : 'EM BREVE'}</span></span></button>`;
  }).join('');
}
function renderCats() {
  const counts = {};
  products.filter(p => p.active).forEach(p => counts[p.category] = (counts[p.category] || 0) + 1);
  const items = [['todos', '🛍️ Todos'], ...Object.entries(CATS).map(([k, v]) => [k, v.pill])];
  $('#catPills').innerHTML = items.map(([k, label]) =>
    `<button class="cat-pill ${filter.cat === k ? 'active' : ''}" data-cat="${k}">${label} <small>(${k === 'todos' ? products.filter(p => p.active).length : (counts[k] || 0)})</small></button>`).join('');
  const names = { todos: ['Catálogo', 'Todos os produtos disponíveis no momento.'] };
  if (CATS[filter.cat]) names[filter.cat] = [CATS[filter.cat].pill, `Produtos de ${CATS[filter.cat].label.toLowerCase()} selecionados à mão.`];
  $('#catalogTitle').textContent = (names[filter.cat] || names.todos)[0];
  $('#catalogSub').textContent = (names[filter.cat] || names.todos)[1];
  renderGameTiles();
}

function discount(p) { return p.oldPrice > p.price && p.price > 0 ? Math.round((1 - p.price / p.oldPrice) * 100) : 0; }
function mediaHTML(p, big = false) {
  if (p.image) return `<img src="${esc(p.image)}" alt="${esc(p.name)}" onerror="this.remove()">`;
  return esc(p.emoji || CATS[p.category]?.emoji || '🍎');
}
function filtered() {
  let list = products.filter(p => p.active);
  if (filter.cat !== 'todos') list = list.filter(p => p.category === filter.cat);
  const q = filter.query.toLowerCase().trim();
  if (q) list = list.filter(p => (p.name + ' ' + p.description + ' ' + (p.details || []).join(' ')).toLowerCase().includes(q));
  if (filter.sort === 'price-asc') list.sort((a, b) => a.price - b.price);
  else if (filter.sort === 'price-desc') list.sort((a, b) => b.price - a.price);
  else if (filter.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
  return list;
}
function renderProducts() {
  const list = filtered();
  $('#statProducts').textContent = products.filter(p => p.active).length;
  $('#emptyState').hidden = list.length > 0;
  $('#productGrid').innerHTML = list.map(p => {
    const d = discount(p), out = p.stock <= 0;
    const stockLabel = out ? 'Esgotado' : p.stock <= 2 ? `⚠️ Últimas ${p.stock}` : `${p.stock} disponíveis`;
    return `<article class="pcard">
      <div class="pcard-media theme-${esc(p.theme || 'red')}">${mediaHTML(p)}
        <div class="pcard-badges"><span>${d >= 40 ? '<span class="pbadge hot">🔥 Oferta</span>' : p.badge ? `<span class="pbadge">${esc(p.badge)}</span>` : ''}</span>${d ? `<span class="pbadge off">-${d}%</span>` : ''}</div>
      </div>
      <div class="pcard-body">
        <span class="pcard-cat">${CATS[p.category]?.pill || p.category}</span>
        <h3>${esc(p.name)}</h3>
        <p class="desc">${esc(p.description || '')}</p>
        <div class="meta">${(p.details || []).slice(0, 3).map(x => `<span class="chip">${esc(x)}</span>`).join('')}</div>
        <div class="price-row">${p.oldPrice > p.price ? `<span class="price-old">${money(p.oldPrice)}</span>` : ''}<span class="price">${money(p.price)}</span><span class="stock ${out ? 'out' : p.stock <= 2 ? 'low' : ''}">${stockLabel}</span></div>
        <div class="bx-badges"><span class="bx-badge flash">⚡ Entrega Flash</span><span class="bx-badge pix">💚 PIX — aprovação imediata</span></div>
        <button class="btn-primary bx-buy" data-buy-now="${p.id}" ${out ? 'disabled' : ''}>${out ? 'Esgotado' : '⚡ Comprar agora'}</button>
        <div class="card-actions">
          <button class="btn-outline" data-add-id="${p.id}" ${out ? 'disabled' : ''}>🛒 Ao carrinho</button>
          <button class="btn-view" data-view-id="${p.id}">Ver detalhes</button>
        </div>
      </div></article>`;
  }).join('');
}

/* ---------- Modal de detalhes ---------- */
function openProduct(id) {
  const p = byId(id); if (!p) return;
  const d = discount(p), out = p.stock <= 0;
  $('#productModalBody').innerHTML = `
    <div class="media theme-${esc(p.theme || 'red')}">${mediaHTML(p, true)}</div>
    <span class="pcard-cat">${CATS[p.category]?.pill || p.category}</span>
    <h2 style="margin:.3rem 0">${esc(p.name)}</h2>
    <p class="muted">${esc(p.description || '')}</p>
    ${(p.details || []).length ? `<ul>${p.details.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    <div class="price-row">${p.oldPrice > p.price ? `<span class="price-old">${money(p.oldPrice)}</span>` : ''}<span class="price">${money(p.price)}</span><span class="stock ${out ? 'out' : ''}">${out ? 'Esgotado' : `${p.stock} em estoque`}</span></div>
    <button class="btn-primary full" style="margin-top:1rem" data-buy-now="${p.id}" ${out ? 'disabled' : ''}>${out ? 'Produto esgotado' : '⚡ Comprar agora'}</button>
    <button class="btn-outline full" style="margin-top:.6rem" data-add-id="${p.id}" ${out ? 'disabled' : ''}>🛒 Adicionar ao carrinho</button>
    <p class="fine center">⚡ Entrega automática (nick e senha na tela) após o pagamento via Pix.</p>`;
  $('#productModal').hidden = false;
}

/* ---------- Carrinho ---------- */
function cartDetailed() { return cart.map(c => ({ ...c, product: byId(c.id) })).filter(c => c.product); }
function cartSubtotal() { return cartDetailed().reduce((s, c) => s + c.product.price * c.qty, 0); }
function couponDiscount() {
  const code = (settings.couponCode || '').trim().toUpperCase();
  const pct = Math.min(90, Math.max(0, Number(settings.couponPct) || 0));
  if (!code || !pct || !appliedCoupon || (appliedCoupon.code || '').toUpperCase() !== code) return 0;
  return Math.round(cartSubtotal() * pct) / 100;
}
function cartTotal() { return Math.round((cartSubtotal() - couponDiscount()) * 100) / 100; }
function renderCart() {
  const items = cartDetailed();
  $('#cartCount').textContent = items.reduce((s, c) => s + c.qty, 0);
  const disc = couponDiscount();
  $('#cartTotal').textContent = money(cartTotal());
  const subRow = $('#cartSubtotalRow'), discRow = $('#cartDiscountRow');
  if (subRow) { subRow.hidden = !disc; $('#cartSubtotal').textContent = money(cartSubtotal()); }
  if (discRow) { discRow.hidden = !disc; if (disc) $('#cartDiscount').textContent = '-' + money(disc); }
  $('#cartItems').innerHTML = items.length ? items.map(c => `
    <div class="cart-line">
      <div class="ico">${c.product.image ? `<img src="${esc(c.product.image)}" alt="">` : esc(c.product.emoji || '🍎')}</div>
      <div style="flex:1"><h4>${esc(c.product.name)}</h4><small>${money(c.product.price)} × ${c.qty} = <strong>${money(c.product.price * c.qty)}</strong></small>
        <div class="qty" style="margin-top:.35rem">
          <button data-qty="-1" data-id="${c.product.id}">−</button><span>${c.qty}</span><button data-qty="1" data-id="${c.product.id}">+</button>
        </div></div>
      <button class="remove-btn" data-remove-id="${c.product.id}" title="Remover">🗑️</button>
    </div>`).join('')
    : `<div class="empty" style="padding:2rem 1rem"><div class="empty-ico">🛒</div><h3>Carrinho vazio</h3><p class="muted">Adicione contas ou itens do catálogo.</p></div>`;
}
function addToCart(id) {
  const p = byId(id); if (!p || p.stock <= 0) return;
  const line = cart.find(c => c.id === id);
  const cur = line ? line.qty : 0;
  if (cur >= p.stock) return toast('Estoque máximo atingido para este produto.');
  if (line) line.qty++; else cart.push({ id, qty: 1 });
  save(K.cart, cart); renderCart(); toast(`✅ "${p.name}" adicionado ao carrinho!`);
  aiOnCartAdd(p);
}
function removeFromCart(id) {
  cart = cart.filter(c => c.id !== id);
  save(K.cart, cart); renderCart();
}
function buyNow(id) {
  const p = byId(id); if (!p || p.stock <= 0) return;
  cart = [{ id, qty: 1 }];
  save(K.cart, cart); renderCart();
  $('#productModal').hidden = true;
  openCheckout();
}
function setQty(id, delta) {
  const line = cart.find(c => c.id === id); if (!line) return;
  const p = byId(id);
  line.qty += delta;
  if (line.qty <= 0) cart = cart.filter(c => c.id !== id);
  else if (p && line.qty > p.stock) { line.qty = p.stock; toast('Estoque máximo atingido.'); }
  save(K.cart, cart); renderCart();
}
function openCart(open) { $('#cartDrawer').hidden = !open; $('#overlay').hidden = !open; }

/* ---------- Pedidos (usado pelo checkout e pelo atendente no chat) ---------- */
function orderContaQty(o) {
  return (o.items || []).reduce((s, it) => {
    const p = byId(it.id);
    const isConta = p ? p.category === 'contas' : /conta/i.test(it.name || '');
    return s + (isConta ? it.qty : 0);
  }, 0);
}
function orderAssignedAccounts(o) { return accounts.filter(a => a.assignedOrderId === o.id); }
/* Atribui contas do cofre às compras de contas (vinculadas ao produto primeiro). Retorna quantas atribuiu. */
function assignAccountsForOrder(order) {
  let assigned = 0, totalConta = 0;
  const already = orderAssignedAccounts(order).length;
  order.items.forEach(it => {
    const p = byId(it.id);
    const isConta = p ? p.category === 'contas' : /conta/i.test(it.name || '');
    if (!isConta) return;
    totalConta += it.qty;
    const need = Math.max(0, totalConta - already - assigned);
    if (!need) return;
    const pool = accounts.filter(a => a.status === 'disponivel' && !a.assignedOrderId);
    const ordered = [...pool.filter(a => a.productId === it.id), ...pool.filter(a => a.productId !== it.id)];
    ordered.slice(0, need).forEach(a => { a.assignedOrderId = order.id; assigned++; });
  });
  if (assigned) save(K.accounts, accounts);
  return assigned;
}
function createOrder(customer) {
  const order = {
    id: 'BF-' + uid().toUpperCase().slice(0, 6), createdAt: new Date().toISOString(), status: 'pendente',
    items: cartDetailed().map(c => ({ id: c.product.id, name: c.product.name, emoji: c.product.emoji, price: c.product.price, qty: c.qty })),
    total: cartTotal(), customer, _stockBaixado: false
  };
  orders.unshift(order); save(K.orders, orders);
  // Estoque NÃO baixa aqui: só na confirmação do pagamento (confirmPaid). Criar a compra apenas reserva a conta.
  assignAccountsForOrder(order); // reserva a(s) conta(s) do cofre pra este pedido (sem baixar estoque ainda)
  appliedCoupon = null; localStorage.removeItem('bf_coupon_v1'); // cupom é de uso único por compra
  cart = []; save(K.cart, cart); renderCart(); renderCats(); renderProducts();
  return order;
}
/* Entrega automática estilo loja digital: confirmou o Pix, entrega na hora */
function notifyOwnerPaid(o) {
  try {
    if (!isLogged() || !('Notification' in window) || Notification.permission !== 'granted') return;
    new Notification('💚 Pagamento detectado — nexusvendas.com', { body: `Compra ${o.id} paga (${money(o.total)}). Entrega automática liberada.`, tag: 'nexus-paid-' + o.id });
  } catch { /* notificação indisponível */ }
}
function confirmPaid(orderId) {
  const o = orders.find(x => x.id === orderId);
  if (!o) return null;
  if (o.status !== 'entregue') {
    o.status = 'entregue';
    o.paidAt = new Date().toISOString();
    accounts.forEach(a => { if (a.assignedOrderId === o.id) a.status = 'vendida'; });
    // Estoque só acaba AGORA, com o pagamento confirmado (uma única vez por compra)
    if (!o._stockBaixado) {
      o.items.forEach(it => { const p = byId(it.id); if (p) p.stock = Math.max(0, p.stock - it.qty); });
      o._stockBaixado = true;
      save(K.products, products);
    }
    save(K.orders, orders); save(K.accounts, accounts);
    renderCats(); renderProducts(); renderReviews();
    notifyOwnerPaid(o);
  }
  return o;
}
function aiRateHTML(o) {
  if (o.status !== 'entregue') return '';
  if (o.rating) return `<p class="fine">Sua avaliação: <span style="color:var(--gold)">${'★'.repeat(o.rating)}${'☆'.repeat(5 - o.rating)}</span> Obrigado pela confiança 💚</p>`;
  return `<div class="rate-row"><strong>⭐ Avalie sua compra:</strong><span class="stars">${[1, 2, 3, 4, 5].map(n => `<button data-rate="${n}" data-rate-order="${o.id}" title="${n} estrela(s)">★</button>`).join('')}</span><input id="reviewText-${o.id}" placeholder="Conta como foi (opcional)" maxlength="120" /></div>`;
}
function maskName(name) {
  const n = String(name || 'Cliente').trim();
  if (n.length <= 2) return (n[0] || '?') + '***';
  return n[0] + '*'.repeat(Math.min(10, n.length)) + n[n.length - 1];
}
function renderReviews() {
  const grid = $('#reviewGrid'); if (!grid) return;
  const revs = orders.filter(o => o.rating);
  const empty = $('#reviewEmpty'); if (empty) empty.hidden = revs.length > 0;
  const cnt = $('#reviewCount');
  if (cnt) cnt.textContent = revs.length ? `${revs.length} avaliação(ões) de compras entregues aqui do site ⚡` : 'Avaliações de compras entregues automaticamente aqui do site.';
  grid.innerHTML = revs.slice(0, 9).map(o => `<article class="review-card"><span class="stars-txt">${'★'.repeat(o.rating)}${'☆'.repeat(5 - o.rating)}</span><blockquote>“${esc(o.reviewText || 'Entrega automática, nick e senha na hora ⚡')}”</blockquote><small>${esc(maskName(o.customer && o.customer.name))} • ${o.items.map(i => esc(i.name)).join(', ')}</small></article>`).join('');
}
function openMyOrders() {
  const body = $('#myOrdersBody'); if (!body) return;
  checkPendingsViaServer();
  if (!orders.length) {
    body.innerHTML = `<h2>📦 Minhas Compras</h2><div class="empty" style="margin-top:1rem"><div class="empty-ico">🛒</div><h3>Nenhuma compra por aqui ainda</h3><p class="muted">Quando você comprar, o nick e a senha ficam guardados aqui pra sempre.</p></div>`;
  } else {
    body.innerHTML = `<h2>📦 Minhas Compras</h2><p class="muted">Suas entregas ficam salvas aqui — nick e senha sempre disponíveis.</p>` + orders.map(o => {
      const st = o.status === 'entregue' ? '<span class="status entregue">⚡ Entregue</span>' : o.status === 'cancelado' ? '<span class="status cancelado">Cancelada</span>' : '<span class="status pendente">Aguardando Pix</span>';
      return `<div class="order"><div class="order-head"><strong>${esc(o.id)}</strong>${st}<small class="muted">${new Date(o.createdAt).toLocaleDateString('pt-BR')}</small></div><p style="margin:.5rem 0">${o.items.map(i => `${esc(i.emoji || '')} ${esc(i.name)} ×${i.qty}`).join('<br>')}</p><strong>Total: ${money(o.total)}</strong>${o.status === 'entregue' ? `<div class="delivery-box"><strong>🔑 Sua entrega:</strong>${deliveryCredsHTML(o)}</div>${aiRateHTML(o)}` : o.status !== 'cancelado' ? `<p class="fine">⏳ Aguardando o Pix cair — a entrega libera <strong>sozinha</strong> aqui assim que detectar ⚡</p>` : ''}</div>`;
    }).join('');
  }
  $('#myOrdersModal').hidden = false;
}
function deliveryCredsHTML(o) {
  const assigned = orderAssignedAccounts(o);
  if (assigned.length) return assigned.map(a => `<pre class="delivery-pre">nick: ${esc(a.nick)}
senha: ${esc(a.password)}</pre><div class="ai-actions" style="margin:.4rem 0 .8rem"><button class="ai-act pix" data-copy-text="${esc(`nick: ${a.nick}\nsenha: ${a.password}`)}" data-copy-label="Nick e senha copiados!">📋 Copiar nick e senha</button></div>`).join('');
  if (orderContaQty(o) > 0) return `<p class="muted">⏳ Pagamento registrado! Assim que o dono liberar a conta deste pedido no cofre, ela aparece aqui. Se demorar, chama o suporte com o código <strong>${esc(o.id)}</strong>.</p>`;
  return `<p class="muted">✅ Item reservado pra você! Mostre o código <strong>${esc(o.id)}</strong> pro suporte${settings.supportEmail ? ' por e-mail' : ''} pra receber a entrega no jogo.</p>`;
}
function deliverySuccessHTML(o) {
  const assigned = orderAssignedAccounts(o);
  return `<div class="success-ico">⚡</div><h2 class="center">Entrega automática concluída!</h2>
    <p class="muted center">Pagamento de <strong>${money(o.total)}</strong> confirmado. ${assigned.length ? 'Sua conta chegou — copia aí e troca a senha assim que entrar 🔒' : 'Obrigado pela compra!'}</p>
    <div class="order-box"><strong>🔑 Sua entrega:</strong><br>${deliveryCredsHTML(o)}</div>
    ${aiRateHTML(o)}
    <button class="btn-primary full" data-close="checkoutModal">Continuar comprando</button>`;
}
const pixPollers = {};
function pixBase() { return (settings.pixServerUrl || '').trim().replace(/\/+$/, ''); }
async function createServerPix(order) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(pixBase() + '/api/pix/create', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal,
      body: JSON.stringify({ txid: order.id, amount: order.total, payerEmail: order.customer?.contact || '' })
    });
    clearTimeout(timer);
    if (!res.ok) {
      let detail = '';
      try { detail = (await res.json()).error || ''; } catch { /* corpo não-JSON */ }
      const err = new Error(detail || ('HTTP ' + res.status)); err.code = detail; throw err;
    }
    return await res.json();
  } catch (e) { clearTimeout(timer); throw e; }
}
function startPixPolling(order, onApproved) {
  if (pixPollers[order.id]) return pixPollers[order.id];
  let tries = 0;
  const iv = setInterval(async () => {
    tries++;
    const cur = orders.find(x => x.id === order.id);
    if (!cur || cur.status === 'entregue') { clearInterval(iv); delete pixPollers[order.id]; return; }
    try {
      const data = await (await fetch(pixBase() + `/api/pix/status?txid=${encodeURIComponent(order.id)}`)).json();
      if (data.status === 'approved') {
        clearInterval(iv); delete pixPollers[order.id];
        const o = confirmPaid(order.id);
        if (o) onApproved(o);
      } else if (data.status === 'rejected' || data.status === 'cancelled') {
        clearInterval(iv); delete pixPollers[order.id];
        toast('❌ Pagamento recusado/cancelado no Pix.');
      }
    } catch { /* tenta de novo no próximo ciclo */ }
    if (tries > 240) { clearInterval(iv); delete pixPollers[order.id]; }
  }, 3000);
  pixPollers[order.id] = iv;
  return iv;
}
async function checkPendingsViaServer() {
  for (const o of orders.filter(x => x.status === 'pendente')) {
    try {
      const d = await (await fetch(pixBase() + `/api/pix/status?txid=${encodeURIComponent(o.id)}`)).json();
      if (d.status === 'approved' && confirmPaid(o.id)) {
        renderAdmin();
        if (!$('#myOrdersModal').hidden) openMyOrders();
        toast('⚡ Pagamento detectado — entrega liberada!');
      }
    } catch { /* sem servidor/sem pagamento: segue o fluxo manual */ }
  }
}
function showDelivery(o) {
  $('#checkoutBody').innerHTML = deliverySuccessHTML(o);
  $('#checkoutModal').hidden = false;
  renderAdmin();
  toast('⚡ Pagamento detectado — entrega concluída!');
}
async function initServerPix(order) {
  try {
    const data = await createServerPix(order);
    if (!data || !data.qrCode) return false;
    const box = $('#serverPixBox');
    if (box) {
      box.innerHTML = `<div class="order-box"><strong>💚 Paga com Pix (detecção automática):</strong>${data.qrBase64 ? `<div style="text-align:center;margin:.6rem 0"><img src="data:image/png;base64,${data.qrBase64}" alt="QR Code Pix" style="width:190px;height:190px;border-radius:12px;background:#fff;padding:8px"></div>` : qrImgHTML(data.qrCode)}<p class="fine" style="word-break:break-all"><code>${esc(data.qrCode)}</code></p><button class="btn-primary full" data-copy-text="${esc(data.qrCode)}">📋 Copiar código Pix — ${money(order.total)}</button><p class="fine">⏳ Aguardando o Pix cair... assim que for detectado, sua entrega libera <strong>sozinha</strong> aqui ⚡</p></div>`;
      const local = $('#localPixBox'); if (local) local.remove();
    }
    startPixPolling(order, o => {
      if (!$('#checkoutModal').hidden) showDelivery(o);
      else { renderAdmin(); aiBotSay(`⚡💚 <strong>Pagamento detectado!</strong> Sua entrega chegou:<br>${deliveryCredsHTML(o)}<p class="fine">Troca a senha assim que entrar, tá?</p>`); }
    });
    return true;
  } catch (e) {
    const box = $('#serverPixBox');
    if (box) box.innerHTML = `<div class="order-box"><strong>⚠️ Detecção automática indisponível</strong><p class="fine">O servidor de pagamento não respondeu ou está sem token do Mercado Pago${e && e.code ? ` (<code>${esc(e.code)}</code>)` : ''}. Usa o código Pix acima — assim que o pagamento for detectado, a entrega libera sozinha. Pra ativar a detecção: rode o <code>server.py</code> com <code>MP_ACCESS_TOKEN</code> (real) ou <code>PIX_SIMULATE=1</code> (teste local).</p></div>`;
    return false;
  }
}
async function initServerPixChat(order) {
  try {
    const data = await createServerPix(order);
    if (!data || !data.qrCode) return;
    aiBotSay(`💚 Pix gerado com <strong>detecção automática</strong> — escaneie o QR:<br>${data.qrBase64 ? `<div style="text-align:center;margin:.5rem 0"><img src="data:image/png;base64,${data.qrBase64}" alt="QR Code Pix" style="width:180px;height:180px;border-radius:12px;background:#fff;padding:8px"></div>` : qrImgHTML(data.qrCode, 200)}<code>${esc(data.qrCode)}</code><div class="ai-actions"><button class="ai-act pix" data-copy-text="${esc(data.qrCode)}">📋 Copiar código Pix</button></div><p class="fine">Pagou? Não precisa tocar em nada — assim que o Pix for detectado, libero seu nick e senha aqui na hora ⚡</p>`);
    startPixPolling(order, o => { aiBotSay(`⚡💚 <strong>Pagamento detectado!</strong> Sua entrega chegou:<br>${deliveryCredsHTML(o)}<p class="fine">Troca a senha assim que entrar, tá? Qualquer problema, me chama aqui.</p>`); });
  } catch {
    if (!aiState.pixWarned) {
      aiState.pixWarned = true;
      aiBotSay('⚠️ A <strong>detecção automática de Pix</strong> está offline/sem token neste servidor — usa o código acima: assim que o pagamento for detectado, libero na hora. (Pra ativar: rode o <code>server.py</code> com <code>MP_ACCESS_TOKEN</code> ou <code>PIX_SIMULATE=1</code>.)');
    }
  }
}
function aiSupportLink(order, label = '✉️ Suporte por e-mail') {
  if (!order) return '';
  const mail = (settings.supportEmail || '').trim();
  const discord = (settings.discordSupport || '').trim() || DISCORD_DEFAULT_URL;
  const btns = [];
  if (mail) {
    const subject = encodeURIComponent(`Compra ${order.id} — ${settings.name || 'loja'}`);
    const body = encodeURIComponent(`Olá! Sou ${order.customer?.name || ''} — compra ${order.id} (${money(order.total)}). Preciso de ajuda:`);
    btns.push(`<a class="ai-act" href="mailto:${esc(mail)}?subject=${subject}&body=${body}">${label}</a>`);
  }
  btns.push(`<a class="ai-act secondary" href="${esc(discord)}" target="_blank" rel="noopener" data-discord-link>💬 Suporte no Discord</a>`);
  return `<div class="ai-actions">${btns.join('')}</div>`;
}

/* ---------- Checkout ---------- */
function openCheckout() {
  if (!cartDetailed().length) return toast('Seu carrinho está vazio.');
  openCart(false);
  const items = cartDetailed();
  $('#checkoutBody').innerHTML = `
    <h2>Finalizar compra</h2><p class="muted">Preencha seus dados. A compra fica registrada e a entrega é automática após o Pix.</p>
    <div class="order-box">${items.map(c => `<div class="row-between"><span>${esc(c.product.emoji || '')} ${esc(c.product.name)} <small class="muted">× ${c.qty}</small></span><strong>${money(c.product.price * c.qty)}</strong></div>`).join('')}
    ${couponDiscount() > 0 ? `<div class="row-between"><span>Subtotal</span><span>${money(cartSubtotal())}</span></div><div class="row-between"><span>🎟️ Cupom (${esc(appliedCoupon.code)})</span><strong style="color:var(--green)">-${money(couponDiscount())}</strong></div>` : ''}
    <hr style="border-color:var(--line);margin:.6rem 0"><div class="row-between"><span>Total</span><strong style="color:var(--green)">${money(cartTotal())}</strong></div></div>
    ${settings.pix ? `<div class="order-box"><strong>💚 Chave Pix da loja:</strong><br><code>${esc(settings.pix)}</code></div>` : ''}
    ${isLogged() ? `<div class="order-box" style="border-color:var(--gold)"><strong>👑 Você está logado como dono</strong><p class="fine">Teste sem pagar nada: finaliza e recebe na hora, sem Pix. (Consome a conta do cofre, como uma compra de verdade.)</p><button class="btn-primary full" type="button" id="ownerFreeBtn">👑 Comprar como dono — grátis (teste)</button></div>` : ''}
    <form id="checkoutForm">
      <label>Seu nome *<input id="coName" required placeholder="Ex.: João" /></label>
      <label>Seu e-mail *<input id="coContact" type="email" required placeholder="voce@email.com" /></label>
      <label>Forma de pagamento
        <select id="coPayment"><option>Pix</option><option>Cartão (combinar)</option><option>Outro (combinar)</option></select></label>
      <label>Observações<textarea id="coNotes" rows="2" placeholder="Ex.: usuário do Roblox, horário preferido..."></textarea></label>
      <button class="btn-primary full" type="submit">✅ Confirmar pedido — ${money(cartTotal())}</button>
    </form>`;
  $('#checkoutModal').hidden = false;
  const ownerFreeBtn = $('#ownerFreeBtn');
  if (ownerFreeBtn) ownerFreeBtn.addEventListener('click', () => {
    const typedName = ($('#coName')?.value || '').trim();
    const typedMail = ($('#coContact')?.value || '').trim();
    const order = createOrder({
      name: typedName || 'Dono (teste)',
      contact: isEmail(typedMail) ? typedMail : (settings.supportEmail || 'dono@nexus.store'),
      payment: 'Pix (dono — teste grátis)',
      notes: 'Compra de teste do dono'
    });
    confirmPaid(order.id);
    $('#checkoutBody').innerHTML = deliverySuccessHTML(order);
    renderAdmin();
    toast('👑 Compra de teste do dono concluída — entrega liberada!');
  });
  $('#checkoutForm').addEventListener('submit', e => {
    e.preventDefault();
    const customer = { name: $('#coName').value.trim(), contact: $('#coContact').value.trim(), payment: $('#coPayment').value, notes: $('#coNotes').value.trim() };
    if (!customer.name || !isEmail(customer.contact)) return toast('Preencha seu nome e um e-mail válido.');
    const order = createOrder(customer);
    const pixCode = pixPayloadFor(order.total, order.id);
    $('#checkoutBody').innerHTML = `
      <div class="success-ico">⚡</div><h2 class="center">Compra ${order.id} criada!</h2>
      <p class="muted center">Falta só o Pix${settings.pix ? ` (chave: <code>${esc(settings.pix)}</code>)` : ''} — pagou, sua entrega aparece <strong>na hora nesta tela</strong>.</p>
      <div class="order-box">${order.items.map(i => `<div class="row-between"><span>${esc(i.name)} × ${i.qty}</span><span>${money(i.price * i.qty)}</span></div>`).join('')}
      <hr style="border-color:var(--line);margin:.6rem 0"><div class="row-between"><strong>Total</strong><strong style="color:var(--green)">${money(order.total)}</strong></div></div>
      ${pixCode ? `<div class="order-box" id="localPixBox"><strong>💚 Pague com Pix — escaneie o QR ou copie o código:</strong>
        ${qrImgHTML(pixCode)}
        <p class="fine" style="word-break:break-all"><code>${esc(pixCode)}</code></p>
        <button class="btn-primary full" data-copy-text="${esc(pixCode)}">📋 Copiar código Pix — ${money(order.total)}</button>
        <p class="fine">1) Abra o app do seu banco → Pix → “Copia e cola”<br>2) Cole o código e confira o valor de <strong>${money(order.total)}</strong><br>3) Fica aqui na tela — assim que o Pix for detectado, a entrega sai <strong>sozinha</strong> ⚡</p></div>`
        : `<p class="fine center">💡 A loja ainda não configurou a chave Pix no painel — fala com o suporte pra pagar.</p>`}
      <div id="serverPixBox"><p class="fine center">⏳ Gerando Pix com detecção automática...</p></div>
      <p class="fine center">⏳ Pagando... a entrega libera <strong>sozinha</strong> assim que o Pix for detectado ⚡</p>
      ${(settings.supportEmail || '').trim() ? `<a class="btn-outline full" style="margin-top:.6rem" href="mailto:${esc(settings.supportEmail.trim())}?subject=${encodeURIComponent(`Compra ${order.id} — ${settings.name || 'loja'}`)}&body=${encodeURIComponent(`Olá! Sou ${customer.name} — compra ${order.id} (${money(order.total)}). Preciso de ajuda:`)}">✉️ Suporte por e-mail</a>` : ''}
      <a class="btn-outline full" style="margin-top:.6rem" href="${esc((settings.discordSupport || DISCORD_DEFAULT_URL).trim())}" target="_blank" rel="noopener" data-discord-link>💬 Falar com o suporte no Discord</a>
      <button class="btn-outline full" style="margin-top:.6rem" data-close="checkoutModal">Continuar comprando</button>`;
    renderAdmin();
    aiNotifyOrder(order);
    initServerPix(order); // se houver servidor de pagamento, detecta sozinho e libera a entrega
  });
}

/* ---------- Assistente IA de Pagamento ---------- */
const aiState = {
  started: false, history: [], unread: 0, proactiveAt: 0,
  ctx: { name: '', contact: '', roblox: '', robloxAsked: false, payment: 'Pix', awaiting: null, budget: null, lastOrderId: '' }
};
function aiName() { return (settings.aiName || 'Miguel').trim() || 'Miguel'; }
function aiFirst() { return aiState.ctx.name ? aiState.ctx.name.split(' ')[0] : ''; }
function aiPick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function aiBumpUnread() {
  const p = $('#aiPanel');
  if (p && p.hidden) { aiState.unread++; const u = $('#aiUnseen'); if (u) { u.hidden = false; u.textContent = aiState.unread; } }
}
function aiEdit(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 99;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}
function aiFuzzyWord(w, words) {
  return words.some(h => h === w || h.includes(w) || w.includes(h) && h.length >= 4 || (w.length >= 4 && aiEdit(w, h) <= (w.length >= 6 ? 2 : 1)));
}
function aiGreetWord() {
  const h = new Date().getHours();
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}
const aiNorm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const aiDelay = ms => new Promise(r => setTimeout(r, ms));
function aiMsgEl(role, html) {
  const box = $('#aiMessages'); if (!box) return null;
  const d = document.createElement('div'); d.className = 'msg ' + role; d.innerHTML = html;
  box.appendChild(d); box.scrollTop = box.scrollHeight; return d;
}
function aiTyping(show) {
  const st = $('#aiHeadStatus');
  if (st) st.textContent = show ? `${aiName()} está digitando...` : 'Online agora • responde na hora';
  let el = $('#aiTyping');
  if (show && !el) { el = aiMsgEl('bot typing'); if (el) { el.id = 'aiTyping'; el.innerHTML = '<span></span><span></span><span></span>'; } }
  if (!show && el) el.remove();
  const box = $('#aiMessages'); if (box) box.scrollTop = box.scrollHeight;
}
const aiStrip = html => String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 600);
async function aiBotSay(html, fast = false) {
  aiTyping(true);
  const len = aiStrip(html).length;
  await aiDelay(fast ? 300 : Math.min(1700, Math.max(650, 450 + len * 1.6)));
  aiTyping(false);
  aiMsgEl('bot', html);
  aiState.history.push({ role: 'assistant', content: aiStrip(html) });
  aiBumpUnread();
}
function aiOnCartAdd(p) {
  if (!aiState.started) return;
  const now = Date.now();
  if (now - aiState.proactiveAt < 9000) return;
  aiState.proactiveAt = now;
  aiBotSay(`${aiPick(['Boa escolha!', 'Boa!', 'Perfeito!'])} 👀 Vi que você adicionou <strong>${esc(p.name)}</strong> (${money(p.price)}). Quer que eu já feche o pedido aqui no chat, sem você precisar ir no checkout?
    <div class="ai-actions"><button class="ai-act pix" data-ai-action="ai-confirm-order">✅ Fechar aqui no chat</button><button class="ai-act secondary" data-ai-action="cart">Ver carrinho</button></div>`);
}
function aiProdCards(list) {
  return list.map(p => `<div class="ai-prod">
    <span class="thumb">${p.image ? `<img src="${esc(p.image)}" alt="">` : esc(p.emoji || '🍎')}</span>
    <span class="ai-prod-info"><strong>${esc(p.name)}</strong><small>${money(p.price)}</small>${p.oldPrice > p.price ? ` <s class="muted">${money(p.oldPrice)}</s>` : ''}</span>
    <button class="ai-act secondary" data-view-id="${p.id}">Ver</button>
    <button data-add-id="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}>${p.stock <= 0 ? 'Esgotado' : '🛒'}</button>
  </div>`).join('');
}
function aiTopSellers(n = 3) {
  return products.filter(p => p.active && p.stock > 0)
    .sort((a, b) => (b.badge ? 1 : 0) - (a.badge ? 1 : 0) || a.price - b.price).slice(0, n);
}
function aiPaymentHTML() {
  const items = cartDetailed();
  if (!items.length) return `Vamos ao pagamento! 💚 Primeiro escolha o que vai comprar — estes são os mais procurados:${aiProdCards(aiTopSellers())}
    <div class="ai-actions"><button class="ai-act secondary" data-ai-action="catalog">🛍️ Ver catálogo completo</button></div>
    <p class="fine">Quando adicionar ao carrinho, é só voltar aqui e digitar <strong>“quero pagar”</strong>.</p>`;
  const total = cartTotal();
  return `${aiFirst() ? `Bora fechar, ${esc(aiFirst())}?` : 'Perfeito, seu pedido está pronto!'} 💚
    <ul>${items.map(c => `<li>${esc(c.product.name)} × ${c.qty} — <strong>${money(c.product.price * c.qty)}</strong></li>`).join('')}</ul>
    <strong>Total: ${money(total)}</strong><br>
    ${settings.pix ? `Chave Pix: <code>${esc(settings.pix)}</code><br>` : '<span class="muted">O dono ainda não cadastrou a chave Pix — ao confirmar, fale com o suporte por e-mail.</span><br>'}
    Posso fechar o pedido aqui mesmo no chat: só preciso do seu nome e contato, e já gero o <strong>Pix copia e cola</strong> com o valor exato. Ou prefere o checkout tradicional?
    <div class="ai-actions"><button class="ai-act pix" data-ai-action="ai-confirm-order">✅ Fechar aqui no chat</button><button class="ai-act secondary" data-ai-action="checkout">Checkout tradicional</button></div>`;
}
function aiCartHTML() {
  const items = cartDetailed();
  if (!items.length) return `Seu carrinho está vazio por enquanto 🛒<br>Me diga o que procura (ex.: <em>“quero uma kitsune”</em> ou <em>“conta até R$ 90”</em>) que eu acho pra você:${aiProdCards(aiTopSellers())}`;
  return `Olha o que tem no seu carrinho:<ul>${items.map(c => `<li>${esc(c.product.name)} × ${c.qty} — <strong>${money(c.product.price * c.qty)}</strong> <button class="ai-cart-remove" data-ai-action="ai-remove-item" data-ai-id="${c.product.id}" title="Remover">✕</button></li>`).join('')}</ul>
    <strong>Total: ${money(cartTotal())}</strong><br>
    Quer que eu feche por aqui mesmo? Leva menos de 1 minuto 😊
    <div class="ai-actions"><button class="ai-act pix" data-ai-action="ai-confirm-order">✅ Fechar pedido aqui</button><button class="ai-act secondary" data-ai-action="checkout">Checkout tradicional</button></div>`;
}
const AI_CAT_WORDS = { conta: 'contas', contas: 'contas', espada: 'armas', espadas: 'armas', katana: 'armas', guitarra: 'armas', sword: 'armas', cdk: 'armas', ttk: 'armas', farm: 'outros', upar: 'outros', servico: 'outros', godhuman: 'outros' };
function aiSearch(text) {
  const t = aiNorm(text);
  const budgetMatch = t.match(/(?:r\$\s*|ate\s+|abaixo de\s+|menos de\s*|no maximo\s*|maximo\s*(?:de\s*)?)(\d+(?:[.,]\d{1,2})?)/);
  const budget = budgetMatch ? parseFloat(budgetMatch[1].replace(',', '.')) : null;
  const stop = new Set(['quero', 'uma', 'um', 'uns', 'umas', 'de', 'do', 'da', 'dos', 'das', 'para', 'com', 'ate', 'o', 'a', 'os', 'as', 'em', 'no', 'na', 'e', 'tem', 'teria', 'procuro', 'buscar', 'comprar', 'por', 'favor', 'me', 'mostra', 'mostre', 'ver', 'lista', 'preco', 'barato', 'reais', 'real', 'r$', 'que', 'depois', 'ai', 'la']);
  const tokens = t.split(/[^a-z0-9]+/).filter(w => w.length > 2 && !stop.has(w));
  const catHit = Object.keys(AI_CAT_WORDS).find(w => new RegExp('\\b' + w + '\\b').test(t) || tokens.some(tok => tok.length >= 4 && aiEdit(tok, w) <= 1));
  const cat = catHit ? AI_CAT_WORDS[catHit] : null;
  let scored = products.filter(p => p.active).map(p => {
    const hayWords = aiNorm(p.name + ' ' + (p.details || []).join(' ') + ' ' + p.description).split(/[^a-z0-9]+/).filter(Boolean);
    const nameWords = aiNorm(p.name).split(/[^a-z0-9]+/).filter(Boolean);
    let score = 0;
    tokens.forEach(w => { if (aiFuzzyWord(w, hayWords)) score += 2; if (aiFuzzyWord(w, nameWords)) score += 2; });
    if (cat && p.category === cat) score += 3;
    return { p, score };
  }).filter(x => x.score > 0).sort((a, b) => b.score - a.score || a.p.price - b.p.price).map(x => x.p);
  if (budget != null) scored = scored.filter(p => p.price <= budget);
  if (scored.length && cat && !budget) scored = scored.filter((p, i) => i < 3 || p.category === cat);
  return { list: scored.slice(0, 3), budget, cat };
}
async function aiRemote(text) {
  const url = (settings.aiEndpoint || '').trim();
  if (!url) return null;
  try {
    const catalog = products.filter(p => p.active).slice(0, 25).map(p => `- ${p.name} (${money(p.price)})`).join('\n');
    const system = `Você é ${aiName()}, atendente virtual (IA) brasileiro da loja ${settings.name || 'nexusvendas.com'} (contas, espadas e serviços de Blox Fruits, entrega automática via Pix). Responda QUALQUER pergunta do visitante — sobre a loja, Blox Fruits, Roblox ou qualquer assunto geral — em português, como uma pessoa real: natural, simpático e breve (2 a 5 frases). Se a pergunta for sobre a loja/produtos, use SOMENTE estes dados reais e nunca invente preço ou produto que não esteja na lista:\n${catalog || '(sem produtos ativos no momento)'}\nPagamento: Pix copia e cola. Suporte humano: Discord ${settings.discordSupport || DISCORD_DEFAULT_URL} e e-mail ${settings.supportEmail || '(não informado)'}. Se não souber algo, admita com sinceridade e ofereça o suporte.`;
    const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 12000);
    const headers = { 'Content-Type': 'application/json' };
    const apiKey = (settings.aiApiKey || '').trim();
    if (apiKey) headers.Authorization = 'Bearer ' + apiKey;
    const res = await fetch(url, {
      method: 'POST', signal: ctrl.signal, headers,
      body: JSON.stringify({ messages: [{ role: 'system', content: system }, ...aiState.history.slice(-8)] })
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content || data?.output || data?.response || data?.reply || data?.text || (typeof data?.message === 'string' ? data.message : '') || data?.message?.content || '';
    return content ? esc(content).replace(/\n/g, '<br>') : null;
  } catch { return null; }
}
function aiOrderLookup(raw) {
  const code = String(raw || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!code) return null;
  return orders.find(o => o.id.toLowerCase().replace(/[^a-z0-9]/g, '') === code) || null;
}
function aiExtractCode(text) {
  const m = String(text || '').match(/bf[-\s]?[a-z0-9]{4,8}/i);
  return m ? m[0] : null;
}
function aiAskNameHTML() { return `Perfeito${aiFirst() ? `, ${esc(aiFirst())}` : ''}! Vou fechar seu pedido aqui no chat 😊<br>Primeiro: qual é o seu <strong>nome</strong>?`; }
function aiAskContactHTML() { return `Prazer, ${esc(aiState.ctx.name.split(' ')[0])}! 😊 E qual <strong>e-mail</strong> posso usar pra te entregar e tirar qualquer dúvida?`; }
function aiAskRobloxHTML() { return `Anotado! ✅ E qual é o seu <strong>usuário do Roblox</strong>?<br><span class="muted">(Se preferir não dizer agora, digita “pular”)</span>`; }
function aiAskPaymentHTML() {
  const items = cartDetailed();
  return `Quase lá! 🧾<br>${items.map(c => `${esc(c.product.name)} × ${c.qty}`).join('<br>')}<br><strong>Total: ${money(cartTotal())}</strong><br>Prefere <strong>Pix copia e cola</strong> (gero na hora, com o valor exato) ou quer combinar outro meio com o dono?
    <div class="ai-actions"><button class="ai-act pix" data-ai-action="ai-pay-pix">💚 Pix copia e cola</button><button class="ai-act secondary" data-ai-action="ai-pay-other">Combinar outro meio</button></div>`;
}
function aiFinishOrderHTML() {
  const ctx = aiState.ctx;
  if (!cartDetailed().length) { ctx.awaiting = null; return `Ops, seu carrinho esvaziou 😅 Me diz o que você quer que eu acho pra você.`; }
  const order = createOrder({ name: ctx.name, contact: ctx.contact, payment: ctx.payment, notes: ctx.roblox ? `Roblox: ${ctx.roblox}` : '' });
  ctx.lastOrderId = order.id; ctx.awaiting = null;
  renderAdmin();
  const pix = pixPayloadFor(order.total, order.id);
  initServerPixChat(order); // com servidor de pagamento, o Pix detectado libera a entrega no chat sozinho
  return `${aiPick(['Fechou', 'Pronto', 'Isso aí'])}, ${esc(ctx.name.split(' ')[0])}! 🎉 Compra <strong>${order.id}</strong> criada — total <strong>${money(order.total)}</strong>.<br>
    ${pix ? `Paga com Pix — escaneie o QR ou copie o código:<br>${qrImgHTML(pix, 200)}<code>${esc(pix)}</code><div class="ai-actions"><button class="ai-act pix" data-copy-text="${esc(pix)}">📋 Copiar código Pix</button></div><p class="fine">Cole no app do banco e confira ${money(order.total)}. Assim que o Pix for detectado, sua entrega aparece aqui <strong>sozinha, na hora</strong> ⚡ nick e senha, sem esperar ninguém.</p>` : `Assim que o Pix for detectado, a entrega é automática ⚡`}
    ${aiSupportLink(order)}<p class="fine">Seu código de entrega é <strong>${order.id}</strong> — com ele você fala comigo quando quiser.</p>`;
}
async function aiStartOrderFlow() {
  const ctx = aiState.ctx;
  if (!cartDetailed().length) { aiBotSay(aiPaymentHTML()); return; }
  if (!ctx.name) { ctx.awaiting = 'name'; aiBotSay(aiAskNameHTML()); }
  else if (!ctx.contact) { ctx.awaiting = 'contact'; aiBotSay(aiAskContactHTML()); }
  else if (!ctx.robloxAsked) { ctx.awaiting = 'roblox'; aiBotSay(aiAskRobloxHTML()); }
  else { ctx.awaiting = 'payment'; aiBotSay(aiAskPaymentHTML()); }
}
function aiFlowStep(text) {
  const ctx = aiState.ctx;
  const t = aiNorm(text);
  const raw = String(text).trim().replace(/\s+/g, ' ');
  if (/(cancelar|cancela|parar|deixa pra depois|desisto)/.test(t)) { ctx.awaiting = null; return `Beleza, sem problema 👍 Cancelei o fechamento por aqui. Seu carrinho continua salvo — quando quiser, digita “quero pagar”.`; }
  if (ctx.awaiting === 'name') {
    const name = raw.slice(0, 40);
    if (name.length < 2 || !/[a-zà-ÿ]/i.test(name)) return `Hmm, acho que não entendi 😅 Qual é o seu nome?`;
    ctx.name = name; ctx.awaiting = 'contact';
    return aiAskContactHTML();
  }
  if (ctx.awaiting === 'contact') {
    if (!isEmail(raw)) return `Esse e-mail parece incompleto 🤔 Me passa um e-mail válido (ex.: voce@email.com), por favor.`;
    ctx.contact = raw.slice(0, 60); ctx.awaiting = 'roblox';
    return aiAskRobloxHTML();
  }
  if (ctx.awaiting === 'roblox') {
    ctx.roblox = /(pular|skip|nao quero|prefiro nao|^-$)/.test(t) ? '' : raw.slice(0, 40);
    ctx.robloxAsked = true; ctx.awaiting = 'payment';
    return aiAskPaymentHTML();
  }
  if (ctx.awaiting === 'payment') {
    ctx.payment = /(cartao|credito|outro|combinar)/.test(t) ? 'Cartão/Outro (combinar)' : 'Pix';
    return aiFinishOrderHTML();
  }
  return null;
}
async function aiExtra(t, raw) {
  const ctx = aiState.ctx;
  const nm = String(raw).match(/(?:meu nome (?:é|e)|sou o|sou a|me chamo|pode me chamar de)\s+([A-Za-zÀ-ÿ]+)/i);
  if (nm && !['dono', 'cliente', 'atendente', 'comprador'].includes(aiNorm(nm[1]))) {
    ctx.name = nm[1].charAt(0).toUpperCase() + nm[1].slice(1);
    return `${aiPick(['Prazer', 'Opa', 'Boa'])}, ${esc(ctx.name.split(' ')[0])}! 😊 Em que posso ajudar? Quer uma conta, uma espada...? É só me dizer o que procura.`;
  }
  if (/(ja paguei|paguei|fiz o pix|enviei o pix|comprovante)/.test(t)) {
    const o = aiOrderLookup(aiExtractCode(raw)) || (ctx.lastOrderId ? aiOrderLookup(ctx.lastOrderId) : null);
    if (!o) return `Boa! 💚 Assim que o pagamento for detectado eu libero aqui sozinho — não precisa tocar em nada. Se quiser, me passa o código da compra (BF-XXXXXX) que eu confiro na hora.`;
    try {
      const d = await (await fetch(pixBase() + `/api/pix/status?txid=${encodeURIComponent(o.id)}`)).json();
      if (d.status === 'approved') {
        const done = confirmPaid(o.id);
        return `⚡💚 <strong>Pagamento detectado!</strong> Sua entrega chegou:<br>${deliveryCredsHTML(done)}<p class="fine">Troca a senha assim que entrar, tá?</p>`;
      }
    } catch { /* servidor offline: segue aguardando a detecção */ }
    return `Ainda não detectei o pagamento da compra <strong>${esc(o.id)}</strong> ⏳ Assim que cair, libero nick e senha aqui <strong>sozinho</strong> — não precisa fazer mais nada. (Se pagou agorinha, leva alguns segundinhos.)`;
  }
  if (/(segur|golpe|confiavel|fraude|roubo|medo de)/.test(t))
    return `Te entendo, é normal perguntar 😊 Aqui é assim: você paga com o Pix copia e cola no valor exato (nunca pedimos senha do seu banco), e a entrega é <strong>automática</strong> — pagou, nick e senha aparecem na tela na hora. Se for conta, troca a senha assim que entrar. Qualquer problema, me chama que eu resolvo com o dono.`;
  if (/(reembolso|garantia|devolver|produto errado|nao recebi|veio errado|problema com)/.test(t))
    return `Poxa, sinto muito por isso 😕 Não se preocupa: me conta o que rolou e o código do pedido (ex.: BF-AB12CD) que eu já registro aqui e passo pro dono resolver — se a entrega não rolar, a gente combina a troca ou o reembolso. Ninguém fica no prejuízo.`;
  if (/(desconto|cupom|promocao|negoci|faz por|abaixa o preco|mais barato no pix)/.test(t)) {
    const disc = products.filter(p => p.active && p.stock > 0 && p.oldPrice > p.price).sort((a, b) => (b.oldPrice - b.price) - (a.oldPrice - a.price));
    const cheap = products.filter(p => p.active && p.stock > 0).sort((a, b) => a.price - b.price);
    const list = [...disc, ...cheap].filter((p, i, arr) => arr.indexOf(p) === i).slice(0, 3);
    return `Os preços riscados já estão com desconto em relação ao valor normal, e no Pix você paga o valor exibido no pedido 😊 Não consigo baixar mais por aqui — quem define preço é o dono. Mas olha estas opções com o melhor custo-benefício agora:${aiProdCards(list)}<p class="fine">Se tiver um valor em mente, me fala “até R$ X” que eu filtro na hora.</p>`;
  }
  if (/(mais barato|mais em conta|opcao barata|mais barata)/.test(t)) {
    const cap = ctx.budget || Infinity;
    const list = products.filter(p => p.active && p.stock > 0 && p.price <= cap).sort((a, b) => a.price - b.price).slice(0, 3);
    return list.length ? `${aiPick(['Boa!','Claro!','Olha só:'])} Estes são os mais em conta${ctx.budget ? ` até <strong>${money(ctx.budget)}</strong>` : ''} agora:${aiProdCards(list)}` : `No momento não tenho nada${ctx.budget ? ` até ${money(ctx.budget)}` : ''} em estoque 😕 Me diz um valor um pouco maior que eu acho pra você.`;
  }
  if (/(falar com (o )?dono|falar com (uma )?pessoa|atendente de verdade|quero o dono|chama o dono)/.test(t)) {
    const mail = (settings.supportEmail || '').trim();
    const discord = (settings.discordSupport || '').trim() || DISCORD_DEFAULT_URL;
    return `Claro, sem problema! 👍 Fala com o dono direto por aqui:
      <div class="ai-actions"><a class="ai-act pix" href="${esc(discord)}" target="_blank" rel="noopener" data-discord-link>💬 Suporte no Discord</a>${mail ? `<a class="ai-act secondary" href="mailto:${esc(mail)}?subject=${encodeURIComponent('Quero falar com o dono da loja')}">✉️ E-mail do dono</a>` : ''}</div>`;
  }
  if (/(seu nome|quem e voce|voce e (um )?(robo|ia|bot)|e um robo|e uma ia|como voce se chama)/.test(t))
    return `Sou o(a) ${esc(aiName())}, o atendente virtual aqui da ${esc(settings.name || 'loja')} 🤖 Uso IA pra responder rapidinho — mas cuido do seu pedido como uma pessoa cuidaria: tiro dúvidas, monto o pedido e te acompanho até a entrega. E se precisar falar com um humano, é só digitar “falar com o dono”.`;
  if (/(tudo bem|como (voce|vc) (ta|esta)|como vai)/.test(t))
    return aiPick([`Tudo ótimo por aqui, e com você? 😊 Em que posso ajudar — tá procurando alguma conta ou item?`, `Tudo certo! 🙌 Me conta: o que você tá procurando hoje?`, `Indo bem, obrigado(a) por perguntar! 😄 Quer que eu te mostre as contas e itens do momento?`]);
  if (/(trocar (a )?senha|mudar (a )?senha|proteger a conta|seguranca da conta)/.test(t))
    return `Boa pergunta! 🔒 Assim que receber a conta:<br>1) Troca a senha pra uma sua, forte e única<br>2) Confere o e-mail vinculado ${aiState.ctx.roblox ? 'e o usuário que você me passou' : 'e pede pro dono tudo que for seu'}<br>3) Não compartilha a senha com mais ninguém<br>Faz isso que fica tudo safe 😊`;
  if (/(resgatar|gift card|robux|gamepass|game passe|fruta fisica|fruta permanente|fruta separada)/.test(t))
    return `Hoje a loja é focada em <strong>contas, espadas e serviços</strong> de Blox Fruits 😊 Não vendemos Robux, gamepasses nem frutas separadas. Quer dar uma olhada nas contas?${aiProdCards(aiTopSellers())}`;
  if (/(horario|abre|fecha|atende|final de semana|domingo|feriado)/.test(t))
    return `Atendemos todos os dias 😊 Eu respondo na hora aqui no chat. As entregas acontecem em horário de atendimento, logo após a confirmação do Pix — normalmente em poucos minutos.`;
  return null;
}

function aiMath(raw) {
  const WM = { zero: '0', um: '1', uma: '1', dois: '2', tres: '3', quatro: '4', cinco: '5', seis: '6', sete: '7', oito: '8', nove: '9', dez: '10', onze: '11', doze: '12', vinte: '20', cinquenta: '50', cem: '100', mil: '1000' };
  let e = aiNorm(raw);
  e = e.replace(/\b(zero|um|uma|dois|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|vinte|cinquenta|cem|mil)\b/g, w => WM[w]);
  e = e.replace(/quanto\s+e|calcule|calcula|calculando|resolva|resultado|me diz|qual\s+e|o que e|por favor/g, ' ');
  e = e.replace(/(\d)\s*x\s*(\d)/g, '$1*$2').replace(/,/g, '.');
  e = e.replace(/[^0-9+\-*/().%\s]/g, '').replace(/\s+/g, ' ').trim();
  if (!/^[0-9(]/.test(e) || !/[\+\-\*/%]/.test(e)) return null;
  try {
    const v = Function('"use strict";return(' + e + ')')();
    if (typeof v !== 'number' || !isFinite(v)) return null;
    const r = Math.round(v * 100) / 100;
    return `Deixa eu calcular 🤔<br>${esc(e)} = <strong>${String(r).replace('.', ',')}</strong>`;
  } catch { return null; }
}
function aiGeneral(t, raw) {
  const math = aiMath(raw);
  if (math) return math;
  if (/(que horas|horas sao|data de hoje|que dia e hoje|dia da semana)/.test(t)) {
    const s = new Date().toLocaleString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit' });
    return `São ${s} agora 🕐`;
  }
  if (/(piada|me faz rir|conta uma)/.test(t)) return aiPick([
    'Por que o jogador levou uma escada pro Blox Fruits? Porque queria subir de nível mais rápido! 😂',
    'O que o pirata disse quando esqueceu a senha? "Meu botim... digo, meu login!" 🏴‍☠️',
    'Por que o computador foi ao médico? Porque estava com vírus... de tanto ver tutorial de Blox Fruits! 😂',
    'Quantos jogadores precisa pra trocar uma lâmpada no Roblox? Nenhum — eles só pulam até o teto e bugam! 😅',
    'O que a conta iniciante disse pra conta level max? "Um dia eu ainda chego lá!" 💪',
    'Sabe por que o esqueleto não farma no Sea 3? Porque ele já é só o osso do grind! 😂',
  ]);
  if (/historia curta|conte uma historia/.test(t)) return `Era uma vez uma conta level 1 que sonhava com uma Dragon... farmou, upou, despertou — e hoje ela mesma conta pros novatos: "paciência, o level max chega!" 🏴‍☠️ Fim. Gostou?`;
  if (/(canta|musica|rap|poesia)/.test(t)) return `🎤 Rimo assim, ó:<br>"No mar do Blox Fruits eu vou navegar,<br>com Godhuman na mão ninguém vai me parar!"<br>Minha carreira de MC é curta, mas a de atendente é longa 😄`;
  const capM = t.match(/capital (?:do|da|de|d[oa])?\s*([a-z ]+?)(?:\?|$)/);
  if (capM) {
    const CAPS = { brasil: 'Brasília', eua: 'Washington, D.C.', 'estados unidos': 'Washington, D.C.', japao: 'Tóquio', franca: 'Paris', italia: 'Roma', espanha: 'Madri', portugal: 'Lisboa', argentina: 'Buenos Aires', china: 'Pequim', canada: 'Ottawa', australia: 'Camberra', alemanha: 'Berlim', 'reino unido': 'Londres', inglaterra: 'Londres', mexico: 'Cidade do México', chile: 'Santiago', peru: 'Lima', colombia: 'Bogotá', uruguai: 'Montevidéu', paraguai: 'Assunção' };
    const key = Object.keys(CAPS).find(k => capM[1].trim().startsWith(k));
    if (key) return `A capital é <strong>${CAPS[key]}</strong> 🌍 Quer saber de outro país? É só perguntar.`;
  }
  const trM = t.match(/(?:como se fala|traduzir|traduz|em ingles)[:\s]+(.+)/);
  if (trM) {
    const DICT = { conta: 'account', espada: 'sword', fruta: 'fruit', preco: 'price', comprar: 'buy', entrega: 'delivery', obrigado: 'thanks', oi: 'hi', tchau: 'bye', nivel: 'level', jogo: 'game', venda: 'sale', suporte: 'support', rapido: 'fast', barato: 'cheap', quero: 'I want', sim: 'yes', nao: 'no' };
    const phrase = trM[1].replace(/\?+$/, '').trim();
    let changed = false;
    const out = phrase.split(/\s+/).map(w => { const k = aiNorm(w); if (DICT[k]) { changed = true; return DICT[k]; } return w; }).join(' ');
    if (changed) return `“${esc(phrase)}” em inglês é: <strong>${esc(out)}</strong> 🌎`;
  }
  const BLOX = [
    [/level max|nivel maximo|max level|level maximo/, `O level máximo do Blox Fruits hoje fica em torno de <strong>2800</strong>. Nossas contas já vêm upadas perto disso pra você pular o grind 🏴‍☠️`],
    [/melhor fruta|fruta mais forte|fruta meta|tier list|melhor pra farm|melhor fruta pra/, `No meta atual, <strong>Dragon, Kitsune e Leopard</strong> dominam o PvP; pra farm, a <strong>Buddha</strong> continua imbatível pelo custo-benefício. Nas contas da loja já vem fruta boa inclusa 🍎`],
    [/despertar|awakening|despertada/, `Despertar a fruta (awaken) é no <strong>Sea 3</strong>: você pega o chip da raid da fruta e farma fragmentos até desbloquear tudo. Leva tempo — por isso muita gente compra conta já desperta 😄`],
    [/raca v4|v4 full gear/, `A <strong>Raça V4 Full Gear</strong> vem do Sea 3, com as trials do templo e o gear completo da sua raça. É o farm mais demorado do jogo — conta já pronta vale muito a pena.`],
    [/godhuman/, `A <strong>Godhuman</strong> é o estilo de luta supremo do Sea 3: pede vários estilos masterizados, materiais raros e derrotar bosses. Bem puxado... ou você pode só pegar uma conta que já tem 😅`],
    [/sea ?[23]|segundo mar|terceiro mar/, `Em geral, o <strong>Sea 2</strong> libera por volta do lv. 1500 e o <strong>Sea 3</strong> por volta do lv. 2550. Nossas contas já vêm desbloqueadas nos mares avançados 🚢`],
    [/melhor espada|melhor arma/, `As queridinhas do meta são a <strong>CDK</strong> e a <strong>TTK</strong>; a Soul Guitar brilha no suporte. Depende do seu estilo — nas contas da loja elas já vêm farmadas ⚔️`],
    [/codigo|codes?\b/, `Os códigos de Blox Fruits expiram rápido e mudam toda hora, então não te passo uma lista sem testar — pode ser código falso. Confere sempre nas redes oficiais do jogo 🔑`],
    [/atualiza|update|novidade/, `Não tenho notícias em tempo real da próxima atualização 😅 Mas o meta atual gira em torno de Dragon/Kitsune/Leopard — e nossas contas já vêm prontas pro que vier.`],
    [/haki|cor do haki/, `O Haki é sua defesa/energia de combate (e as cores são visuais, pegas com o treinador). Sem Haki bom, qualquer PvP vira sofrimento 😅`],
  ];
  for (const [re, ans] of BLOX) if (re.test(t)) return ans;
  const ROBLOX = [
    [/trocar.*(nome de usuario|username|nick)|mudar.*(nome de usuario|username|nick)/, `Nome de <strong>exibição</strong> dá pra trocar grátis nas configurações. Já o <strong>@username</strong> cobra Robux e tem tempo de espera. Se a conta for comprada, troca a senha antes de qualquer coisa 🔒`],
    [/recuperar (minha )?conta|esqueci a senha|perdi o acesso|esqueci minha senha/, `Vai em <strong>roblox.com/support</strong> (suporte oficial) e usa o e-mail vinculado pra redefinir. E nunca compartilha senha com ninguém que se diz "suporte" — é golpe.`],
    [/(2fa|duas etapas|verificacao em duas)/, `Ativa a <strong>verificação em duas etapas</strong> nas configurações de segurança da conta (app ou e-mail). Pra conta comprada é essencial: a conta fica sua de verdade 🔒`],
    [/desbanir|conta banida|fui banido|banimento/, `Apelação de ban é só pelo <strong>suporte oficial da Roblox</strong>, explicando o caso com calma. Evita script/exploit, que ban é quase certo.`],
  ];
  for (const [re, ans] of ROBLOX) if (re.test(t)) return ans;
  const slangM = t.match(/significa\s+([a-z0-9]+)|o que e\s+([a-z0-9]+)|significado de\s+([a-z0-9]+)/);
  const slangKey = slangM ? (slangM[1] || slangM[2] || slangM[3] || '') : '';
  if (slangKey) {
    const SLANG = { lol: '"laughing out loud" — engraçado, tipo "kkk" 😂', gg: '"good game" — bom jogo, elogio no fim da partida 👏', op: 'overpower/apelão — forte demais pro meta', nerf: 'enfraquecer algo (ajuste que o jogo faz)', buff: 'fortalecer algo', farm: 'farmar = repetir o grind pra pegar item, level ou dinheiro', grind: 'o grind é o farm repetitivo até upar/conseguir o item', bounty: 'recompensa pela sua cabeça no PvP 💀', pvp: 'player vs player — jogador contra jogador', rng: 'sorte/aleatoriedade (a % de dropar item raro) 🍀', fa: '"full access" — acesso total à conta (e-mail, senha e tudo)' };
    if (SLANG[slangKey]) return `“${esc(slangKey)}” significa: ${SLANG[slangKey]}`;
  }
  const fav = t.match(/(fruta|jogo|comida|cor|time) favorit/);
  if (fav) return { fruta: 'Dragon, sem pensar duas vezes 🐉 E a sua?', jogo: 'Blox Fruits, óbvio 😄', comida: 'Pizza 🍕 — combina com grind', cor: 'Roxo 💜, é a cor da loja!', time: 'Sou neutro: torço pra você ganhar 😄' }[fav[1]];
  if (/(sua idade|quantos anos voce)/.test(t)) return `Tenho a idade de um bot novinho 😄 Nasci pra atender aqui na ${esc(settings.name || 'nexusvendas.com')} — e já aprendi a entregar conta na hora ⚡`;
  if (/(foto|selfie|sua aparencia|como voce e)/.test(t)) return `Sou virtual, sem câmera 😅 Mas meu avatar é esse “M” aí em cima — bonito, né?`;
  if (/(muito legal|esperto|inteligente|incrivel|melhor bot|gostei de voce|voce e bom)/.test(t)) return aiPick(['Obrigado(a)! 😊\nFico feliz em ajudar.', 'Valeu! 💚\nSe precisar de qualquer coisa, tô aqui.', 'Elogio recebido com sucesso 😎\nAgora me fala: procurando conta ou espada?']);
  if (/(burro|idiota|cala a boca|lixo|seu chato)/.test(t)) return `Calma, sem stress 😅 Eu sou só o atendente virtual. Se algo saiu errado, me conta o que foi que eu tento resolver — ou te passo pro suporte humano 💬`;
  if (/sabe (de )?tudo/.test(t)) return `Sei bastante da loja, de Blox Fruits e de Roblox — e me viro bem em perguntas gerais também 😊 Se eu travar em alguma, te falo com sinceridade e te passo pro suporte. Pode testar!`;
  if (/quem (te )?(criou|fez|desenvolveu)/.test(t)) return `Fui feito pra atender aqui na ${esc(settings.name || 'nexusvendas.com')} 🤖 O dono (humano de verdade) cuida da loja — se quiser falar com ele, digita “falar com o dono”.`;
  return null;
}
async function aiBrain(text) {
  const t = aiNorm(text);
  const extra = await aiExtra(t, text);
  if (extra !== null) return extra;
  if (/^(oi|ola|bom dia|boa tarde|boa noite|e ai|hey|alo)\b/.test(t.trim()) && t.length < 30)
    return `Olá! 👋 Posso te ajudar a achar uma conta ou espada e pagar com Pix copia e cola.<br>Experimente: <em>“conta até R$ 90”</em>, <em>“tem CDK?”</em> ou <em>“quero pagar”</em>.<br>E pode perguntar <strong>qualquer coisa</strong> — da loja, de Blox Fruits, de Roblox ou geral 😊`;
  if (/(pagar|pagamento|pix|finalizar|checkout|pagar agora|pague)/.test(t)) return aiPaymentHTML();
  if (/(minhas compras)/.test(t)) return `Suas entregas ficam guardadas em <strong>📦 Minhas Compras</strong> (botão no topo do site) — comprou, pagou, o nick e a senha já estão lá ⚡<div class="ai-actions"><button class="ai-act pix" data-ai-action="myorders">📦 Abrir Minhas Compras</button></div>`;
  if (/(carrinho|minha compra|sacola)/.test(t)) return aiCartHTML();
  if (/(obrigad|valeu|brigad|tmj)/.test(t)) return `Por nada! 😊 Se precisar, estou aqui — é só digitar <strong>“quero pagar”</strong> quando estiver pronto.`;
  if (/(entrega|prazo|demora|recebo|receber|chega)/.test(t))
    return `Entrega automática ⚡ Assim que o Pix é detectado, o <strong>nick e a senha aparecem na tela na hora</strong> — e ficam salvos em <strong>📦 Minhas Compras</strong>. Trocou a senha, é só jogar. Serviços (up/farm) seguem o prazo combinado no anúncio.`;
  if (/(cartao|parcel|credito|boleto)/.test(t))
    return `O pagamento principal é via <strong>Pix</strong> 💚 (código copia e cola gerado na compra, com o valor exato).<br>Para cartão ou outro meio, finalize a compra aqui e fale com o suporte por e-mail pra combinar.`;
  const geral = aiGeneral(t, text);
  if (geral !== null) return geral;
  if (/(mais vendido|melhor|recomenda|sugere|popular|em alta|top)/.test(t))
    return `Estes estão bombando 🔥:${aiProdCards(aiTopSellers())}`;
  const found = aiSearch(text);
  if (found.budget != null) aiState.ctx.budget = found.budget;
  if (found.list.length) {
    const wantsBuy = /(quero comprar|vou querer|quero esse|quero essa|comprar|adiciona|levo|vou levar|fechar)/.test(t);
    if (found.list.length === 1 && wantsBuy && found.list[0].stock > 0) {
      const p = found.list[0];
      return `${aiPick(['Achei!', 'Opa, tem sim!', 'Boa escolha!'])} ${esc(p.name)} — <strong>${money(p.price)}</strong>${p.oldPrice > p.price ? ` (de <s>${money(p.oldPrice)}</s>)` : ''} 😊<br>Quer que eu já adicione ao carrinho e feche o pedido aqui no chat?
        <div class="ai-actions"><button class="ai-act pix" data-ai-action="ai-buy-now" data-ai-id="${p.id}">✅ Fechar esse agora</button><button class="ai-act secondary" data-view-id="${p.id}">Ver detalhes</button></div>`;
    }
    const genericCat = found.cat && t.split(/[^a-z0-9]+/).filter(w => w.length > 2).length <= 3;
    const intro = genericCat
      ? `Boa! ${found.cat === 'contas' ? 'Tem algum orçamento ou nível em mente? Enquanto isso, olha essas opções:' : 'Olha só estas opções:'}`
      : (found.budget != null ? `Achei opções até <strong>${money(found.budget)}</strong> pra você:` : 'Encontrei isto na loja:');
    return `${intro}${aiProdCards(found.list)}
      <p class="fine">Toque em 🛒 pra adicionar — ou me diz <em>“quero esse”</em> que eu fecho o pedido pra você aqui mesmo.</p>`;
  }
  if (found.budget != null)
    return `Hmm, não achei nada até <strong>${money(found.budget)}</strong> 😕<br>Tem estas opções baratas:${aiProdCards(products.filter(p => p.active && p.stock > 0).sort((a, b) => a.price - b.price).slice(0, 2))}`;
  const remote = await aiRemote(text);
  if (remote) return remote;
  const discord = (settings.discordSupport || '').trim() || DISCORD_DEFAULT_URL;
  const mail = (settings.supportEmail || '').trim();
  return `Hmm, essa eu não peguei de primeira 🤔<br>Mas ó: sei responder sobre a loja, contas e espadas, Blox Fruits, Roblox e perguntas gerais (piada, conta de matemática, horas, capitais, curiosidades...) — tenta reformular ou perguntar de outro jeito.<br>Se for algo só com o dono, fala com o suporte:<div class="ai-actions"><a class="ai-act pix" href="${esc(discord)}" target="_blank" rel="noopener" data-discord-link>💬 Suporte no Discord</a>${mail ? `<a class="ai-act secondary" href="mailto:${esc(mail)}">✉️ Suporte por e-mail</a>` : ''}</div><br>Mais procurados:${aiProdCards(aiTopSellers())}`;
}
async function aiSend(text) {
  text = String(text || '').trim(); if (!text) return;
  aiMsgEl('user', esc(text));
  aiState.history.push({ role: 'user', content: text });
  aiTyping(true);
  const start = Date.now();
  let reply;
  try {
    reply = aiState.ctx.awaiting ? aiFlowStep(text) : null;
    if (reply == null) reply = await aiBrain(text);
  } catch { reply = 'Ops, algo deu errado 😅 Tente de novo ou me chama no e-mail de suporte da loja.'; }
  const wait = Math.max(0, Math.min(1700, 450 + aiStrip(reply).length * 1.6) - (Date.now() - start));
  if (wait) await aiDelay(wait);
  aiTyping(false); aiMsgEl('bot', reply);
  aiState.history.push({ role: 'assistant', content: aiStrip(reply) });
}
function aiOpen(open = true) {
  const panel = $('#aiPanel'); if (!panel) return;
  panel.hidden = !open;
  const fab = $('#aiFab'); if (fab) fab.hidden = open;
  if (open) {
    aiState.unread = 0; const u = $('#aiUnseen'); if (u) u.hidden = true;
    if (!aiState.started) {
      aiState.started = true;
      aiBotSay(`${aiGreetWord()}! 👋 Eu sou o <strong>${esc(aiName())}</strong>, atendente da <strong>${esc(settings.name || 'nexusvendas.com')}</strong>.<br>Pode falar comigo como com uma pessoa mesmo 😊:<br>• 🔎 <em>“quero uma conta até R$ 90”</em> — eu acho pra você<br>• 🧾 <em>“quero comprar essa”</em> — eu monto e fecho o pedido aqui<br>• 📦 <em>“minhas compras”</em> — nick e senha ficam guardados lá<br>• 🤔 dúvidas de entrega, Pix, segurança... pode perguntar tudo<br><br>Por onde começamos?`, true);
    }
    setTimeout(() => $('#aiInput')?.focus(), 60);
  }
}
function aiHandleAction(action, el) {
  const id = el && el.dataset ? (el.dataset.aiId || '') : '';
  if (action === 'myorders') { aiOpen(false); openMyOrders(); }
  else if (action === 'checkout') { aiOpen(false); openCheckout(); }
  else if (action === 'cart') { aiOpen(false); openCart(true); }
  else if (action === 'catalog') { aiOpen(false); $('#catalogo')?.scrollIntoView({ behavior: 'smooth' }); }
  else if (action === 'ai-confirm-order') { aiOpen(true); aiStartOrderFlow(); }
  else if (action === 'ai-buy-now') { if (id) { aiState.proactiveAt = Date.now(); addToCart(id); } aiOpen(true); aiStartOrderFlow(); }
  else if (action === 'ai-remove-item') { if (id) removeFromCart(id); aiOpen(true); aiBotSay(aiCartHTML()); }
  else if (action === 'ai-pay-pix') { aiState.ctx.payment = 'Pix'; aiState.ctx.awaiting = null; aiBotSay(aiFinishOrderHTML()); }
  else if (action === 'ai-pay-other') { aiState.ctx.payment = 'Cartão/Outro (combinar)'; aiState.ctx.awaiting = null; aiBotSay(aiFinishOrderHTML()); }
  else if (action === 'ai-cancel-flow') { aiState.ctx.awaiting = null; aiBotSay(`Beleza 👍 Cancelei o fechamento por aqui. Seu carrinho continua salvo — é só digitar “quero pagar” quando quiser continuar.`); }
}
function aiNotifyOrder(order) {
  aiState.started = true;
  aiState.ctx.lastOrderId = order.id;
  const pixCode = pixPayloadFor(order.total, order.id);
  const html = `🎉 <strong>Compra ${esc(order.id)} criada!</strong><br>Total: <strong>${money(order.total)}</strong><br>
    ${pixCode ? `Pague com Pix — escaneie o QR ou copie o código:<br>${qrImgHTML(pixCode, 200)}<code>${esc(pixCode)}</code>
      <div class="ai-actions"><button class="ai-act pix" data-copy-text="${esc(pixCode)}">📋 Copiar código Pix</button></div>
      <p class="fine">Cole no app do banco e confira ${money(order.total)}. Pagou? A entrega libera sozinha aqui assim que detectar ⚡</p>
      `
      : `Paga pro suporte — assim que detectar, a entrega é automática ⚡`}
    ${aiSupportLink(order)}`;
  aiMsgEl('bot', html);
  aiState.history.push({ role: 'assistant', content: aiStrip(html) });
  aiBumpUnread();
}

/* ---------- Admin: autenticação ---------- */
async function hashPassword(pw, salt) {
  const raw = salt + '::' + pw;
  try {
    if (crypto?.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
      return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
    }
  } catch { /* cai no fallback */ }
  let h = 2166136261;
  for (let r = 0; r < 200; r++) for (let i = 0; i < raw.length; i++) { h ^= raw.charCodeAt(i) + r; h = Math.imul(h, 16777619) >>> 0; }
  return 'fnv' + h.toString(16) + salt;
}
function makeSalt() { try { return [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join(''); } catch { return Math.random().toString(16).slice(2); } }
async function setAdminPassword(pw) { const salt = makeSalt(); return { salt, hash: await hashPassword(pw, salt) }; }
async function checkAdminPassword(pw) { const a = load(K.admin, null); if (!a) return false; return (await hashPassword(pw, a.salt)) === a.hash; }

function showAdminAuth() {
  const has = !!localStorage.getItem(K.admin);
  $('#adminAuthBox').hidden = isLogged();
  $('#adminPanel').hidden = !isLogged();
  $('#setupForm').hidden = has;
  $('#loginForm').hidden = !has || isLogged();
}
function openAdmin() {
  document.body.classList.add('ai-hidden');
  $('#storeView').hidden = true; $('#adminView').hidden = false;
  window.scrollTo({ top: 0 });
  showAdminAuth();
  if (isLogged()) renderAdmin();
}
function closeAdmin() { document.body.classList.remove('ai-hidden'); $('#adminView').hidden = true; $('#storeView').hidden = false; window.scrollTo({ top: 0 }); }

/* ---------- Admin: abas ---------- */
function switchTab(name) {
  $$('.atab').forEach(b => b.classList.toggle('active', b.dataset.atab === name));
  $$('.apane').forEach(p => p.hidden = p.dataset.apane !== name);
}

/* ---------- Admin: render ---------- */
function orderCard(o, statusEditable) {
  const assigned = orderAssignedAccounts(o);
  const contaQty = orderContaQty(o);
  const missing = Math.max(0, contaQty - assigned.length);
  let delivery = '';
  if (contaQty > 0) {
    delivery = `<div class="delivery-box"><strong>${o.status === 'entregue' ? '🔑 Conta entregue automaticamente:' : '🔑 Conta reservada — entregue na hora que pagar:'}</strong>` +
      (assigned.length ? assigned.map(a => `<div class="delivery-line"><pre class="delivery-pre">nick: ${esc(a.nick)}
senha: ${esc(a.password)}</pre><span class="row-gap"><button class="mini-btn" data-copy-text="${esc(`nick: ${a.nick}\nsenha: ${a.password}`)}" data-copy-label="Nick e senha copiados!">📋 Copiar</button>${statusEditable ? `<button class="mini-btn" data-acc-unassign="${a.id}">Liberar conta</button>` : ''}</span></div>`).join('')
        : '<p class="fine">Nenhuma conta do cofre atribuída ainda.</p>') +
      (missing > 0 ? `<p class="fine">⚠️ Faltam ${missing} conta(s) pra este pedido. ${statusEditable ? `<button class="mini-btn" data-acc-assign-order="${o.id}">🎮 Atribuir do cofre agora</button>` : ''} <span class="muted">Se não houver disponível, adicione em 🎮 Contas vinculada a este produto.</span></p>` : '') +
      `</div>`;
  }
  return `<div class="order">
    <div class="order-head"><strong>${esc(o.id)}</strong><span class="status ${esc(o.status)}">${esc(o.status)}</span><small class="muted">${new Date(o.createdAt).toLocaleString('pt-BR')}${o.paidAt ? ` • <strong style="color:#86efac">pago ${new Date(o.paidAt).toLocaleString('pt-BR')}</strong>` : ''}</small></div>
    <p style="margin:.5rem 0">${o.items.map(i => `${esc(i.emoji || '')} ${esc(i.name)} ×${i.qty}`).join('<br>')}</p>
    <p class="muted">👤 ${esc(o.customer.name)} • ✉️ ${esc(o.customer.contact)} • 💚 ${esc(o.customer.payment)}${o.customer.notes ? `<br>📝 ${esc(o.customer.notes)}` : ''}</p>
    ${delivery}
    <div class="row-between" style="margin-top:.6rem"><strong>Total: ${money(o.total)}</strong>
      <span class="row-gap">
        ${statusEditable ? `<select data-order-status="${o.id}">${['pendente','pago','entregue','cancelado'].map(s => `<option ${s === o.status ? 'selected' : ''}>${s}</option>`).join('')}</select>
        <button class="mini-btn danger" data-order-delete="${o.id}">Excluir</button>` : ''}
      </span></div></div>`;
}
function renderAdmin() {
  if (!isLogged()) return;
  $('#stTotal').textContent = products.length;
  $('#stActive').textContent = products.filter(p => p.active).length;
  $('#stOrders').textContent = orders.length;
  const stPend = $('#stPendingInfo');
  if (stPend) stPend.textContent = `${orders.filter(o => o.status === 'pendente').length} aguardando Pix • ${orders.filter(o => o.status === 'entregue').length} entregues`;
  $('#ordersBadge').textContent = orders.filter(o => o.status === 'pendente').length;
  $('#stRevenue').textContent = money(orders.filter(o => ['pago','entregue'].includes(o.status)).reduce((s, o) => s + o.total, 0));
  $('#recentOrders').innerHTML = orders.length ? orders.slice(0, 5).map(o => orderCard(o, false)).join('') : '<p class="muted">Nenhuma venda ainda.</p>';
  $('#adminOrders').innerHTML = orders.length ? orders.map(o => orderCard(o, true)).join('') : '<p class="muted">Nenhuma venda ainda. Quando alguém comprar, a conta do cofre é entregue automaticamente e a venda aparece aqui.</p>';

  $('#adminProductRows').innerHTML = products.length ? products.map(p => `<tr>
    <td><div class="cell"><span class="thumb">${p.image ? `<img src="${esc(p.image)}" alt="">` : esc(p.emoji || '🍎')}</span><div><strong>${esc(p.name)}</strong><br><small class="muted">${esc((p.details || []).slice(0, 2).join(' • '))}</small></div></div></td>
    <td>${CATS[p.category]?.pill || esc(p.category)}</td><td><strong>${money(p.price)}</strong>${p.oldPrice > p.price ? `<br><small class="muted" style="text-decoration:line-through">${money(p.oldPrice)}</small>` : ''}</td>
    <td>${p.stock}</td>
    <td><span class="status ${p.active ? 'on' : 'off'}">${p.active ? 'Ativo' : 'Oculto'}</span></td>
    <td><div class="row-gap">
      <button class="mini-btn" data-edit-id="${p.id}">✏️ Editar</button>
      <button class="mini-btn" data-toggle-id="${p.id}">${p.active ? 'Ocultar' : 'Ativar'}</button>
      <button class="mini-btn danger" data-delete-id="${p.id}">🗑️</button>
    </div></td></tr>`).join('')
    : '<tr><td colspan="6" class="muted">Nenhum produto. Clique em “Adicionar produto”.</td></tr>';

  // preencher configurações
  $('#sStoreName').value = settings.name || '';
  $('#sSupportEmail').value = settings.supportEmail || '';
  $('#sDiscordSupport').value = settings.discordSupport || '';
  $('#sPix').value = settings.pix || '';
  $('#sPixName').value = settings.pixName || '';
  $('#sPixCity').value = settings.pixCity || '';
  $('#sAiEndpoint').value = settings.aiEndpoint || '';
  $('#sAiApiKey').value = settings.aiApiKey || '';
  $('#sPixServerUrl').value = settings.pixServerUrl || '';
  $('#sAiName').value = settings.aiName || '';
  $('#sCouponCode').value = settings.couponCode || '';
  $('#sCouponPct').value = settings.couponPct || '';
  $('#sAnnounce').value = settings.announce || '';
  renderAccounts();
}

/* ---------- Admin: cofre de contas (nick + senha) ---------- */
const accById = id => accounts.find(a => a.id === id);
function adjAccStock(productId, delta) {
  const p = byId(productId);
  if (p) { p.stock = Math.max(0, p.stock + delta); save(K.products, products); }
}
function renderAccounts() {
  if (!isLogged()) return;
  const avail = accounts.filter(a => a.status === 'disponivel' && !a.assignedOrderId).length;
  const badge = $('#accountsBadge'); if (badge) badge.textContent = avail;
  const pill = $('#accCountPill'); if (pill) pill.textContent = `${avail} disponível(is) • ${accounts.length} no cofre`;
  // select de produtos vinculados (preserva a escolha atual do formulário)
  const sel = $('#accProduct');
  const cur = sel ? sel.value : '';
  if (sel) {
    const contaProds = products.filter(p => p.category === 'contas');
    sel.innerHTML = `<option value="">Sem produto — estoque manual</option>` + contaProds.map(p =>
      `<option value="${p.id}">${esc(p.name)} (estoque: ${p.stock})</option>`).join('');
    if (contaProds.some(p => p.id === cur)) sel.value = cur;
  }
  const rows = $('#adminAccountRows'); if (!rows) return;
  rows.innerHTML = accounts.length ? accounts.map(a => {
    const prod = a.productId ? byId(a.productId) : null;
    const disp = a.status === 'disponivel';
    return `<tr>
      <td><div class="cell"><span class="thumb">${esc((a.nick || '?').charAt(0).toUpperCase())}</span>
        <div><strong>${esc(a.nick)}</strong> <span class="acc-pass-val" data-acc-pass="${a.id}">••••••••</span>
        <br><small class="muted">${[a.level ? 'Lv. ' + a.level : '', a.email || ''].filter(Boolean).join(' • ') || '—'}</small>
        ${a.notes ? `<br><small class="muted">${esc(a.notes)}</small>` : ''}</div></div></td>
      <td>${prod ? esc(prod.name) : '<span class="muted">Sem produto vinculado</span>'}</td>
      <td>${disp ? (a.assignedOrderId ? `<span class="status pendente">Reservada p/ ${esc(a.assignedOrderId)}</span>` : '<span class="status on">Disponível</span>') : '<span class="status off">Vendida</span>'}</td>
      <td><div class="row-gap">
        <button class="mini-btn" data-acc-view="${a.id}">👁 Senha</button>
        <button class="mini-btn" data-acc-copy="nick" data-acc-id="${a.id}">📋 Nick</button>
        <button class="mini-btn" data-acc-copy="pass" data-acc-id="${a.id}">📋 Senha</button>
        <button class="mini-btn" data-acc-edit="${a.id}">✏️ Editar</button>
        <button class="mini-btn" data-acc-toggle="${a.id}">${disp ? 'Marcar vendida' : 'Disponível'}</button>
        <button class="mini-btn danger" data-acc-delete="${a.id}">🗑️</button>
      </div></td></tr>`;
  }).join('') : '<tr><td colspan="4" class="muted">Nenhuma conta no cofre ainda. Adicione a primeira conta acima (nick + senha).</td></tr>';
}
function resetAccountForm() {
  $('#accountForm').reset();
  $('#accId').value = ''; $('#accStatus').value = 'disponivel';
  $('#accPass').type = 'password'; $('#accShowPass').checked = false;
  $('#accFormTitle').textContent = '🎮 Adicionar conta à venda';
  $('#saveAccountBtn').textContent = '💾 Salvar conta';
}
function editAccount(id) {
  const a = accById(id); if (!a) return;
  renderAccounts();
  $('#accId').value = a.id; $('#accNick').value = a.nick; $('#accPass').value = a.password;
  $('#accProduct').value = a.productId || ''; $('#accStatus').value = a.status;
  $('#accLevel').value = a.level || ''; $('#accEmail').value = a.email || ''; $('#accNotes').value = a.notes || '';
  $('#accFormTitle').textContent = '✏️ Editar conta';
  $('#saveAccountBtn').textContent = '💾 Salvar alterações';
  switchTab('accounts');
}
function saveAccountForm(e) {
  e.preventDefault();
  const nick = $('#accNick').value.trim();
  const password = $('#accPass').value;
  if (!nick) return toast('Informe o nick da conta.');
  if (!password) return toast('Informe a senha da conta.');
  const data = {
    nick, password,
    productId: $('#accProduct').value || '',
    status: $('#accStatus').value,
    level: $('#accLevel').value.trim(),
    email: $('#accEmail').value.trim(),
    notes: $('#accNotes').value.trim()
  };
  const id = $('#accId').value;
  if (id) {
    const old = accById(id); if (!old) return;
    const wasAvail = old.status === 'disponivel' && !old.assignedOrderId;
    if (old.productId && wasAvail && (old.productId !== data.productId || data.status !== 'disponivel')) adjAccStock(old.productId, -1);
    if (data.productId && data.status === 'disponivel' && !old.assignedOrderId && (old.productId !== data.productId || !wasAvail)) adjAccStock(data.productId, +1);
    Object.assign(old, data);
    toast('✅ Conta atualizada!');
  } else {
    accounts.unshift({ id: uid(), createdAt: new Date().toISOString(), ...data });
    if (data.productId && data.status === 'disponivel') adjAccStock(data.productId, +1);
    toast('✅ Conta salva no cofre!');
  }
  save(K.accounts, accounts); save(K.products, products);
  resetAccountForm(); renderCats(); renderProducts(); renderAccounts(); renderAdmin();
}

/* ---------- Admin: formulário de produto ---------- */
function resetProductForm() {
  $('#productForm').reset();
  $('#pId').value = ''; $('#pStock').value = 1; $('#pActive').checked = true; $('#pTheme').value = 'red';
  $('#formTitle').textContent = '➕ Adicionar novo produto';
  $('#saveProductBtn').textContent = '💾 Salvar produto';
}
function editProduct(id) {
  const p = byId(id); if (!p) return;
  $('#pId').value = p.id; $('#pCategory').value = p.category; $('#pName').value = p.name;
  $('#pPrice').value = p.price; $('#pOldPrice').value = p.oldPrice || ''; $('#pStock').value = p.stock;
  $('#pEmoji').value = p.emoji || ''; $('#pTheme').value = p.theme || 'red'; $('#pBadge').value = p.badge || '';
  $('#pImage').value = p.image || ''; $('#pDesc').value = p.description || '';
  $('#pDetails').value = (p.details || []).join('\n'); $('#pActive').checked = !!p.active;
  $('#formTitle').textContent = '✏️ Editar produto';
  $('#saveProductBtn').textContent = '💾 Salvar alterações';
  switchTab('form');
}
function saveProductForm(e) {
  e.preventDefault();
  const name = $('#pName').value.trim();
  const price = parseFloat($('#pPrice').value);
  const stock = parseInt($('#pStock').value, 10);
  if (!name) return toast('Dê um nome ao produto.');
  if (!(price > 0)) return toast('Informe um preço válido (ex.: 89.90).');
  if (!(stock >= 0)) return toast('Informe o estoque (0 = esgotado).');
  const cat = $('#pCategory').value;
  const data = {
    category: cat, name, price, oldPrice: parseFloat($('#pOldPrice').value) || 0, stock,
    emoji: $('#pEmoji').value.trim() || CATS[cat]?.emoji || '🍎', theme: $('#pTheme').value,
    badge: $('#pBadge').value.trim(), image: $('#pImage').value.trim(),
    description: $('#pDesc').value.trim(),
    details: $('#pDetails').value.split('\n').map(s => s.trim()).filter(Boolean),
    active: $('#pActive').checked
  };
  const id = $('#pId').value;
  if (id) { const i = products.findIndex(p => p.id === id); if (i >= 0) products[i] = { ...products[i], ...data }; toast('✅ Produto atualizado!'); }
  else { products.unshift({ id: uid(), ...data }); toast('✅ Produto adicionado à loja!'); }
  save(K.products, products);
  resetProductForm(); renderCats(); renderProducts(); renderCart(); renderAdmin();
  switchTab('products');
}

/* ---------- Eventos globais ---------- */
document.addEventListener('click', e => {
  const add = e.target.closest('[data-add-id]');
  if (add) { addToCart(add.dataset.addId); if (!$('#productModal').hidden) { $('#productModal').hidden = true; } return; }
  const view = e.target.closest('[data-view-id]');
  if (view) return openProduct(view.dataset.viewId);
  const buyNowBtn = e.target.closest('[data-buy-now]');
  if (buyNowBtn) return buyNow(buyNowBtn.dataset.buyNow);
  const cat = e.target.closest('[data-catlink]');
  if (cat) { filter.cat = cat.dataset.catlink; renderCats(); renderProducts(); return; }
  const pill = e.target.closest('[data-cat]');
  if (pill) { filter.cat = pill.dataset.cat; renderCats(); renderProducts(); return; }
  const aiAct = e.target.closest('[data-ai-action]');
  if (aiAct) return aiHandleAction(aiAct.dataset.aiAction, aiAct);
  const aiAsk = e.target.closest('[data-ai-ask]');
  if (aiAsk) { aiOpen(true); aiSend(aiAsk.dataset.aiAsk); return; }
  const cp = e.target.closest('[data-copy-text]');
  if (cp) return copyText(cp.dataset.copyText, cp.dataset.copyLabel || undefined);
  const rateBtn = e.target.closest('[data-rate]');
  if (rateBtn) {
    const o = orders.find(x => x.id === rateBtn.dataset.rateOrder);
    if (o) {
      o.rating = +rateBtn.dataset.rate;
      const inp = document.getElementById('reviewText-' + o.id);
      o.reviewText = inp ? inp.value.trim().slice(0, 120) : '';
      save(K.orders, orders);
      renderReviews();
      if (!$('#myOrdersModal').hidden) openMyOrders();
      else if (!$('#checkoutModal').hidden) $('#checkoutBody').innerHTML = deliverySuccessHTML(o);
      toast('⭐ Avaliação salva! Obrigado pela confiança.');
    }
    return;
  }
  const q = e.target.closest('[data-qty]');
  if (q) return setQty(q.dataset.id, +q.dataset.qty);
  const rm = e.target.closest('[data-remove-id]');
  if (rm) { cart = cart.filter(c => c.id !== rm.dataset.removeId); save(K.cart, cart); renderCart(); return; }
  const close = e.target.closest('[data-close]');
  if (close) { document.getElementById(close.dataset.close).hidden = true; return; }
  // cofre de contas (área do dono)
  const accView = e.target.closest('[data-acc-view]');
  if (accView) {
    const a = accById(accView.dataset.accView);
    const span = accView.closest('tr')?.querySelector(`[data-acc-pass="${a?.id}"]`);
    if (a && span) {
      const showing = span.textContent !== '••••••••';
      span.textContent = showing ? '••••••••' : a.password;
      accView.textContent = showing ? '👁 Senha' : '🙈 Ocultar';
    }
    return;
  }
  const accCopy = e.target.closest('[data-acc-copy]');
  if (accCopy) {
    const a = accById(accCopy.dataset.accId);
    if (a) copyText(accCopy.dataset.accCopy === 'pass' ? a.password : a.nick, accCopy.dataset.accCopy === 'pass' ? 'Senha copiada!' : 'Nick copiado!');
    return;
  }
  const accEdit = e.target.closest('[data-acc-edit]');
  if (accEdit) return editAccount(accEdit.dataset.accEdit);
  const accToggle = e.target.closest('[data-acc-toggle]');
  if (accToggle) {
    const a = accById(accToggle.dataset.accToggle);
    if (a) {
      const toAvail = a.status !== 'disponivel';
      a.status = toAvail ? 'disponivel' : 'vendida';
      if (a.productId && !a.assignedOrderId) adjAccStock(a.productId, toAvail ? +1 : -1);
      save(K.accounts, accounts); save(K.products, products);
      renderCats(); renderProducts(); renderAccounts(); renderAdmin();
      toast(toAvail ? 'Conta marcada como disponível.' : 'Conta marcada como vendida. Estoque atualizado.');
    }
    return;
  }
  const accDel = e.target.closest('[data-acc-delete]');
  if (accDel) {
    const a = accById(accDel.dataset.accDelete);
    if (a && confirm(`Excluir a conta "${a.nick}" do cofre?`)) {
      if (a.productId && a.status === 'disponivel' && !a.assignedOrderId) adjAccStock(a.productId, -1);
      accounts = accounts.filter(x => x.id !== a.id);
      save(K.accounts, accounts); save(K.products, products);
      if ($('#accId').value === a.id) resetAccountForm();
      renderCats(); renderProducts(); renderAccounts(); renderAdmin();
      toast('Conta excluída do cofre.');
    }
    return;
  }
  const accAssign = e.target.closest('[data-acc-assign-order]');
  if (accAssign) {
    const o = orders.find(x => x.id === accAssign.dataset.accAssignOrder);
    if (o) {
      const n = assignAccountsForOrder(o);
      renderAccounts(); renderAdmin();
      toast(n ? `🎮 ${n} conta(s) atribuída(s) ao pedido ${o.id}!` : 'Nenhuma conta disponível no cofre pra atribuir — adicione em 🎮 Contas.');
    }
    return;
  }
  const accUnassign = e.target.closest('[data-acc-unassign]');
  if (accUnassign) {
    const a = accById(accUnassign.dataset.accUnassign);
    if (a) {
      const oid = a.assignedOrderId;
      a.assignedOrderId = '';
      
      save(K.accounts, accounts); save(K.products, products);
      renderCats(); renderProducts(); renderAccounts(); renderAdmin();
      toast(`Conta ${a.nick} liberada${oid ? ` do pedido ${oid}` : ''} e devolvida ao cofre.`);
    }
    return;
  }
  // admin
  const ed = e.target.closest('[data-edit-id]');
  if (ed) return editProduct(ed.dataset.editId);
  const tg = e.target.closest('[data-toggle-id]');
  if (tg) { const p = byId(tg.dataset.toggleId); if (p) { p.active = !p.active; save(K.products, products); renderCats(); renderProducts(); renderAdmin(); toast(p.active ? 'Produto ativado.' : 'Produto ocultado da loja.'); } return; }
  const del = e.target.closest('[data-delete-id]');
  if (del) { const p = byId(del.dataset.deleteId); if (p && confirm(`Excluir "${p.name}" da loja?`)) { products = products.filter(x => x.id !== p.id); cart = cart.filter(c => c.id !== p.id); save(K.products, products); save(K.cart, cart); renderCats(); renderProducts(); renderCart(); renderAdmin(); toast('Produto excluído.'); } return; }
  const od = e.target.closest('[data-order-delete]');
  if (od) { if (confirm('Excluir este pedido? As contas reservadas pra ele voltam ao cofre.')) { accounts.forEach(a => { if (a.assignedOrderId === od.dataset.orderDelete) { a.assignedOrderId = '';  } }); save(K.accounts, accounts); save(K.products, products); orders = orders.filter(o => o.id !== od.dataset.orderDelete); save(K.orders, orders); renderCats(); renderProducts(); renderAdmin(); } return; }
  const tab = e.target.closest('[data-atab]');
  if (tab) return switchTab(tab.dataset.atab);
});
document.addEventListener('change', e => {
  const sel = e.target.closest('[data-order-status]');
  if (sel) {
    const o = orders.find(x => x.id === sel.dataset.orderStatus);
    if (o) {
      o.status = sel.value; save(K.orders, orders);
      let msg = 'Status do pedido atualizado.';
      if (sel.value === 'cancelado') {
        let freed = 0;
        accounts.forEach(a => { if (a.assignedOrderId === o.id) { a.assignedOrderId = ''; freed++;  } });
        if (freed) { save(K.accounts, accounts); msg = `Pedido cancelado. ${freed} conta(s) liberada(s) de volta ao cofre (o estoque nunca tinha baixado).`; }
      }
      if (sel.value === 'entregue') {
        let sold = 0;
        accounts.forEach(a => { if (a.assignedOrderId === o.id && a.status !== 'vendida') { a.status = 'vendida'; sold++; } });
        if (sold) { save(K.accounts, accounts); msg = `Pedido entregue! ${sold} conta(s) marcada(s) como vendida(s) no cofre.`; }
      }
      renderAdmin(); toast(msg);
    }
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') { $$('.modal-wrap').forEach(m => m.hidden = true); openCart(false); const p = $('#aiPanel'); if (p && !p.hidden) aiOpen(false); } });
$$('.modal-wrap').forEach(m => m.addEventListener('click', e => { if (e.target === m) m.hidden = true; }));

/* Loja: busca / ordenação / carrinho */
$('#searchInput').addEventListener('input', e => { filter.query = e.target.value; renderProducts(); });
$('#sortSelect').addEventListener('change', e => { filter.sort = e.target.value; renderProducts(); });
$('#clearFiltersBtn').addEventListener('click', () => { filter.cat = 'todos'; filter.query = ''; $('#searchInput').value = ''; renderCats(); renderProducts(); });
$('#openCartBtn').addEventListener('click', () => openCart(true));
$('#closeCartBtn').addEventListener('click', () => openCart(false));
$('#overlay').addEventListener('click', () => openCart(false));
$('#checkoutBtn').addEventListener('click', openCheckout);
$('#myOrdersBtn').addEventListener('click', openMyOrders);
$('#applyCouponBtn').addEventListener('click', () => {
  const code = $('#couponInput').value.trim().toUpperCase();
  if (!(settings.couponCode || '').trim()) return toast('A loja não está com cupom ativo no momento.');
  if (!code) return toast('Digite o cupom.');
  if (code === (settings.couponCode || '').trim().toUpperCase()) {
    appliedCoupon = { code }; save('bf_coupon_v1', appliedCoupon); renderCart();
    toast(`🎟️ Cupom aplicado: ${settings.couponPct}% OFF!`);
  } else toast('❌ Cupom inválido.');
});
$('#logoHome').addEventListener('click', e => { e.preventDefault(); closeAdmin(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
$('#menuBtn').addEventListener('click', () => $('.nav').classList.toggle('open'));
$('.nav').addEventListener('click', e => { if (e.target.closest('a')) $('.nav').classList.remove('open'); });

/* Admin: entrar / sair */
$('#openAdminBtn').addEventListener('click', openAdmin);
$('#backToStoreBtn').addEventListener('click', closeAdmin);
$('#logoutBtn').addEventListener('click', () => { sessionStorage.removeItem(K.session); showAdminAuth(); toast('Você saiu do painel.'); });

$('#setupForm').addEventListener('submit', async e => {
  e.preventDefault();
  const p1 = $('#setupPass').value, p2 = $('#setupPass2').value;
  if (p1.length < 6) return toast('A senha precisa de pelo menos 6 caracteres.');
  if (p1 !== p2) return toast('As senhas não conferem.');
  save(K.admin, await setAdminPassword(p1));
  sessionStorage.setItem(K.session, '1');
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  showAdminAuth(); renderAdmin(); switchTab('dashboard');
  toast('🔐 Senha criada! Bem-vindo ao painel do dono.');
});
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const ok = await checkAdminPassword($('#loginPass').value);
  if (!ok) { $('#loginError').textContent = '❌ Senha incorreta. Tente de novo.'; $('#loginPass').value = ''; return; }
  $('#loginError').textContent = '';
  sessionStorage.setItem(K.session, '1');
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  showAdminAuth(); renderAdmin(); switchTab('dashboard');
  toast('👋 Bem-vindo ao painel do dono!');
});

/* Admin: produto / configurações / senha / backup */
$('#productForm').addEventListener('submit', saveProductForm);
$('#accountForm').addEventListener('submit', saveAccountForm);
$('#cancelAccBtn').addEventListener('click', resetAccountForm);
$('#accShowPass').addEventListener('change', e => { $('#accPass').type = e.target.checked ? 'text' : 'password'; });
$('#cancelEditBtn').addEventListener('click', () => { resetProductForm(); switchTab('products'); });
$('#newProductBtn').addEventListener('click', () => { resetProductForm(); switchTab('form'); });
$('#settingsForm').addEventListener('submit', e => {
  e.preventDefault();
  settings = { name: $('#sStoreName').value.trim() || 'nexusvendas.com', supportEmail: $('#sSupportEmail').value.trim(), discordSupport: $('#sDiscordSupport').value.trim(), pix: $('#sPix').value.trim(), pixName: $('#sPixName').value.trim(), pixCity: $('#sPixCity').value.trim(), aiEndpoint: $('#sAiEndpoint').value.trim(), aiApiKey: $('#sAiApiKey').value.trim(), pixServerUrl: $('#sPixServerUrl').value.trim(), aiName: $('#sAiName').value.trim() || 'Miguel', couponCode: $('#sCouponCode').value.trim(), couponPct: parseFloat($('#sCouponPct').value) || 0, announce: $('#sAnnounce').value.trim(), _pixV1: 1, _catsV1: 1, _emailV1: 1, _nameV1: 1, _storeNameV1: 1, _storeNameV2: 1, _stockV1: 1 };
  save(K.settings, settings); applySettings(); toast('✅ Configurações salvas!');
});
$('#changePassForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!(await checkAdminPassword($('#cpCurrent').value))) return toast('Senha atual incorreta.');
  const nw = $('#cpNew').value;
  if (nw.length < 6) return toast('A nova senha precisa de pelo menos 6 caracteres.');
  save(K.admin, await setAdminPassword(nw));
  e.target.reset(); toast('🔑 Senha do dono trocada com sucesso!');
});
$('#exportBtn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify({ products, orders, settings, accounts }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'nexusvendas-backup.json'; a.click(); URL.revokeObjectURL(a.href);
});
$('#importFile').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const data = JSON.parse(r.result);
      if (!Array.isArray(data.products)) throw new Error('formato');
      products = data.products; if (Array.isArray(data.orders)) orders = data.orders;
      if (Array.isArray(data.accounts)) { accounts = data.accounts; save(K.accounts, accounts); }
      if (data.settings) { settings = Object.assign(settings, data.settings); save(K.settings, settings); }
      save(K.products, products); save(K.orders, orders);
      applySettings(); renderCats(); renderProducts(); renderCart(); renderAdmin();
      toast('✅ Backup importado com sucesso!');
    } catch { toast('❌ Arquivo inválido. Use um backup exportado por esta loja.'); }
  };
  r.readAsText(f); e.target.value = '';
});

/* Assistente IA: abrir/fechar, enviar e pagar pelo chat */
$('#aiFab').addEventListener('click', () => aiOpen(true));
$('#openAiBtn').addEventListener('click', () => aiOpen(true));
$('#aiClose').addEventListener('click', () => aiOpen(false));
$('#aiForm').addEventListener('submit', e => {
  e.preventDefault();
  const v = $('#aiInput').value.trim(); if (!v) return;
  $('#aiInput').value = ''; aiSend(v);
});
$('#aiPayBtn').addEventListener('click', async () => {
  openCart(false); aiOpen(true);
  await aiDelay(350);
  aiBotSay(aiPaymentHTML());
});

/* ---------- Início ---------- */
applySettings();
renderCats();
renderProducts();
renderCart();
renderReviews();
checkPendingsViaServer(); // pagou com a aba fechada? libera sozinho ao voltar
/* Countdown das ofertas (até meia-noite) */
(function promoCountdown() {
  const el = $('#promoTimer'); if (!el) return;
  const tick = () => {
    const now = new Date();
    const end = new Date(now); end.setHours(23, 59, 59, 999);
    let s = Math.max(0, Math.floor((end - now) / 1000));
    const hh = String(Math.floor(s / 3600)).padStart(2, '0');
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    el.textContent = `${hh}:${mm}:${ss}`;
  };
  tick(); setInterval(tick, 1000);
})();
if (location.hash === '#admin') openAdmin();
