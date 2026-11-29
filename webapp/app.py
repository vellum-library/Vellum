import os
import psycopg
import requests

from functools import wraps
from flask import (
    Flask, jsonify, render_template,
    request, redirect, url_for, session, flash
)
from flask_wtf.csrf import CSRFProtect
from werkzeug.security import (
    generate_password_hash,
    check_password_hash
)
from psycopg.rows import dict_row

app = Flask(__name__)
app.secret_key = os.environ["SECRET_KEY"]

app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["MAX_CONTENT_LENGTH"] = 50 * 1024 * 1024

csrf = CSRFProtect(app)

API_URL = os.environ["API_URL"]


# Conexion con PostgreSQL

def get_db_connection():
    return psycopg.connect(
        host=os.environ["DB_HOST"],
        port=os.environ["DB_PORT"],
        dbname=os.environ["DB_NAME"],
        user=os.environ["DB_USER"],
        password=os.environ["DB_PASSWORD"],
        row_factory=dict_row
    )


# Proteccion de rutas privadas

def login_required(function):
    @wraps(function)
    def wrapper(*args, **kwargs):
        if "usuario_id" not in session:
            return redirect(url_for("login"))

        return function(*args, **kwargs)

    return wrapper


# Pantalla inicial

@app.route("/")
def inicio():
    if "usuario_id" in session:
        return redirect(url_for("biblioteca"))

    return redirect(url_for("login"))


# Registro de usuarios

@app.route("/registro", methods=["GET", "POST"])
def registro():

    if "usuario_id" in session:
        return redirect(url_for("biblioteca"))

    if request.method == "POST":

        nombre = request.form.get("nombre", "").strip()
        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")
        confirmar = request.form.get("confirmar_password", "")

        if not nombre or not email or not password:
            flash("Completa todos los campos.", "error")
            return render_template("registro.html")

        if len(nombre) > 100 or len(email) > 255:
            flash("Revisa la longitud de los campos.", "error")
            return render_template("registro.html")

        if "@" not in email:
            flash("Ingresa un correo valido.", "error")
            return render_template("registro.html")

        if len(password) < 8:
            flash(
                "La contraseña debe tener al menos 8 caracteres.",
                "error"
            )
            return render_template("registro.html")

        if password != confirmar:
            flash("Las contraseñas no coinciden.", "error")
            return render_template("registro.html")

        password_hash = generate_password_hash(password)

        try:
            with get_db_connection() as conn:
                with conn.cursor() as cursor:

                    cursor.execute(
                        """
                        INSERT INTO usuarios
                            (nombre, email, password_hash)
                        VALUES (%s, %s, %s)
                        RETURNING id
                        """,
                        (nombre, email, password_hash)
                    )

                    usuario_id = cursor.fetchone()["id"]

                    estanterias = [
                        "Clásicos",
                        "Ficción",
                        "Fantasía",
                        "Favoritos"
                    ]

                    for estanteria in estanterias:
                        cursor.execute(
                            """
                            INSERT INTO estanterias
                                (usuario_id, nombre, predeterminada)
                            VALUES (%s, %s, TRUE)
                            """,
                            (usuario_id, estanteria)
                        )

            flash(
                "Tu cuenta fue creada correctamente.",
                "success"
            )

            return redirect(url_for("login"))

        except psycopg.errors.UniqueViolation:
            flash("Este correo ya esta registrado.", "error")

        except psycopg.Error:
            app.logger.exception("Error durante el registro")
            flash("No se pudo crear la cuenta.", "error")

    return render_template("registro.html")


# Inicio de sesion

@app.route("/login", methods=["GET", "POST"])
def login():

    if "usuario_id" in session:
        return redirect(url_for("biblioteca"))

    if request.method == "POST":

        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")

        try:
            with get_db_connection() as conn:
                with conn.cursor() as cursor:

                    cursor.execute(
                        """
                        SELECT id, nombre, email, password_hash
                        FROM usuarios
                        WHERE email = %s
                        """,
                        (email,)
                    )

                    usuario = cursor.fetchone()

            if usuario and check_password_hash(
                usuario["password_hash"], password
            ):
                session.clear()

                session["usuario_id"] = usuario["id"]
                session["nombre"] = usuario["nombre"]

                return redirect(url_for("biblioteca"))

            flash("Correo o contraseña incorrectos.", "error")

        except psycopg.Error:
            app.logger.exception("Error durante el inicio de sesion")
            flash("No se pudo iniciar sesion.", "error")

    return render_template("login.html")


# Cierre de sesion

@app.route("/logout", methods=["POST"])
@login_required
def logout():

    session.clear()

    return redirect(url_for("login"))


# Biblioteca personal

@app.route("/biblioteca")
@login_required
def biblioteca():

    return render_template("biblioteca.html")


# Verificacion de servicios

@app.route("/health")
def health():

    database_status = "Conectada"
    api_status = "Conectada"

    try:
        conn = get_db_connection()
        conn.close()

    except psycopg.Error:
        database_status = "Error de conexion"

    try:
        response = requests.get(
            f"{API_URL}/health",
            timeout=5
        )

        response.raise_for_status()

    except requests.RequestException:
        api_status = "Error de conexion"

    healthy = (
        database_status == "Conectada"
        and api_status == "Conectada"
    )

    return jsonify({
        "servicio": "Vellum WebApp",
        "base_de_datos": database_status,
        "api": api_status
    }), 200 if healthy else 503