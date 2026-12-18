import os
from datetime import date, datetime, timedelta
from functools import wraps

from flask import (Flask, abort, flash, g, jsonify, redirect, render_template,
                   request, session, url_for)
from werkzeug.security import check_password_hash, generate_password_hash

import db

app = Flask(__name__)
app.secret_key = "webstudio-crm-local-secret-key-change-me"


@app.before_request
def before_request():
    g.db = db.get_db()
    g.user = None
    user_id = session.get("user_id")
    if user_id:
        g.user = g.db.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if g.user is None:
            session.clear()


@app.teardown_appcontext
def teardown(exc):
    conn = g.pop("db", None)
    if conn is not None:
        conn.close()


def query(sql, args=(), one=False):
    cur = g.db.execute(sql, args)
    rows = cur.fetchall()
    return (rows[0] if rows else None) if one else rows


def execute(sql, args=()):
    cur = g.db.execute(sql, args)
    g.db.commit()
    return cur.lastrowid


def login_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if g.user is None:
            return redirect(url_for("login", next=request.path))
        return view(*args, **kwargs)
    return wrapped


def roles_required(*roles):
    def decorator(view):
        @wraps(view)
        def wrapped(*args, **kwargs):
            if g.user is None:
                return redirect(url_for("login", next=request.path))
            if g.user["role"] not in roles:
                abort(403)
            return view(*args, **kwargs)
        return wrapped
    return decorator


def can_manage():
    return g.user and g.user["role"] in ("admin", "manager")


@app.context_processor
def inject_globals():
    return dict(
        user=g.get("user"),
        can_manage=can_manage(),
        STATUSES=db.STATUSES,
        STATUS_LABELS=db.STATUS_LABELS,
        ACTIVE_STATUSES=db.ACTIVE_STATUSES,
        SITE_TYPES=db.SITE_TYPES,
        PAYMENT_METHODS=db.PAYMENT_METHODS,
        ROLES=db.ROLES,
        today=date.today().isoformat(),
    )


@app.template_filter("money")
def money_filter(value):
    try:
        value = float(value or 0)
    except (TypeError, ValueError):
        value = 0
    return f"{value:,.0f}".replace(",", " ") + " ₽"


@app.template_filter("datefmt")
def datefmt_filter(value):
    if not value:
        return "—"
    try:
        return datetime.strptime(str(value)[:10], "%Y-%m-%d").strftime("%d.%m.%Y")
    except ValueError:
        return str(value)


@app.errorhandler(403)
def forbidden(e):
    return render_template("error.html", code=403, message="У вас нет прав для этого действия."), 403


@app.errorhandler(404)
def not_found(e):
    return render_template("error.html", code=404, message="Страница не найдена."), 404


# ---------- Авторизация ----------

@app.route("/login", methods=["GET", "POST"])
def login():
    if g.user:
        return redirect(url_for("dashboard"))
    error = None
    if request.method == "POST":
        username = request.form.get("username", "").strip()
        password = request.form.get("password", "")
        user = query("SELECT * FROM users WHERE username = ?", (username,), one=True)
        if user is None or not check_password_hash(user["password_hash"], password):
            error = "Неверный логин или пароль."
        else:
            session.clear()
            session["user_id"] = user["id"]
            return redirect(request.args.get("next") or url_for("dashboard"))
    return render_template("login.html", error=error)


@app.route("/logout")
def logout():
    session.clear()
    return redirect(url_for("login"))


# ---------- Дашборд ----------

@app.route("/")
@login_required
def dashboard():
    today = date.today()
    month_start = today.replace(day=1).isoformat()

    active_count = query(
        f"SELECT COUNT(*) AS c FROM orders WHERE status IN ({','.join('?' * len(db.ACTIVE_STATUSES))})",
        db.ACTIVE_STATUSES, one=True)["c"]
    month_revenue = query(
        "SELECT COALESCE(SUM(amount), 0) AS s FROM payments WHERE paid_at >= ?",
        (month_start,), one=True)["s"]
    total_revenue = query("SELECT COALESCE(SUM(amount), 0) AS s FROM payments", one=True)["s"]
    overdue = query(
        f"SELECT COUNT(*) AS c FROM orders WHERE status IN ({','.join('?' * len(db.ACTIVE_STATUSES))}) "
        "AND deadline IS NOT NULL AND deadline < ?",
        (*db.ACTIVE_STATUSES, today.isoformat()), one=True)["c"]

    upcoming = query(
        f"SELECT o.*, c.name AS client_name, c.company AS client_company FROM orders o "
        f"JOIN clients c ON c.id = o.client_id "
        f"WHERE o.status IN ({','.join('?' * len(db.ACTIVE_STATUSES))}) "
        "AND o.deadline IS NOT NULL AND o.deadline <= ? ORDER BY o.deadline",
        (*db.ACTIVE_STATUSES, (today + timedelta(days=7)).isoformat()))
    recent_payments = query(
        "SELECT p.*, o.title AS order_title, c.name AS client_name FROM payments p "
        "JOIN orders o ON o.id = p.order_id JOIN clients c ON c.id = o.client_id "
        "ORDER BY p.paid_at DESC, p.id DESC LIMIT 6")

    months = []
    for i in range(5, -1, -1):
        m = (today.replace(day=1) - timedelta(days=i * 28)).replace(day=1)
        key = m.strftime("%Y-%m")
        total = query(
            "SELECT COALESCE(SUM(amount), 0) AS s FROM payments WHERE substr(paid_at, 1, 7) = ?",
            (key,), one=True)["s"]
        months.append({"key": key, "label": m.strftime("%m.%Y"), "total": total})
    max_total = max((m["total"] for m in months), default=0) or 1
    for m in months:
        m["height"] = max(4, round(m["total"] / max_total * 100))

    return render_template("dashboard.html", active_count=active_count,
                           month_revenue=month_revenue, total_revenue=total_revenue,
                           overdue=overdue, upcoming=upcoming,
                           recent_payments=recent_payments, months=months)


# ---------- Клиенты ----------

@app.route("/clients")
@login_required
def clients():
    q = request.args.get("q", "").strip()
    sql = ("SELECT c.*, "
           "(SELECT COUNT(*) FROM orders o WHERE o.client_id = c.id) AS orders_count, "
           "(SELECT COALESCE(SUM(o.price), 0) FROM orders o WHERE o.client_id = c.id) AS orders_total "
           "FROM clients c")
    args = ()
    if q:
        sql += " WHERE c.name LIKE ? OR c.company LIKE ? OR c.phone LIKE ? OR c.email LIKE ?"
        like = f"%{q}%"
        args = (like, like, like, like)
    sql += " ORDER BY c.created_at DESC, c.id DESC"
    return render_template("clients.html", clients=query(sql, args), q=q)


def client_form_data():
    return (
        request.form.get("name", "").strip(),
        request.form.get("company", "").strip(),
        request.form.get("phone", "").strip(),
        request.form.get("email", "").strip(),
        request.form.get("telegram", "").strip(),
        request.form.get("notes", "").strip(),
    )


@app.route("/clients/new", methods=["GET", "POST"])
@roles_required("admin", "manager")
def client_new():
    if request.method == "POST":
        name, company, phone, email, telegram, notes = client_form_data()
        if not name:
            flash("Укажите имя клиента.", "error")
            return render_template("client_form.html", client=None, form=request.form)
        execute(
            "INSERT INTO clients (name, company, phone, email, telegram, notes, created_at) VALUES (?,?,?,?,?,?,?)",
            (name, company, phone, email, telegram, notes, date.today().isoformat()))
        flash("Клиент добавлен.", "success")
        return redirect(url_for("clients"))
    return render_template("client_form.html", client=None, form={})


@app.route("/clients/<int:client_id>")
@login_required
def client_detail(client_id):
    client = query("SELECT * FROM clients WHERE id = ?", (client_id,), one=True)
    if client is None:
        abort(404)
    orders = query(
        "SELECT o.*, u.full_name AS assignee_name, "
        "(SELECT COALESCE(SUM(amount), 0) FROM payments p WHERE p.order_id = o.id) AS paid "
        "FROM orders o LEFT JOIN users u ON u.id = o.assignee_id "
        "WHERE o.client_id = ? ORDER BY o.created_at DESC, o.id DESC", (client_id,))
    total = sum(o["price"] for o in orders)
    paid = sum(o["paid"] for o in orders)
    return render_template("client_detail.html", client=client, orders=orders,
                           total=total, paid=paid)


@app.route("/clients/<int:client_id>/edit", methods=["GET", "POST"])
@roles_required("admin", "manager")
def client_edit(client_id):
    client = query("SELECT * FROM clients WHERE id = ?", (client_id,), one=True)
    if client is None:
        abort(404)
    if request.method == "POST":
        name, company, phone, email, telegram, notes = client_form_data()
        if not name:
            flash("Укажите имя клиента.", "error")
            return render_template("client_form.html", client=client, form=request.form)
        execute(
            "UPDATE clients SET name=?, company=?, phone=?, email=?, telegram=?, notes=? WHERE id=?",
            (name, company, phone, email, telegram, notes, client_id))
        flash("Данные клиента обновлены.", "success")
        return redirect(url_for("client_detail", client_id=client_id))
    return render_template("client_form.html", client=client, form=client)


@app.route("/clients/<int:client_id>/delete", methods=["POST"])
@roles_required("admin", "manager")
def client_delete(client_id):
    execute("DELETE FROM clients WHERE id = ?", (client_id,))
    flash("Клиент удалён вместе с его заказами.", "success")
    return redirect(url_for("clients"))


# ---------- Заказы ----------

def order_select_lists():
    clients = query("SELECT id, name, company FROM clients ORDER BY name")
    team = query("SELECT id, full_name, role FROM users ORDER BY full_name")
    return clients, team


@app.route("/orders")
@login_required
def orders():
    status = request.args.get("status", "")
    assignee = request.args.get("assignee", "")
    q = request.args.get("q", "").strip()
    sql = ("SELECT o.*, c.name AS client_name, c.company AS client_company, u.full_name AS assignee_name, "
           "(SELECT COALESCE(SUM(amount), 0) FROM payments p WHERE p.order_id = o.id) AS paid "
           "FROM orders o JOIN clients c ON c.id = o.client_id "
           "LEFT JOIN users u ON u.id = o.assignee_id WHERE 1=1")
    args = []
    if status:
        sql += " AND o.status = ?"
        args.append(status)
    if assignee:
        sql += " AND o.assignee_id = ?"
        args.append(assignee)
    if q:
        sql += " AND (o.title LIKE ? OR c.name LIKE ? OR c.company LIKE ?)"
        like = f"%{q}%"
        args.extend([like, like, like])
    sql += " ORDER BY o.created_at DESC, o.id DESC"
    _, team = order_select_lists()
    return render_template("orders.html", orders=query(sql, args), team=team,
                           status=status, assignee=assignee, q=q)


def order_form_data():
    deadline = request.form.get("deadline", "").strip() or None
    assignee = request.form.get("assignee_id", "").strip()
    try:
        price = float(request.form.get("price", "0").replace(",", ".").replace(" ", "") or 0)
    except ValueError:
        price = 0
    return (
        request.form.get("client_id", type=int),
        request.form.get("title", "").strip(),
        request.form.get("description", "").strip(),
        request.form.get("site_type", "Лендинг"),
        price,
        deadline,
        request.form.get("status", "new"),
        int(assignee) if assignee else None,
    )


@app.route("/orders/new", methods=["GET", "POST"])
@roles_required("admin", "manager")
def order_new():
    clients, team = order_select_lists()
    if request.method == "POST":
        client_id, title, description, site_type, price, deadline, status, assignee_id = order_form_data()
        if not title or not client_id:
            flash("Укажите название заказа и клиента.", "error")
            return render_template("order_form.html", order=None, form=request.form,
                                   clients=clients, team=team)
        execute(
            "INSERT INTO orders (client_id, title, description, site_type, price, deadline, status, assignee_id, created_at) "
            "VALUES (?,?,?,?,?,?,?,?,?)",
            (client_id, title, description, site_type, price, deadline, status, assignee_id,
             date.today().isoformat()))
        flash("Заказ создан.", "success")
        return redirect(url_for("orders"))
    preselect = request.args.get("client_id", "")
    return render_template("order_form.html", order=None, form={"client_id": preselect},
                           clients=clients, team=team)


@app.route("/orders/<int:order_id>")
@login_required
def order_detail(order_id):
    order = query(
        "SELECT o.*, c.name AS client_name, c.company AS client_company, u.full_name AS assignee_name "
        "FROM orders o JOIN clients c ON c.id = o.client_id "
        "LEFT JOIN users u ON u.id = o.assignee_id WHERE o.id = ?", (order_id,), one=True)
    if order is None:
        abort(404)
    payments = query("SELECT * FROM payments WHERE order_id = ? ORDER BY paid_at DESC, id DESC", (order_id,))
    paid = sum(p["amount"] for p in payments)
    can_edit_status = can_manage() or order["assignee_id"] == g.user["id"]
    return render_template("order_detail.html", order=order, payments=payments,
                           paid=paid, balance=order["price"] - paid,
                           can_edit_status=can_edit_status)


@app.route("/orders/<int:order_id>/edit", methods=["GET", "POST"])
@roles_required("admin", "manager")
def order_edit(order_id):
    order = query("SELECT * FROM orders WHERE id = ?", (order_id,), one=True)
    if order is None:
        abort(404)
    clients, team = order_select_lists()
    if request.method == "POST":
        client_id, title, description, site_type, price, deadline, status, assignee_id = order_form_data()
        if not title or not client_id:
            flash("Укажите название заказа и клиента.", "error")
            return render_template("order_form.html", order=order, form=request.form,
                                   clients=clients, team=team)
        execute(
            "UPDATE orders SET client_id=?, title=?, description=?, site_type=?, price=?, deadline=?, status=?, assignee_id=? "
            "WHERE id=?",
            (client_id, title, description, site_type, price, deadline, status, assignee_id, order_id))
        flash("Заказ обновлён.", "success")
        return redirect(url_for("order_detail", order_id=order_id))
    return render_template("order_form.html", order=order, form=order, clients=clients, team=team)


@app.route("/orders/<int:order_id>/delete", methods=["POST"])
@roles_required("admin", "manager")
def order_delete(order_id):
    execute("DELETE FROM orders WHERE id = ?", (order_id,))
    flash("Заказ удалён.", "success")
    return redirect(url_for("orders"))


@app.route("/orders/<int:order_id>/status", methods=["POST"])
@login_required
def order_status(order_id):
    order = query("SELECT * FROM orders WHERE id = ?", (order_id,), one=True)
    if order is None:
        abort(404)
    if not can_manage() and order["assignee_id"] != g.user["id"]:
        if request.is_json:
            return jsonify(ok=False, error="Менять статус может только исполнитель или менеджер."), 403
        abort(403)
    if request.is_json:
        status = (request.get_json(silent=True) or {}).get("status", "")
    else:
        status = request.form.get("status", "")
    if status not in db.STATUS_LABELS:
        if request.is_json:
            return jsonify(ok=False, error="Неизвестный статус."), 400
        flash("Неизвестный статус.", "error")
        return redirect(url_for("order_detail", order_id=order_id))
    execute("UPDATE orders SET status = ? WHERE id = ?", (status, order_id))
    if request.is_json:
        return jsonify(ok=True, status=status, label=db.STATUS_LABELS[status])
    flash(f"Статус изменён: {db.STATUS_LABELS[status]}.", "success")
    return redirect(request.referrer or url_for("order_detail", order_id=order_id))


# ---------- Канбан ----------

@app.route("/kanban")
@login_required
def kanban():
    rows = query(
        "SELECT o.*, c.name AS client_name, c.company AS client_company, u.full_name AS assignee_name, "
        "(SELECT COALESCE(SUM(amount), 0) FROM payments p WHERE p.order_id = o.id) AS paid "
        "FROM orders o JOIN clients c ON c.id = o.client_id "
        "LEFT JOIN users u ON u.id = o.assignee_id ORDER BY o.deadline IS NULL, o.deadline, o.id")
    columns = {status: [] for status, _ in db.STATUSES}
    for row in rows:
        columns[row["status"]].append(row)
    return render_template("kanban.html", columns=columns)


# ---------- Финансы ----------

@app.route("/finance")
@roles_required("admin", "manager")
def finance():
    month = request.args.get("month", "")
    today = date.today()
    month_start = today.replace(day=1).isoformat()

    total_revenue = query("SELECT COALESCE(SUM(amount), 0) AS s FROM payments", one=True)["s"]
    month_revenue = query(
        "SELECT COALESCE(SUM(amount), 0) AS s FROM payments WHERE paid_at >= ?",
        (month_start,), one=True)["s"]
    outstanding = query(
        f"SELECT COALESCE(SUM(o.price - COALESCE(p.paid, 0)), 0) AS s FROM orders o "
        f"LEFT JOIN (SELECT order_id, SUM(amount) AS paid FROM payments GROUP BY order_id) p ON p.order_id = o.id "
        f"WHERE o.status IN ({','.join('?' * len(db.ACTIVE_STATUSES))})",
        db.ACTIVE_STATUSES, one=True)["s"]

    sql = ("SELECT p.*, o.title AS order_title, c.name AS client_name "
           "FROM payments p JOIN orders o ON o.id = p.order_id JOIN clients c ON c.id = o.client_id")
    args = []
    if month:
        sql += " WHERE substr(p.paid_at, 1, 7) = ?"
        args.append(month)
    sql += " ORDER BY p.paid_at DESC, p.id DESC"
    payments = query(sql, args)

    order_options = query(
        "SELECT o.id, o.title, c.name AS client_name FROM orders o JOIN clients c ON c.id = o.client_id "
        "WHERE o.status != 'cancelled' ORDER BY o.id DESC")
    return render_template("finance.html", payments=payments, total_revenue=total_revenue,
                           month_revenue=month_revenue, outstanding=outstanding,
                           order_options=order_options, month=month)


@app.route("/payments/new", methods=["POST"])
@roles_required("admin", "manager")
def payment_new():
    order_id = request.form.get("order_id", type=int)
    try:
        amount = float(request.form.get("amount", "0").replace(",", ".").replace(" ", "") or 0)
    except ValueError:
        amount = 0
    paid_at = request.form.get("paid_at", "").strip() or date.today().isoformat()
    method = request.form.get("method", "Карта")
    comment = request.form.get("comment", "").strip()
    order = query("SELECT id FROM orders WHERE id = ?", (order_id,), one=True)
    if order is None or amount <= 0:
        flash("Выберите заказ и укажите сумму больше нуля.", "error")
        return redirect(request.referrer or url_for("finance"))
    execute(
        "INSERT INTO payments (order_id, amount, paid_at, method, comment) VALUES (?,?,?,?,?)",
        (order_id, amount, paid_at, method, comment))
    flash("Оплата добавлена.", "success")
    return redirect(request.referrer or url_for("finance"))


@app.route("/payments/<int:payment_id>/delete", methods=["POST"])
@roles_required("admin", "manager")
def payment_delete(payment_id):
    execute("DELETE FROM payments WHERE id = ?", (payment_id,))
    flash("Оплата удалена.", "success")
    return redirect(request.referrer or url_for("finance"))


# ---------- Команда ----------

@app.route("/users")
@roles_required("admin")
def users():
    rows = query(
        "SELECT u.*, (SELECT COUNT(*) FROM orders o WHERE o.assignee_id = u.id) AS orders_count "
        "FROM users u ORDER BY u.id")
    return render_template("users.html", users=rows)


@app.route("/users/new", methods=["POST"])
@roles_required("admin")
def user_new():
    username = request.form.get("username", "").strip().lower()
    full_name = request.form.get("full_name", "").strip()
    role = request.form.get("role", "manager")
    password = request.form.get("password", "")
    if not username or not full_name or len(password) < 6:
        flash("Заполните все поля; пароль — минимум 6 символов.", "error")
        return redirect(url_for("users"))
    if role not in db.ROLES:
        role = "manager"
    if query("SELECT id FROM users WHERE username = ?", (username,), one=True):
        flash("Такой логин уже занят.", "error")
        return redirect(url_for("users"))
    execute(
        "INSERT INTO users (username, password_hash, full_name, role) VALUES (?,?,?,?)",
        (username, generate_password_hash(password), full_name, role))
    flash("Сотрудник добавлен.", "success")
    return redirect(url_for("users"))


@app.route("/users/<int:user_id>/delete", methods=["POST"])
@roles_required("admin")
def user_delete(user_id):
    if user_id == g.user["id"]:
        flash("Нельзя удалить самого себя.", "error")
        return redirect(url_for("users"))
    execute("DELETE FROM users WHERE id = ?", (user_id,))
    flash("Сотрудник удалён.", "success")
    return redirect(url_for("users"))


if __name__ == "__main__":
    db.init_db()
    app.run(host="127.0.0.1", port=5000, debug=False)
