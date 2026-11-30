import os
import psycopg
import requests
from io import BytesIO
from flask import send_file, abort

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


# Consultar y buscar libros

@app.route("/biblioteca")
@login_required
def biblioteca():

    buscar = request.args.get("buscar", "").strip()
    libros = []

    try:
        response = requests.get(
            f"{API_URL}/api/libros",
            params={
                "usuario_id": session["usuario_id"],
                "buscar": buscar
            },
            timeout=10
        )

        response.raise_for_status()
        libros = response.json()

    except requests.RequestException:
        flash("No se pudo consultar la biblioteca.", "error")

    return render_template(
        "biblioteca.html",
        libros=libros,
        buscar=buscar
    )


# Importar libro

@app.route("/libros/importar", methods=["POST"])
@login_required
def importar_libro():

    archivo = request.files.get("archivo")

    if not archivo or not archivo.filename:
        flash("Selecciona un archivo EPUB.", "error")
        return redirect(url_for("biblioteca"))

    if not archivo.filename.lower().endswith(".epub"):
        flash("Solo se permiten archivos EPUB.", "error")
        return redirect(url_for("biblioteca"))

    try:
        response = requests.post(
            f"{API_URL}/api/libros",
            data={
                "usuario_id": session["usuario_id"]
            },
            files={
                "archivo": (
                    archivo.filename,
                    archivo.stream,
                    "application/epub+zip"
                )
            },
            timeout=60
        )

        if response.status_code == 201:
            flash("Libro importado correctamente.", "success")

        else:
            mensaje = response.json().get(
                "detail",
                "No se pudo importar el libro."
            )

            flash(mensaje, "error")

    except (requests.RequestException, ValueError):
        flash("No se pudo importar el libro.", "error")

    return redirect(url_for("biblioteca"))


# Mostrar portada

@app.route("/libros/<int:libro_id>/portada")
@login_required
def portada_libro(libro_id):

    try:
        response = requests.get(
            f"{API_URL}/api/libros/{libro_id}/portada",
            params={
                "usuario_id": session["usuario_id"]
            },
            timeout=10
        )

        if response.status_code == 200:
            return send_file(
                BytesIO(response.content),
                mimetype=response.headers.get(
                    "Content-Type",
                    "image/jpeg"
                ),
                max_age=0
            )

    except requests.RequestException:
        pass

    abort(404)


# Eliminar libro

@app.route("/libros/<int:libro_id>/eliminar", methods=["POST"])
@login_required
def eliminar_libro(libro_id):

    try:
        response = requests.delete(
            f"{API_URL}/api/libros/{libro_id}",
            params={
                "usuario_id": session["usuario_id"]
            },
            timeout=15
        )

        if response.status_code == 200:

            with get_db_connection() as conn:
                with conn.cursor() as cursor:

                    cursor.execute(
                        """
                        DELETE FROM estanterias_libros
                        WHERE libro_id = %s
                        AND estanteria_id IN (
                            SELECT id
                            FROM estanterias
                            WHERE usuario_id = %s
                        )
                        """,
                        (libro_id, session["usuario_id"])
                    )

            flash("Libro eliminado correctamente.", "success")

        else:
            flash("No se pudo eliminar el libro.", "error")

    except (requests.RequestException, psycopg.Error):
        flash(
            "Ocurrio un error al procesar la eliminacion.",
            "error"
        )

    return redirect(url_for("biblioteca"))

# Consultar estanterias

@app.route("/estanterias")
@login_required
def estanterias():

    colecciones = []

    try:
        with get_db_connection() as conn:
            with conn.cursor() as cursor:

                cursor.execute(
                    """
                    SELECT
                        e.id,
                        e.nombre,
                        e.imagen,
                        e.predeterminada,
                        COUNT(el.libro_id) AS cantidad_libros
                    FROM estanterias e
                    LEFT JOIN estanterias_libros el
                        ON e.id = el.estanteria_id
                    WHERE e.usuario_id = %s
                    GROUP BY e.id
                    ORDER BY e.predeterminada DESC, e.id
                    """,
                    (session["usuario_id"],)
                )

                colecciones = cursor.fetchall()

    except psycopg.Error:
        flash("No se pudieron consultar las estanterías.", "error")

    return render_template(
        "estanterias.html",
        colecciones=colecciones
    )


# Crear estanteria

@app.route("/estanterias/crear", methods=["POST"])
@login_required
def crear_estanteria():

    nombre = request.form.get("nombre", "").strip()

    if not nombre or len(nombre) > 100:
        flash("Ingresa un nombre válido.", "error")
        return redirect(url_for("estanterias"))

    try:
        with get_db_connection() as conn:
            with conn.cursor() as cursor:

                cursor.execute(
                    """
                    INSERT INTO estanterias (
                        usuario_id,
                        nombre,
                        predeterminada
                    )
                    VALUES (%s, %s, FALSE)
                    """,
                    (session["usuario_id"], nombre)
                )

        flash("Estantería creada correctamente.", "success")

    except psycopg.errors.UniqueViolation:
        flash("Ya tienes una estantería con ese nombre.", "error")

    except psycopg.Error:
        flash("No se pudo crear la estantería.", "error")

    return redirect(url_for("estanterias"))


# Consultar contenido de una estanteria

@app.route("/estanterias/<int:estanteria_id>")
@login_required
def detalle_estanteria(estanteria_id):

    try:
        with get_db_connection() as conn:
            with conn.cursor() as cursor:

                cursor.execute(
                    """
                    SELECT id, nombre, imagen
                    FROM estanterias
                    WHERE id = %s
                    AND usuario_id = %s
                    """,
                    (estanteria_id, session["usuario_id"])
                )

                estanteria = cursor.fetchone()

                if not estanteria:
                    abort(404)

                cursor.execute(
                    """
                    SELECT libro_id
                    FROM estanterias_libros
                    WHERE estanteria_id = %s
                    """,
                    (estanteria_id,)
                )

                ids = {
                    fila["libro_id"]
                    for fila in cursor.fetchall()
                }

    except psycopg.Error:
        flash("No se pudo consultar la estantería.", "error")
        return redirect(url_for("estanterias"))

    libros = []

    if ids:

        try:
            response = requests.get(
                f"{API_URL}/api/libros",
                params={
                    "usuario_id": session["usuario_id"]
                },
                timeout=10
            )

            response.raise_for_status()

            libros = [
                libro for libro in response.json()
                if libro["id"] in ids
            ]

        except requests.RequestException:
            flash("No se pudieron consultar los libros.", "error")

    return render_template(
        "detalle_estanteria.html",
        estanteria=estanteria,
        libros=libros
    )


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