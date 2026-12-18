import os
import sqlite3
from datetime import date, timedelta

from werkzeug.security import generate_password_hash

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "crm.db")

STATUSES = [
    ("new", "Заявка"),
    ("negotiation", "Обсуждение"),
    ("design", "Дизайн"),
    ("development", "Разработка"),
    ("testing", "Тестирование"),
    ("delivered", "Сдан"),
    ("cancelled", "Отменён"),
]
STATUS_LABELS = dict(STATUSES)
ACTIVE_STATUSES = [s for s, _ in STATUSES if s not in ("delivered", "cancelled")]

SITE_TYPES = ["Лендинг", "Корпоративный сайт", "Интернет-магазин", "Сайт-визитка", "Другое"]
PAYMENT_METHODS = ["Наличные", "Карта", "Перевод на счёт", "Криптовалюта", "Другое"]
ROLES = {"admin": "Администратор", "manager": "Менеджер", "developer": "Разработчик"}

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'manager'
);
CREATE TABLE IF NOT EXISTS clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    company TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    email TEXT DEFAULT '',
    telegram TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    site_type TEXT DEFAULT 'Лендинг',
    price REAL NOT NULL DEFAULT 0,
    deadline TEXT,
    status TEXT NOT NULL DEFAULT 'new',
    assignee_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    amount REAL NOT NULL,
    paid_at TEXT NOT NULL,
    method TEXT DEFAULT 'Карта',
    comment TEXT DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_orders_client ON orders(client_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);
"""


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db():
    conn = get_db()
    conn.executescript(SCHEMA)
    if conn.execute("SELECT COUNT(*) AS c FROM users").fetchone()["c"] == 0:
        seed(conn)
    conn.commit()
    conn.close()


def seed(conn):
    today = date.today()

    def d(offset):
        return (today + timedelta(days=offset)).isoformat()

    users = [
        ("admin", "admin123", "Администратор", "admin"),
        ("maria", "maria123", "Мария Соколова", "manager"),
        ("ivan", "ivan123", "Иван Петров", "developer"),
        ("olga", "olga123", "Ольга Лебедева", "developer"),
    ]
    for username, password, full_name, role in users:
        conn.execute(
            "INSERT INTO users (username, password_hash, full_name, role) VALUES (?,?,?,?)",
            (username, generate_password_hash(password), full_name, role),
        )

    clients = [
        ("Алексей Смирнов", "Кофейня «Утро»", "+7 900 123-45-67", "smirnov@utro.coffee", "@smirnov_coffee", "Хочет лендинг для новой точки", d(-40)),
        ("Екатерина Волкова", "Студия йоги «Баланс»", "+7 911 234-56-78", "kate@balance-yoga.ru", "@kate_balance", "Нужен сайт с расписанием занятий", d(-32)),
        ("Дмитрий Козлов", "Автосервис «Мотор»", "+7 922 345-67-89", "motor@service.ru", "", "Постоянный клиент, второй заказ", d(-25)),
        ("Анна Морозова", "Цветы «Лепесток»", "+7 933 456-78-90", "anna@lepestok.shop", "@anna_flowers", "Интернет-магазин с доставкой", d(-18)),
        ("Сергей Никитин", "Барбершоп «Бритва»", "+7 944 567-89-01", "sergey@britva.barber", "@britva_barber", "", d(-10)),
        ("Ольга Павлова", "Кондитерская «Сладко»", "+7 955 678-90-12", "olga@sladko.ru", "", "Обсуждаем бюджет", d(-4)),
    ]
    for row in clients:
        conn.execute(
            "INSERT INTO clients (name, company, phone, email, telegram, notes, created_at) VALUES (?,?,?,?,?,?,?)",
            row,
        )

    orders = [
        (1, "Лендинг кофейни «Утро»", "Одностраничник с меню и картой проезда", "Лендинг", 45000, d(-3), "delivered", 3, d(-38)),
        (2, "Сайт студии йоги", "Многостраничный сайт с расписанием и записью", "Корпоративный сайт", 90000, d(6), "development", 4, d(-30)),
        (3, "Сайт автосервиса", "Каталог услуг, форма записи на ремонт", "Корпоративный сайт", 70000, d(-2), "testing", 3, d(-24)),
        (4, "Интернет-магазин цветов", "Каталог, корзина, онлайн-оплата", "Интернет-магазин", 150000, d(25), "design", 4, d(-16)),
        (5, "Сайт-визитка барбершопа", "Простой сайт с ценами и записью", "Сайт-визитка", 25000, d(12), "negotiation", 2, d(-9)),
        (6, "Лендинг кондитерской", "Витрина тортов с формой заказа", "Лендинг", 40000, d(30), "new", None, d(-3)),
        (1, "Редизайн страницы меню", "Обновить меню и добавить сезонные напитки", "Другое", 15000, d(18), "new", None, d(-1)),
    ]
    for row in orders:
        conn.execute(
            "INSERT INTO orders (client_id, title, description, site_type, price, deadline, status, assignee_id, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
            row,
        )

    payments = [
        (1, 45000, d(-35), "Перевод на счёт", "Полная оплата"),
        (2, 45000, d(-28), "Карта", "Предоплата 50%"),
        (3, 35000, d(-20), "Наличные", "Предоплата 50%"),
        (4, 75000, d(-12), "Перевод на счёт", "Предоплата 50%"),
        (5, 10000, d(-6), "Карта", "Задаток"),
    ]
    for row in payments:
        conn.execute(
            "INSERT INTO payments (order_id, amount, paid_at, method, comment) VALUES (?,?,?,?,?)",
            row,
        )
