"use strict";

// СайтCRM — статическая демо-версия для GitHub Pages.
// Данные хранятся в localStorage браузера, сервер не требуется.

const STATUSES = [
  ["new", "Заявка"], ["negotiation", "Обсуждение"], ["design", "Дизайн"],
  ["development", "Разработка"], ["testing", "Тестирование"],
  ["delivered", "Сдан"], ["cancelled", "Отменён"]
];
const STATUS_LABELS = Object.fromEntries(STATUSES);
const ACTIVE_STATUSES = STATUSES.map(s => s[0]).filter(s => s !== "delivered" && s !== "cancelled");
const SITE_TYPES = ["Лендинг", "Корпоративный сайт", "Интернет-магазин", "Сайт-визитка", "Другое"];
const PAYMENT_METHODS = ["Наличные", "Карта", "Перевод на счёт", "Криптовалюта", "Другое"];
const ROLES = { admin: "Администратор", manager: "Менеджер", developer: "Разработчик" };
const STORE_KEY = "sitecrm_demo_v1";
const SESSION_KEY = "sitecrm_demo_session";

// ---------- Утилиты ----------
function isoLocal(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function d(offset) { const t = new Date(); t.setDate(t.getDate() + offset); return isoLocal(t); }
const todayISO = () => isoLocal(new Date());
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = v => Math.round(Number(v) || 0).toLocaleString("ru-RU") + " ₽";
const datefmt = iso => iso ? String(iso).slice(0, 10).split("-").reverse().join(".") : "—";
const num = v => { const n = parseFloat(String(v ?? "0").replace(",", ".").replace(/\s/g, "")); return isNaN(n) ? 0 : n; };

// ---------- Данные ----------
function seedData() {
  return {
    seq: 100,
    users: [
      { id: 1, username: "admin", password: "admin123", full_name: "Администратор", role: "admin" },
      { id: 2, username: "maria", password: "maria123", full_name: "Мария Соколова", role: "manager" },
      { id: 3, username: "ivan", password: "ivan123", full_name: "Иван Петров", role: "developer" },
      { id: 4, username: "olga", password: "olga123", full_name: "Ольга Лебедева", role: "developer" }
    ],
    clients: [
      { id: 1, name: "Алексей Смирнов", company: "Кофейня «Утро»", phone: "+7 900 123-45-67", email: "smirnov@utro.coffee", telegram: "@smirnov_coffee", notes: "Хочет лендинг для новой точки", created_at: d(-40) },
      { id: 2, name: "Екатерина Волкова", company: "Студия йоги «Баланс»", phone: "+7 911 234-56-78", email: "kate@balance-yoga.ru", telegram: "@kate_balance", notes: "Нужен сайт с расписанием занятий", created_at: d(-32) },
      { id: 3, name: "Дмитрий Козлов", company: "Автосервис «Мотор»", phone: "+7 922 345-67-89", email: "motor@service.ru", telegram: "", notes: "Постоянный клиент, второй заказ", created_at: d(-25) },
      { id: 4, name: "Анна Морозова", company: "Цветы «Лепесток»", phone: "+7 933 456-78-90", email: "anna@lepestok.shop", telegram: "@anna_flowers", notes: "Интернет-магазин с доставкой", created_at: d(-18) },
      { id: 5, name: "Сергей Никитин", company: "Барбершоп «Бритва»", phone: "+7 944 567-89-01", email: "sergey@britva.barber", telegram: "@britva_barber", notes: "", created_at: d(-10) },
      { id: 6, name: "Ольга Павлова", company: "Кондитерская «Сладко»", phone: "+7 955 678-90-12", email: "olga@sladko.ru", telegram: "", notes: "Обсуждаем бюджет", created_at: d(-4) }
    ],
    orders: [
      { id: 1, client_id: 1, title: "Лендинг кофейни «Утро»", description: "Одностраничник с меню и картой проезда", site_type: "Лендинг", price: 45000, deadline: d(-3), status: "delivered", assignee_id: 3, created_at: d(-38) },
      { id: 2, client_id: 2, title: "Сайт студии йоги", description: "Многостраничный сайт с расписанием и записью", site_type: "Корпоративный сайт", price: 90000, deadline: d(6), status: "development", assignee_id: 4, created_at: d(-30) },
      { id: 3, client_id: 3, title: "Сайт автосервиса", description: "Каталог услуг, форма записи на ремонт", site_type: "Корпоративный сайт", price: 70000, deadline: d(-2), status: "testing", assignee_id: 3, created_at: d(-24) },
      { id: 4, client_id: 4, title: "Интернет-магазин цветов", description: "Каталог, корзина, онлайн-оплата", site_type: "Интернет-магазин", price: 150000, deadline: d(25), status: "design", assignee_id: 4, created_at: d(-16) },
      { id: 5, client_id: 5, title: "Сайт-визитка барбершопа", description: "Простой сайт с ценами и записью", site_type: "Сайт-визитка", price: 25000, deadline: d(12), status: "negotiation", assignee_id: 2, created_at: d(-9) },
      { id: 6, client_id: 6, title: "Лендинг кондитерской", description: "Витрина тортов с формой заказа", site_type: "Лендинг", price: 40000, deadline: d(30), status: "new", assignee_id: null, created_at: d(-3) },
      { id: 7, client_id: 1, title: "Редизайн страницы меню", description: "Обновить меню и добавить сезонные напитки", site_type: "Другое", price: 15000, deadline: d(18), status: "new", assignee_id: null, created_at: d(-1) }
    ],
    payments: [
      { id: 1, order_id: 1, amount: 45000, paid_at: d(-35), method: "Перевод на счёт", comment: "Полная оплата" },
      { id: 2, order_id: 2, amount: 45000, paid_at: d(-28), method: "Карта", comment: "Предоплата 50%" },
      { id: 3, order_id: 3, amount: 35000, paid_at: d(-20), method: "Наличные", comment: "Предоплата 50%" },
      { id: 4, order_id: 4, amount: 75000, paid_at: d(-12), method: "Перевод на счёт", comment: "Предоплата 50%" },
      { id: 5, order_id: 5, amount: 10000, paid_at: d(-6), method: "Карта", comment: "Задаток" }
    ]
  };
}

let db;
try { db = JSON.parse(localStorage.getItem(STORE_KEY)); } catch (e) { db = null; }
if (!db || !Array.isArray(db.users)) { db = seedData(); }
function save() { localStorage.setItem(STORE_KEY, JSON.stringify(db)); }
save();

let session = Number(localStorage.getItem(SESSION_KEY)) || null;
const currentUser = () => db.users.find(u => u.id === session) || null;
const canManage = () => { const u = currentUser(); return !!u && (u.role === "admin" || u.role === "manager"); };

const clientById = id => db.clients.find(c => c.id === Number(id));
const orderById = id => db.orders.find(o => o.id === Number(id));
const userById = id => db.users.find(u => u.id === Number(id));
const paidFor = oid => db.payments.filter(p => p.order_id === oid).reduce((s, p) => s + p.amount, 0);
const nextId = () => ++db.seq;

let flashes = [];
const flash = (msg, cat) => flashes.push({ msg, cat: cat || "success" });
let loginError = "";
const filters = { clients: "", orders: { q: "", status: "", assignee: "" }, finance: "" };

// ---------- Общие элементы ----------
const statusBadge = s => `<span class="badge badge-${esc(s)}">${esc(STATUS_LABELS[s] || s)}</span>`;
function deadlineSpan(deadline, status) {
  if (!deadline) return '<span class="muted">—</span>';
  if (deadline < todayISO() && !["delivered", "cancelled"].includes(status))
    return `<span class="deadline overdue" title="Дедлайн прошёл">${datefmt(deadline)} ⚠</span>`;
  return `<span class="deadline">${datefmt(deadline)}</span>`;
}
const assigneeName = o => { const u = userById(o.assignee_id); return u ? esc(u.full_name) : "—"; };

function layout(title, active, content) {
  const u = currentUser();
  const items = [["dashboard", "📊", "Дашборд"], ["clients", "👥", "Клиенты"], ["orders", "📋", "Заказы"], ["kanban", "🗂️", "Канбан"]];
  if (canManage()) items.push(["finance", "💰", "Финансы"]);
  if (u.role === "admin") items.push(["team", "⚙️", "Команда"]);
  const nav = items.map(([key, ico, label]) =>
    `<a href="#/${key}" class="${active === key ? "active" : ""}"><span class="nav-ico">${ico}</span> ${label}</a>`).join("");
  const flashHtml = flashes.length
    ? `<div class="flashes">${flashes.map(f => `<div class="flash flash-${esc(f.cat)}">${esc(f.msg)}</div>`).join("")}</div>` : "";
  flashes = [];
  return `
<div class="layout">
  <aside class="sidebar">
    <div class="brand"><span class="brand-logo">◆</span> СайтCRM</div>
    <nav class="nav">${nav}</nav>
    <div class="sidebar-footer">
      CRM для веб-студии · демо<br>
      <button class="btn btn-ghost btn-sm" data-action="reset-demo" style="margin-top:8px">Сбросить демо-данные</button>
    </div>
  </aside>
  <div class="main">
    <header class="topbar">
      <div class="topbar-title">${esc(title)}</div>
      <div class="topbar-user">
        <span class="topbar-name">${esc(u.full_name)}</span>
        <span class="role-badge">${esc(ROLES[u.role])}</span>
        <button class="btn btn-ghost btn-sm" data-action="logout">Выйти</button>
      </div>
    </header>
    <main class="content">${flashHtml}${content}</main>
  </div>
</div>`;
}

function errorPage(code, message) {
  return `<div class="login-card" style="text-align:center;margin:40px auto">
    <div class="error-code">${code}</div><p>${esc(message)}</p>
    <a class="btn btn-primary" href="#/dashboard">На главную</a></div>`;
}

// ---------- Страницы ----------
function loginPage() {
  return `
<div class="login-card">
  <div class="brand login-brand"><span class="brand-logo">◆</span> СайтCRM</div>
  <p class="login-sub">CRM для вашей веб-студии: клиенты, заказы, сроки и оплаты в одном месте.</p>
  ${loginError ? `<div class="flash flash-error">${esc(loginError)}</div>` : ""}
  <form data-form="login" class="login-form">
    <label>Логин<input type="text" name="username" autofocus required autocomplete="username"></label>
    <label>Пароль<input type="password" name="password" required autocomplete="current-password"></label>
    <button type="submit" class="btn btn-primary btn-block">Войти</button>
  </form>
  <div class="login-hint">
    Демо-доступ: <code>admin / admin123</code> · <code>maria / maria123</code> (менеджер) · <code>ivan / ivan123</code> (разработчик)<br><br>
    Демо-версия для GitHub Pages: все данные хранятся только в вашем браузере.
  </div>
</div>`;
}

function dashboardPage() {
  const today = todayISO();
  const monthStart = today.slice(0, 8) + "01";
  const isActive = o => ACTIVE_STATUSES.includes(o.status);
  const activeCount = db.orders.filter(isActive).length;
  const monthRevenue = db.payments.filter(p => p.paid_at >= monthStart).reduce((s, p) => s + p.amount, 0);
  const totalRevenue = db.payments.reduce((s, p) => s + p.amount, 0);
  const overdue = db.orders.filter(o => isActive(o) && o.deadline && o.deadline < today).length;
  const upcoming = db.orders.filter(o => isActive(o) && o.deadline && o.deadline <= d(7))
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
  const recent = [...db.payments].sort((a, b) => b.paid_at.localeCompare(a.paid_at) || b.id - a.id).slice(0, 6);

  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = m.getFullYear() + "-" + String(m.getMonth() + 1).padStart(2, "0");
    const total = db.payments.filter(p => p.paid_at.slice(0, 7) === key).reduce((s, p) => s + p.amount, 0);
    months.push({ label: String(m.getMonth() + 1).padStart(2, "0") + "." + m.getFullYear(), total });
  }
  const max = Math.max(...months.map(m => m.total), 1);
  months.forEach(m => m.height = Math.max(4, Math.round(m.total / max * 100)));

  const upcomingHtml = upcoming.length ? `<ul class="list">${upcoming.map(o => {
    const c = clientById(o.client_id);
    return `<li><span><a href="#/orders/${o.id}">${esc(o.title)}</a> <span class="muted">· ${esc(c ? c.name : "—")}</span></span>${deadlineSpan(o.deadline, o.status)}</li>`;
  }).join("")}</ul>` : '<p class="muted">На ближайшую неделю дедлайнов нет.</p>';

  const paymentsHtml = recent.length ? `<div class="table-wrap"><table class="table">
    <thead><tr><th>Дата</th><th>Заказ</th><th>Клиент</th><th>Способ</th><th>Сумма</th></tr></thead>
    <tbody>${recent.map(p => {
      const o = orderById(p.order_id); const c = o ? clientById(o.client_id) : null;
      return `<tr><td>${datefmt(p.paid_at)}</td><td><a href="#/orders/${p.order_id}">${esc(o ? o.title : "—")}</a></td><td>${esc(c ? c.name : "—")}</td><td>${esc(p.method)}</td><td><strong>${money(p.amount)}</strong></td></tr>`;
    }).join("")}</tbody></table></div>` : '<p class="muted">Оплат пока нет.</p>';

  return `
<div class="stats-grid">
  <div class="stat-card"><div class="stat-label">Активные заказы</div><div class="stat-value">${activeCount}</div></div>
  <div class="stat-card"><div class="stat-label">Выручка за месяц</div><div class="stat-value">${money(monthRevenue)}</div></div>
  <div class="stat-card"><div class="stat-label">Выручка всего</div><div class="stat-value">${money(totalRevenue)}</div></div>
  <div class="stat-card ${overdue ? "stat-danger" : ""}"><div class="stat-label">Просроченные дедлайны</div><div class="stat-value">${overdue}</div></div>
</div>
<div class="grid-2">
  <section class="card"><h2>Выручка по месяцам</h2>
    <div class="chart">${months.map(m => `<div class="chart-col" title="${m.label}: ${money(m.total)}"><div class="chart-bar" style="height:${m.height}%"></div><div class="chart-label">${m.label}</div></div>`).join("")}</div>
  </section>
  <section class="card"><h2>Ближайшие дедлайны (7 дней)</h2>${upcomingHtml}</section>
</div>
<section class="card"><h2>Последние оплаты</h2>${paymentsHtml}</section>`;
}

function clientsPage() {
  const q = filters.clients.trim().toLowerCase();
  let rows = [...db.clients].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id);
  if (q) rows = rows.filter(c => [c.name, c.company, c.phone, c.email].some(v => (v || "").toLowerCase().includes(q)));
  const body = rows.length ? `<div class="table-wrap"><table class="table">
    <thead><tr><th>Клиент</th><th>Контакты</th><th>Заказы</th><th>Сумма заказов</th><th>Добавлен</th><th></th></tr></thead>
    <tbody>${rows.map(c => {
      const orders = db.orders.filter(o => o.client_id === c.id);
      const total = orders.reduce((s, o) => s + o.price, 0);
      return `<tr>
        <td><a href="#/clients/${c.id}"><strong>${esc(c.name)}</strong></a>${c.company ? `<div class="muted">${esc(c.company)}</div>` : ""}</td>
        <td>${c.phone ? `<div>${esc(c.phone)}</div>` : ""}${c.email ? `<div class="muted">${esc(c.email)}</div>` : ""}${c.telegram ? `<div class="muted">${esc(c.telegram)}</div>` : ""}${!c.phone && !c.email && !c.telegram ? '<span class="muted">—</span>' : ""}</td>
        <td>${orders.length}</td><td>${money(total)}</td><td>${datefmt(c.created_at)}</td>
        <td><div class="actions">
          <a class="btn btn-ghost btn-sm" href="#/clients/${c.id}">Открыть</a>
          ${canManage() ? `<a class="btn btn-ghost btn-sm" href="#/clients/${c.id}/edit">Изменить</a>
          <button class="btn btn-danger btn-sm" data-action="del-client" data-id="${c.id}">Удалить</button>` : ""}
        </div></td></tr>`;
    }).join("")}</tbody></table></div>` : '<p class="muted">Клиенты не найдены.</p>';

  return `
<div class="toolbar">
  <form data-form="client-search" class="filters">
    <input type="search" name="q" value="${esc(filters.clients)}" placeholder="Поиск: имя, компания, телефон, email">
    <button class="btn btn-ghost" type="submit">Найти</button>
    ${filters.clients ? '<a class="btn btn-ghost" href="#/clients" data-action="clear-client-search">Сбросить</a>' : ""}
  </form>
  <div class="spacer"></div>
  ${canManage() ? '<a class="btn btn-primary" href="#/clients/new">+ Клиент</a>' : ""}
</div>
<div class="card">${body}</div>`;
}

function clientDetailPage(id) {
  const c = clientById(id);
  if (!c) return { title: "Ошибка", html: errorPage(404, "Клиент не найден.") };
  const orders = db.orders.filter(o => o.client_id === c.id).sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id);
  const total = orders.reduce((s, o) => s + o.price, 0);
  const paid = orders.reduce((s, o) => s + paidFor(o.id), 0);
  const ordersHtml = orders.length ? `<div class="table-wrap"><table class="table">
    <thead><tr><th>Заказ</th><th>Статус</th><th>Дедлайн</th><th>Стоимость</th><th>Оплачено</th><th>Исполнитель</th></tr></thead>
    <tbody>${orders.map(o => `<tr>
      <td><a href="#/orders/${o.id}">${esc(o.title)}</a><div class="muted">${esc(o.site_type)}</div></td>
      <td>${statusBadge(o.status)}</td><td>${deadlineSpan(o.deadline, o.status)}</td>
      <td>${money(o.price)}</td><td>${money(paidFor(o.id))}</td><td>${assigneeName(o)}</td></tr>`).join("")}</tbody></table></div>`
    : '<p class="muted">У клиента пока нет заказов.</p>';

  return {
    title: c.name,
    html: `
<div class="page-head">
  <div class="muted">${esc(c.company || "Частный клиент")} · добавлен ${datefmt(c.created_at)}</div>
  <div class="actions">${canManage() ? `
    <a class="btn btn-primary" href="#/orders/new?client=${c.id}">+ Заказ</a>
    <a class="btn btn-ghost" href="#/clients/${c.id}/edit">Изменить</a>
    <button class="btn btn-danger" data-action="del-client" data-id="${c.id}">Удалить</button>` : ""}
  </div>
</div>
<div class="card"><h2>Контакты</h2>
  <div class="detail-grid">
    <div class="detail-item"><div class="detail-label">Телефон</div>${esc(c.phone || "—")}</div>
    <div class="detail-item"><div class="detail-label">Email</div>${esc(c.email || "—")}</div>
    <div class="detail-item"><div class="detail-label">Telegram</div>${esc(c.telegram || "—")}</div>
  </div>
  ${c.notes ? `<div class="detail-notes"><div class="detail-label">Заметки</div>${esc(c.notes)}</div>` : ""}
</div>
<div class="stats-grid">
  <div class="stat-card"><div class="stat-label">Сумма заказов</div><div class="stat-value">${money(total)}</div></div>
  <div class="stat-card"><div class="stat-label">Оплачено</div><div class="stat-value">${money(paid)}</div></div>
  <div class="stat-card"><div class="stat-label">Остаток</div><div class="stat-value">${money(total - paid)}</div></div>
</div>
<div class="card"><h2>Заказы клиента</h2>${ordersHtml}</div>`
  };
}

function clientFormPage(id) {
  const c = id ? clientById(id) : null;
  if (id && !c) return { title: "Ошибка", html: errorPage(404, "Клиент не найден.") };
  const v = k => esc(c ? c[k] || "" : "");
  return {
    title: c ? "Редактирование клиента" : "Новый клиент",
    html: `
<div class="card form-card">
  <form data-form="client" data-id="${c ? c.id : ""}" class="form-grid">
    <label class="form-field">Имя *<input type="text" name="name" required value="${v("name")}"></label>
    <label class="form-field">Компания<input type="text" name="company" value="${v("company")}"></label>
    <label class="form-field">Телефон<input type="tel" name="phone" value="${v("phone")}"></label>
    <label class="form-field">Email<input type="email" name="email" value="${v("email")}"></label>
    <label class="form-field">Telegram<input type="text" name="telegram" placeholder="@username" value="${v("telegram")}"></label>
    <label class="form-field full">Заметки<textarea name="notes">${v("notes")}</textarea></label>
    <div class="form-actions full">
      <button class="btn btn-primary" type="submit">${c ? "Сохранить" : "Добавить клиента"}</button>
      <a class="btn btn-ghost" href="${c ? "#/clients/" + c.id : "#/clients"}">Отмена</a>
    </div>
  </form>
</div>`
  };
}

function ordersPage() {
  const f = filters.orders;
  const q = f.q.trim().toLowerCase();
  let rows = db.orders.map(o => ({ o, c: clientById(o.client_id) }))
    .filter(({ o, c }) => (!f.status || o.status === f.status)
      && (!f.assignee || String(o.assignee_id) === f.assignee)
      && (!q || o.title.toLowerCase().includes(q) || (c && (c.name + " " + c.company).toLowerCase().includes(q))))
    .sort((a, b) => b.o.created_at.localeCompare(a.o.created_at) || b.o.id - a.o.id);

  const body = rows.length ? `<div class="table-wrap"><table class="table">
    <thead><tr><th>Заказ</th><th>Клиент</th><th>Статус</th><th>Дедлайн</th><th>Стоимость</th><th>Оплачено</th><th>Исполнитель</th><th></th></tr></thead>
    <tbody>${rows.map(({ o, c }) => {
      const paid = paidFor(o.id);
      return `<tr>
        <td><a href="#/orders/${o.id}"><strong>${esc(o.title)}</strong></a><div class="muted">${esc(o.site_type)}</div></td>
        <td>${c ? `<a href="#/clients/${c.id}">${esc(c.name)}</a>${c.company ? `<div class="muted">${esc(c.company)}</div>` : ""}` : "—"}</td>
        <td>${statusBadge(o.status)}</td><td>${deadlineSpan(o.deadline, o.status)}</td>
        <td>${money(o.price)}</td>
        <td>${money(paid)}${o.price > 0 && paid < o.price ? `<div class="muted">остаток ${money(o.price - paid)}</div>` : ""}</td>
        <td>${assigneeName(o)}</td>
        <td><div class="actions">
          <a class="btn btn-ghost btn-sm" href="#/orders/${o.id}">Открыть</a>
          ${canManage() ? `<a class="btn btn-ghost btn-sm" href="#/orders/${o.id}/edit">Изменить</a>
          <button class="btn btn-danger btn-sm" data-action="del-order" data-id="${o.id}">Удалить</button>` : ""}
        </div></td></tr>`;
    }).join("")}</tbody></table></div>` : '<p class="muted">Заказы не найдены.</p>';

  const team = [...db.users].sort((a, b) => a.full_name.localeCompare(b.full_name));
  return `
<div class="toolbar">
  <form data-form="order-filter" class="filters">
    <input type="search" name="q" value="${esc(f.q)}" placeholder="Поиск: заказ или клиент">
    <select name="status" data-autosubmit>
      <option value="">Все статусы</option>
      ${STATUSES.map(([s, l]) => `<option value="${s}" ${f.status === s ? "selected" : ""}>${l}</option>`).join("")}
    </select>
    <select name="assignee" data-autosubmit>
      <option value="">Все исполнители</option>
      ${team.map(u => `<option value="${u.id}" ${f.assignee === String(u.id) ? "selected" : ""}>${esc(u.full_name)}</option>`).join("")}
    </select>
    <button class="btn btn-ghost" type="submit">Найти</button>
    ${f.q || f.status || f.assignee ? '<a class="btn btn-ghost" href="#/orders" data-action="clear-order-filter">Сбросить</a>' : ""}
  </form>
  <div class="spacer"></div>
  ${canManage() ? '<a class="btn btn-primary" href="#/orders/new">+ Заказ</a>' : ""}
</div>
<div class="card">${body}</div>`;
}

function orderDetailPage(id) {
  const o = orderById(id);
  if (!o) return { title: "Ошибка", html: errorPage(404, "Заказ не найден.") };
  const c = clientById(o.client_id);
  const payments = db.payments.filter(p => p.order_id === o.id).sort((a, b) => b.paid_at.localeCompare(a.paid_at) || b.id - a.id);
  const paid = paidFor(o.id);
  const balance = o.price - paid;
  const u = currentUser();
  const canEditStatus = canManage() || o.assignee_id === u.id;
  const pct = o.price > 0 ? Math.min(100, paid / o.price * 100) : (paid > 0 ? 100 : 0);

  const paymentsHtml = payments.length ? `<div class="table-wrap"><table class="table">
    <thead><tr><th>Дата</th><th>Сумма</th><th>Способ</th><th>Комментарий</th>${canManage() ? "<th></th>" : ""}</tr></thead>
    <tbody>${payments.map(p => `<tr><td>${datefmt(p.paid_at)}</td><td><strong>${money(p.amount)}</strong></td><td>${esc(p.method)}</td><td>${esc(p.comment || "—")}</td>
      ${canManage() ? `<td><button class="btn btn-danger btn-sm" data-action="del-payment" data-id="${p.id}">Удалить</button></td>` : ""}</tr>`).join("")}</tbody></table></div>`
    : '<p class="muted">Оплат по этому заказу пока нет.</p>';

  return {
    title: o.title,
    html: `
<div class="page-head">
  <div>${statusBadge(o.status)} <span class="muted">${esc(o.site_type)} · создан ${datefmt(o.created_at)}</span></div>
  <div class="actions">${canManage() ? `
    <a class="btn btn-ghost" href="#/orders/${o.id}/edit">Изменить</a>
    <button class="btn btn-danger" data-action="del-order" data-id="${o.id}">Удалить</button>` : ""}
  </div>
</div>
<div class="grid-2">
  <section class="card"><h2>О заказе</h2>
    <div class="detail-grid">
      <div class="detail-item"><div class="detail-label">Клиент</div>${c ? `<a href="#/clients/${c.id}">${esc(c.name)}</a>${c.company ? `<div class="muted">${esc(c.company)}</div>` : ""}` : "—"}</div>
      <div class="detail-item"><div class="detail-label">Исполнитель</div>${o.assignee_id ? assigneeName(o) : "Не назначен"}</div>
      <div class="detail-item"><div class="detail-label">Дедлайн</div>${deadlineSpan(o.deadline, o.status)}</div>
    </div>
    ${o.description ? `<div class="detail-notes"><div class="detail-label">Описание</div>${esc(o.description)}</div>` : ""}
    ${canEditStatus ? `
    <form data-form="status" data-id="${o.id}" class="status-form">
      <label class="form-field">Сменить статус
        <select name="status">${STATUSES.map(([s, l]) => `<option value="${s}" ${o.status === s ? "selected" : ""}>${l}</option>`).join("")}</select>
      </label>
      <button class="btn btn-primary" type="submit">Обновить статус</button>
    </form>` : ""}
  </section>
  <section class="card"><h2>Финансы</h2>
    <div class="detail-grid">
      <div class="detail-item"><div class="detail-label">Стоимость</div><strong>${money(o.price)}</strong></div>
      <div class="detail-item"><div class="detail-label">Оплачено</div><strong>${money(paid)}</strong></div>
      <div class="detail-item"><div class="detail-label">Остаток</div><strong class="${balance > 0 ? "text-danger" : "text-success"}">${money(balance)}</strong></div>
    </div>
    <div class="progress" title="Оплачено ${Math.round(pct)}%"><div class="progress-fill" style="width:${pct.toFixed(1)}%"></div></div>
    ${canManage() ? `
    <form data-form="payment" class="form-grid payment-form">
      <input type="hidden" name="order_id" value="${o.id}">
      <label class="form-field">Сумма, ₽ *<input type="number" name="amount" min="1" step="100" required></label>
      <label class="form-field">Дата оплаты<input type="date" name="paid_at" value="${todayISO()}"></label>
      <label class="form-field">Способ<select name="method">${PAYMENT_METHODS.map(m => `<option value="${m}">${m}</option>`).join("")}</select></label>
      <label class="form-field">Комментарий<input type="text" name="comment" placeholder="Например: предоплата 50%"></label>
      <div class="form-actions full"><button class="btn btn-primary" type="submit">Добавить оплату</button></div>
    </form>` : ""}
  </section>
</div>
<section class="card"><h2>История оплат</h2>${paymentsHtml}</section>`
  };
}

function orderFormPage(id, preselectClient) {
  const o = id ? orderById(id) : null;
  if (id && !o) return { title: "Ошибка", html: errorPage(404, "Заказ не найден.") };
  const clients = [...db.clients].sort((a, b) => a.name.localeCompare(b.name));
  const team = [...db.users].sort((a, b) => a.full_name.localeCompare(b.full_name));
  const val = k => o ? o[k] : "";
  const selClient = o ? o.client_id : Number(preselectClient) || "";
  return {
    title: o ? "Редактирование заказа" : "Новый заказ",
    html: `
<div class="card form-card">
  <form data-form="order" data-id="${o ? o.id : ""}" class="form-grid">
    <label class="form-field">Клиент *
      <select name="client_id" required>
        <option value="">— выберите клиента —</option>
        ${clients.map(c => `<option value="${c.id}" ${String(selClient) === String(c.id) ? "selected" : ""}>${esc(c.name)}${c.company ? " · " + esc(c.company) : ""}</option>`).join("")}
      </select>
    </label>
    <label class="form-field">Тип сайта
      <select name="site_type">${SITE_TYPES.map(t => `<option value="${t}" ${(val("site_type") || "Лендинг") === t ? "selected" : ""}>${t}</option>`).join("")}</select>
    </label>
    <label class="form-field full">Название заказа *<input type="text" name="title" required value="${esc(val("title"))}"></label>
    <label class="form-field full">Описание<textarea name="description">${esc(val("description"))}</textarea></label>
    <label class="form-field">Стоимость, ₽<input type="number" name="price" min="0" step="1000" value="${o ? o.price : ""}"></label>
    <label class="form-field">Дедлайн<input type="date" name="deadline" value="${esc(val("deadline") || "")}"></label>
    <label class="form-field">Статус
      <select name="status">${STATUSES.map(([s, l]) => `<option value="${s}" ${(val("status") || "new") === s ? "selected" : ""}>${l}</option>`).join("")}</select>
    </label>
    <label class="form-field">Исполнитель
      <select name="assignee_id">
        <option value="">— не назначен —</option>
        ${team.map(u => `<option value="${u.id}" ${String(val("assignee_id")) === String(u.id) ? "selected" : ""}>${esc(u.full_name)} (${esc(ROLES[u.role])})</option>`).join("")}
      </select>
    </label>
    <div class="form-actions full">
      <button class="btn btn-primary" type="submit">${o ? "Сохранить" : "Создать заказ"}</button>
      <a class="btn btn-ghost" href="${o ? "#/orders/" + o.id : "#/orders"}">Отмена</a>
    </div>
  </form>
</div>`
  };
}

function kanbanPage() {
  const rows = [...db.orders].sort((a, b) => (a.deadline ? 0 : 1) - (b.deadline ? 0 : 1)
    || (a.deadline || "").localeCompare(b.deadline || "") || a.id - b.id);
  return `
<p class="muted kanban-hint">Заказы по этапам работы. Статус меняется на странице заказа.</p>
<div class="kanban">${STATUSES.map(([status, label]) => {
  const cards = rows.filter(o => o.status === status);
  return `<div class="kanban-col">
    <div class="kanban-head"><span>${label}</span><span class="kanban-count">${cards.length}</span></div>
    ${cards.length ? cards.map(o => {
      const c = clientById(o.client_id);
      const pct = o.price > 0 ? Math.round(paidFor(o.id) / o.price * 100) : 0;
      return `<div class="kanban-card">
        <a href="#/orders/${o.id}">${esc(o.title)}</a>
        <div class="muted">${esc(c ? c.name : "—")}${c && c.company ? " · " + esc(c.company) : ""}</div>
        <div class="kanban-meta"><span>${money(o.price)}</span>${deadlineSpan(o.deadline, o.status)}</div>
        <div class="kanban-meta"><span>${assigneeName(o) === "—" ? "Без исполнителя" : assigneeName(o)}</span>${o.price > 0 ? `<span class="muted">${pct}% оплачено</span>` : ""}</div>
      </div>`;
    }).join("") : '<div class="kanban-empty">Пусто</div>'}
  </div>`;
}).join("")}</div>`;
}

function financePage() {
  const today = todayISO();
  const monthStart = today.slice(0, 8) + "01";
  const totalRevenue = db.payments.reduce((s, p) => s + p.amount, 0);
  const monthRevenue = db.payments.filter(p => p.paid_at >= monthStart).reduce((s, p) => s + p.amount, 0);
  const outstanding = db.orders.filter(o => ACTIVE_STATUSES.includes(o.status))
    .reduce((s, o) => s + (o.price - paidFor(o.id)), 0);
  const month = filters.finance;
  let payments = [...db.payments].sort((a, b) => b.paid_at.localeCompare(a.paid_at) || b.id - a.id);
  if (month) payments = payments.filter(p => p.paid_at.slice(0, 7) === month);
  const orderOptions = db.orders.filter(o => o.status !== "cancelled").sort((a, b) => b.id - a.id);

  const table = payments.length ? `<div class="table-wrap"><table class="table">
    <thead><tr><th>Дата</th><th>Заказ</th><th>Клиент</th><th>Сумма</th><th>Способ</th><th>Комментарий</th><th></th></tr></thead>
    <tbody>${payments.map(p => {
      const o = orderById(p.order_id); const c = o ? clientById(o.client_id) : null;
      return `<tr><td>${datefmt(p.paid_at)}</td><td><a href="#/orders/${p.order_id}">${esc(o ? o.title : "—")}</a></td><td>${esc(c ? c.name : "—")}</td><td><strong>${money(p.amount)}</strong></td><td>${esc(p.method)}</td><td>${esc(p.comment || "—")}</td>
      <td><button class="btn btn-danger btn-sm" data-action="del-payment" data-id="${p.id}">Удалить</button></td></tr>`;
    }).join("")}</tbody></table></div>` : '<p class="muted">Оплаты не найдены.</p>';

  return `
<div class="stats-grid">
  <div class="stat-card"><div class="stat-label">Выручка всего</div><div class="stat-value">${money(totalRevenue)}</div></div>
  <div class="stat-card"><div class="stat-label">Выручка за месяц</div><div class="stat-value">${money(monthRevenue)}</div></div>
  <div class="stat-card"><div class="stat-label">Не оплачено (активные заказы)</div><div class="stat-value">${money(outstanding)}</div></div>
</div>
<div class="grid-2">
  <section class="card"><h2>Добавить оплату</h2>
    <form data-form="payment" class="form-grid">
      <label class="form-field full">Заказ *
        <select name="order_id" required>
          <option value="">— выберите заказ —</option>
          ${orderOptions.map(o => { const c = clientById(o.client_id); return `<option value="${o.id}">${esc(o.title)} · ${esc(c ? c.name : "—")}</option>`; }).join("")}
        </select>
      </label>
      <label class="form-field">Сумма, ₽ *<input type="number" name="amount" min="1" step="100" required></label>
      <label class="form-field">Дата оплаты<input type="date" name="paid_at" value="${todayISO()}"></label>
      <label class="form-field">Способ<select name="method">${PAYMENT_METHODS.map(m => `<option value="${m}">${m}</option>`).join("")}</select></label>
      <label class="form-field">Комментарий<input type="text" name="comment" placeholder="Например: предоплата 50%"></label>
      <div class="form-actions full"><button class="btn btn-primary" type="submit">Добавить оплату</button></div>
    </form>
  </section>
  <section class="card"><h2>Фильтр по месяцу</h2>
    <form data-form="finance-month" class="filters">
      <input type="month" name="month" value="${esc(month)}">
      <button class="btn btn-ghost" type="submit">Показать</button>
      ${month ? '<a class="btn btn-ghost" href="#/finance" data-action="clear-finance-month">Все месяцы</a>' : ""}
    </form>
    <p class="muted">${month ? "Показаны оплаты за " + esc(month) + "." : "Показаны все оплаты."}</p>
  </section>
</div>
<section class="card"><h2>Оплаты</h2>${table}</section>`;
}

function teamPage() {
  const u = currentUser();
  const rows = [...db.users].sort((a, b) => a.id - b.id);
  return `
<div class="grid-2">
  <section class="card"><h2>Сотрудники</h2>
    <div class="table-wrap"><table class="table">
      <thead><tr><th>Сотрудник</th><th>Логин</th><th>Роль</th><th>Заказы</th><th></th></tr></thead>
      <tbody>${rows.map(x => `<tr>
        <td><strong>${esc(x.full_name)}</strong>${x.id === u.id ? ' <span class="muted">(вы)</span>' : ""}</td>
        <td>${esc(x.username)}</td>
        <td><span class="role-badge">${esc(ROLES[x.role])}</span></td>
        <td>${db.orders.filter(o => o.assignee_id === x.id).length}</td>
        <td>${x.id !== u.id ? `<button class="btn btn-danger btn-sm" data-action="del-user" data-id="${x.id}">Удалить</button>` : ""}</td>
      </tr>`).join("")}</tbody>
    </table></div>
  </section>
  <section class="card"><h2>Добавить сотрудника</h2>
    <form data-form="user" class="form-grid">
      <label class="form-field">Логин *<input type="text" name="username" required autocomplete="off"></label>
      <label class="form-field">Имя и фамилия *<input type="text" name="full_name" required></label>
      <label class="form-field">Роль
        <select name="role">${Object.entries(ROLES).map(([r, l]) => `<option value="${r}" ${r === "manager" ? "selected" : ""}>${l}</option>`).join("")}</select>
      </label>
      <label class="form-field">Пароль * (мин. 6 символов)<input type="password" name="password" minlength="6" required autocomplete="new-password"></label>
      <div class="form-actions full"><button class="btn btn-primary" type="submit">Добавить</button></div>
    </form>
    <p class="muted">Администратор управляет всем, менеджер — клиентами, заказами и оплатами, разработчик — только статусами своих заказов.</p>
  </section>
</div>`;
}

// ---------- Роутер ----------
function routeParts() {
  const raw = location.hash.replace(/^#\/?/, "");
  const [path, query] = raw.split("?");
  return { parts: path.split("/").filter(Boolean), query: new URLSearchParams(query || "") };
}

function render() {
  const app = document.getElementById("app");
  const u = currentUser();
  if (!u) {
    document.body.className = "login-body";
    app.innerHTML = loginPage();
    loginError = "";
    return;
  }
  document.body.className = "";
  const { parts, query } = routeParts();
  const page = parts[0] || "dashboard";
  let title = "", html = "", active = page;

  if (page === "dashboard") { title = "Дашборд"; html = dashboardPage(); }
  else if (page === "clients") {
    if (parts[1] === "new") { if (!canManage()) { title = "Ошибка"; html = errorPage(403, "У вас нет прав для этого действия."); } else { const r = clientFormPage(null); title = r.title; html = r.html; } }
    else if (parts[1] && parts[2] === "edit") { if (!canManage()) { title = "Ошибка"; html = errorPage(403, "У вас нет прав для этого действия."); } else { const r = clientFormPage(parts[1]); title = r.title; html = r.html; } }
    else if (parts[1]) { const r = clientDetailPage(parts[1]); title = r.title; html = r.html; }
    else { title = "Клиенты"; html = clientsPage(); }
  }
  else if (page === "orders") {
    if (parts[1] === "new") { if (!canManage()) { title = "Ошибка"; html = errorPage(403, "У вас нет прав для этого действия."); } else { const r = orderFormPage(null, query.get("client")); title = r.title; html = r.html; } }
    else if (parts[1] && parts[2] === "edit") { if (!canManage()) { title = "Ошибка"; html = errorPage(403, "У вас нет прав для этого действия."); } else { const r = orderFormPage(parts[1]); title = r.title; html = r.html; } }
    else if (parts[1]) { const r = orderDetailPage(parts[1]); title = r.title; html = r.html; }
    else { title = "Заказы"; html = ordersPage(); }
  }
  else if (page === "kanban") { title = "Канбан-доска"; html = kanbanPage(); }
  else if (page === "finance") {
    if (!canManage()) { title = "Ошибка"; html = errorPage(403, "У вас нет прав для этого действия."); }
    else { title = "Финансы"; html = financePage(); }
  }
  else if (page === "team") {
    if (u.role !== "admin") { title = "Ошибка"; html = errorPage(403, "У вас нет прав для этого действия."); }
    else { title = "Команда"; html = teamPage(); }
  }
  else { title = "Ошибка"; html = errorPage(404, "Страница не найдена."); active = ""; }

  app.innerHTML = layout(title, active, html);
  window.scrollTo(0, 0);
  setTimeout(() => document.querySelectorAll(".flash").forEach(el => {
    el.style.opacity = "0"; setTimeout(() => el.remove(), 400);
  }), 6000);
}

// ---------- Обработчики ----------
function onSubmit(e) {
  e.preventDefault();
  const f = e.target;
  const data = Object.fromEntries(new FormData(f).entries());
  const kind = f.dataset.form;

  if (kind === "login") {
    const user = db.users.find(x => x.username === (data.username || "").trim() && x.password === data.password);
    if (!user) { loginError = "Неверный логин или пароль."; render(); return; }
    session = user.id;
    localStorage.setItem(SESSION_KEY, String(session));
    location.hash = "#/dashboard";
    render();
    return;
  }
  if (!currentUser()) { render(); return; }

  if (kind === "client-search") { filters.clients = data.q || ""; render(); return; }
  if (kind === "order-filter") { filters.orders = { q: data.q || "", status: data.status || "", assignee: data.assignee || "" }; render(); return; }
  if (kind === "finance-month") { filters.finance = data.month || ""; render(); return; }

  if (!canManage() && kind !== "status") { flash("У вас нет прав для этого действия.", "error"); render(); return; }

  if (kind === "client") {
    const id = f.dataset.id ? Number(f.dataset.id) : null;
    const name = (data.name || "").trim();
    if (!name) { flash("Укажите имя клиента.", "error"); render(); return; }
    const fields = { name, company: (data.company || "").trim(), phone: (data.phone || "").trim(), email: (data.email || "").trim(), telegram: (data.telegram || "").trim(), notes: (data.notes || "").trim() };
    if (id) {
      const c = clientById(id); if (!c) { flash("Клиент не найден.", "error"); render(); return; }
      Object.assign(c, fields); flash("Данные клиента обновлены.");
      save(); location.hash = "#/clients/" + id; render();
    } else {
      const c = { id: nextId(), ...fields, created_at: todayISO() };
      db.clients.push(c); save(); flash("Клиент добавлен."); location.hash = "#/clients"; render();
    }
    return;
  }

  if (kind === "order") {
    const id = f.dataset.id ? Number(f.dataset.id) : null;
    const title = (data.title || "").trim();
    const clientId = Number(data.client_id);
    if (!title || !clientId) { flash("Укажите название заказа и клиента.", "error"); render(); return; }
    const fields = {
      client_id: clientId, title, description: (data.description || "").trim(),
      site_type: data.site_type || "Лендинг", price: num(data.price),
      deadline: (data.deadline || "").trim() || null, status: data.status || "new",
      assignee_id: data.assignee_id ? Number(data.assignee_id) : null
    };
    if (id) {
      const o = orderById(id); if (!o) { flash("Заказ не найден.", "error"); render(); return; }
      Object.assign(o, fields); save(); flash("Заказ обновлён."); location.hash = "#/orders/" + id; render();
    } else {
      const o = { id: nextId(), ...fields, created_at: todayISO() };
      db.orders.push(o); save(); flash("Заказ создан."); location.hash = "#/orders"; render();
    }
    return;
  }

  if (kind === "status") {
    const o = orderById(f.dataset.id);
    if (!o) { flash("Заказ не найден.", "error"); render(); return; }
    const u = currentUser();
    if (!canManage() && o.assignee_id !== u.id) { flash("Менять статус может только исполнитель или менеджер.", "error"); render(); return; }
    if (!STATUS_LABELS[data.status]) { flash("Неизвестный статус.", "error"); render(); return; }
    o.status = data.status; save();
    flash("Статус изменён: " + STATUS_LABELS[data.status] + ".");
    render();
    return;
  }

  if (kind === "payment") {
    const orderId = Number(data.order_id);
    const amount = num(data.amount);
    if (!orderById(orderId) || amount <= 0) { flash("Выберите заказ и укажите сумму больше нуля.", "error"); render(); return; }
    db.payments.push({ id: nextId(), order_id: orderId, amount, paid_at: (data.paid_at || "").trim() || todayISO(), method: data.method || "Карта", comment: (data.comment || "").trim() });
    save(); flash("Оплата добавлена."); render();
    return;
  }

  if (kind === "user") {
    const u = currentUser();
    if (u.role !== "admin") { flash("У вас нет прав для этого действия.", "error"); render(); return; }
    const username = (data.username || "").trim().toLowerCase();
    const fullName = (data.full_name || "").trim();
    const password = data.password || "";
    if (!username || !fullName || password.length < 6) { flash("Заполните все поля; пароль — минимум 6 символов.", "error"); render(); return; }
    if (db.users.some(x => x.username === username)) { flash("Такой логин уже занят.", "error"); render(); return; }
    const role = ROLES[data.role] ? data.role : "manager";
    db.users.push({ id: nextId(), username, password, full_name: fullName, role });
    save(); flash("Сотрудник добавлен."); render();
    return;
  }
}

function onClick(e) {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const action = el.dataset.action;
  const id = Number(el.dataset.id);

  if (action === "logout") {
    session = null; localStorage.removeItem(SESSION_KEY);
    location.hash = "#/"; render(); return;
  }
  if (action === "reset-demo") {
    if (!confirm("Сбросить все данные к демо-состоянию? Ваши изменения будут потеряны.")) return;
    db = seedData(); save();
    session = null; localStorage.removeItem(SESSION_KEY);
    location.hash = "#/"; render(); return;
  }
  if (action === "clear-client-search") { filters.clients = ""; render(); return; }
  if (action === "clear-order-filter") { filters.orders = { q: "", status: "", assignee: "" }; render(); return; }
  if (action === "clear-finance-month") { filters.finance = ""; render(); return; }

  if (!canManage()) { flash("У вас нет прав для этого действия.", "error"); render(); return; }

  if (action === "del-client") {
    const c = clientById(id); if (!c) return;
    if (!confirm(`Удалить клиента «${c.name}» и все его заказы?`)) return;
    const orderIds = db.orders.filter(o => o.client_id === id).map(o => o.id);
    db.payments = db.payments.filter(p => !orderIds.includes(p.order_id));
    db.orders = db.orders.filter(o => o.client_id !== id);
    db.clients = db.clients.filter(x => x.id !== id);
    save(); flash("Клиент удалён вместе с его заказами.");
    location.hash = "#/clients"; render(); return;
  }
  if (action === "del-order") {
    const o = orderById(id); if (!o) return;
    if (!confirm(`Удалить заказ «${o.title}» и его оплаты?`)) return;
    db.payments = db.payments.filter(p => p.order_id !== id);
    db.orders = db.orders.filter(x => x.id !== id);
    save(); flash("Заказ удалён.");
    location.hash = "#/orders"; render(); return;
  }
  if (action === "del-payment") {
    const p = db.payments.find(x => x.id === id); if (!p) return;
    if (!confirm(`Удалить оплату ${money(p.amount)} от ${datefmt(p.paid_at)}?`)) return;
    db.payments = db.payments.filter(x => x.id !== id);
    save(); flash("Оплата удалена."); render(); return;
  }
  if (action === "del-user") {
    const u = currentUser();
    if (u.role !== "admin") { flash("У вас нет прав для этого действия.", "error"); render(); return; }
    if (id === u.id) { flash("Нельзя удалить самого себя.", "error"); render(); return; }
    const x = userById(id); if (!x) return;
    if (!confirm(`Удалить сотрудника «${x.full_name}»? Его заказы останутся без исполнителя.`)) return;
    db.users = db.users.filter(y => y.id !== id);
    db.orders.forEach(o => { if (o.assignee_id === id) o.assignee_id = null; });
    save(); flash("Сотрудник удалён."); render(); return;
  }
}

function onChange(e) {
  if (e.target.matches("[data-autosubmit]") && e.target.form) e.target.form.requestSubmit();
}

const appEl = document.getElementById("app");
appEl.addEventListener("submit", onSubmit);
appEl.addEventListener("click", onClick);
appEl.addEventListener("change", onChange);
window.addEventListener("hashchange", render);
render();
