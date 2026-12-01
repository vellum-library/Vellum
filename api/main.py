import os
import uuid
import zipfile
import psycopg
import ebooklib

from pathlib import Path
from ebooklib import epub
from psycopg.rows import dict_row

from pydantic import BaseModel, Field

from fastapi import (
    FastAPI, UploadFile, File,
    Form, HTTPException
)
from fastapi.responses import JSONResponse, FileResponse

app = FastAPI(
    title="Vellum API",
    description="API para la gestion de libros electronicos",
    version="1.0.0"
)

UPLOAD_DIR = Path("/app/uploads")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

MAX_SIZE = 45 * 1024 * 1024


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


# Pantalla inicial de la API

# Modelo para guardar el progreso de lectura

class ProgresoLectura(BaseModel):

    posicion_cfi: str = Field(min_length=1, max_length=10000)
    porcentaje: float = Field(ge=0, le=100)


@app.get("/")
def inicio():
    return {
        "mensaje": "Bienvenido a Vellum API"
    }


# Verificacion de la base de datos

@app.get("/health")
def health():
    try:
        conn = get_db_connection()
        conn.close()

        return {
            "servicio": "Vellum API",
            "base_de_datos": "Conectada"
        }

    except psycopg.Error:
        return JSONResponse(
            status_code=503,
            content={
                "servicio": "Vellum API",
                "base_de_datos": "Error de conexion"
            }
        )


# Importar libro EPUB

@app.post("/api/libros", status_code=201)
def importar_libro(
    usuario_id: int = Form(...),
    archivo: UploadFile = File(...)
):

    if not archivo.filename or not archivo.filename.lower().endswith(".epub"):
        raise HTTPException(
            status_code=400,
            detail="Solo se permiten archivos EPUB."
        )

    identificador = uuid.uuid4().hex

    ruta_epub = UPLOAD_DIR / f"{identificador}.epub"
    ruta_portada = None
    guardado = False

    try:
        contenido = archivo.file.read(MAX_SIZE + 1)

        if len(contenido) > MAX_SIZE:
            raise HTTPException(
                status_code=413,
                detail="El archivo supera los 45 MB."
            )

        ruta_epub.write_bytes(contenido)

        # Validar estructura del EPUB

        with zipfile.ZipFile(ruta_epub) as comprimido:

            if sum(
                item.file_size
                for item in comprimido.infolist()
            ) > 200 * 1024 * 1024:
                raise HTTPException(
                    status_code=400,
                    detail="El contenido del EPUB es demasiado grande."
                )

            if comprimido.read("mimetype") != b"application/epub+zip":
                raise HTTPException(
                    status_code=400,
                    detail="El archivo no es un EPUB valido."
                )

        # Extraer informacion del libro

        libro = epub.read_epub(str(ruta_epub))

        titulos = libro.get_metadata("DC", "title")
        autores = libro.get_metadata("DC", "creator")

        titulo = (
            titulos[0][0]
            if titulos and titulos[0][0]
            else Path(archivo.filename).stem
        )

        autor = (
            autores[0][0]
            if autores and autores[0][0]
            else "Autor desconocido"
        )

        titulo = titulo.strip()[:255] or "Sin titulo"
        autor = autor.strip()[:255] or "Autor desconocido"

        # Buscar portada

        portadas = list(
            libro.get_items_of_type(ebooklib.ITEM_COVER)
        )

        if not portadas:
            portadas = [
                item for item in libro.get_items()
                if "cover-image" in getattr(item, "properties", [])
            ]

        if portadas:

            imagen = portadas[0].get_content()

            extension = None

            if imagen.startswith(b"\xff\xd8\xff"):
                extension = ".jpg"

            elif imagen.startswith(b"\x89PNG\r\n\x1a\n"):
                extension = ".png"

            if extension:
                ruta_portada = UPLOAD_DIR / (
                    identificador + extension
                )

                ruta_portada.write_bytes(imagen)

        # Registrar libro en PostgreSQL

        with get_db_connection() as conn:
            with conn.cursor() as cursor:

                cursor.execute(
                    """
                    INSERT INTO libros (
                        usuario_id,
                        titulo,
                        autor,
                        archivo_epub,
                        portada
                    )
                    VALUES (%s, %s, %s, %s, %s)
                    RETURNING id, titulo, autor
                    """,
                    (
                        usuario_id,
                        titulo,
                        autor,
                        ruta_epub.name,
                        ruta_portada.name if ruta_portada else None
                    )
                )

                resultado = cursor.fetchone()

        guardado = True

        return {
            "mensaje": "Libro importado correctamente.",
            "libro": resultado
        }

    except HTTPException:
        raise

    except psycopg.Error:
        raise HTTPException(
            status_code=500,
            detail="No se pudo guardar el libro."
        )

    except OSError:
        raise HTTPException(
            status_code=500,
            detail="No se pudo almacenar el archivo."
        )

    except Exception:
        raise HTTPException(
            status_code=400,
            detail="No se pudo procesar el archivo EPUB."
        )

    finally:
        if not guardado:
            ruta_epub.unlink(missing_ok=True)

            if ruta_portada:
                ruta_portada.unlink(missing_ok=True)

        archivo.file.close()


# Consultar y buscar libros

@app.get("/api/libros")
def consultar_libros(
    usuario_id: int,
    buscar: str = ""
):

    with get_db_connection() as conn:
        with conn.cursor() as cursor:

            cursor.execute(
                """
                SELECT
                    id,
                    titulo,
                    autor,
                    portada,
                    fecha_importacion
                FROM libros
                WHERE usuario_id = %s
                AND (
                    titulo ILIKE %s
                    OR autor ILIKE %s
                )
                ORDER BY fecha_importacion DESC, id DESC
                """,
                (
                    usuario_id,
                    f"%{buscar}%",
                    f"%{buscar}%"
                )
            )

            return cursor.fetchall()


# Consultar un libro

@app.get("/api/libros/{libro_id}")
def consultar_libro(
    libro_id: int,
    usuario_id: int
):

    with get_db_connection() as conn:
        with conn.cursor() as cursor:

            cursor.execute(
                """
                SELECT id, titulo, autor, portada
                FROM libros
                WHERE id = %s
                AND usuario_id = %s
                """,
                (libro_id, usuario_id)
            )

            libro = cursor.fetchone()

    if not libro:
        raise HTTPException(
            status_code=404,
            detail="Libro no encontrado."
        )

    return libro


# Obtener portada de un libro

@app.get("/api/libros/{libro_id}/portada")
def obtener_portada(
    libro_id: int,
    usuario_id: int
):

    libro = consultar_libro(libro_id, usuario_id)

    if not libro["portada"]:
        raise HTTPException(
            status_code=404,
            detail="Portada no disponible."
        )

    ruta = UPLOAD_DIR / libro["portada"]

    if not ruta.is_file():
        raise HTTPException(
            status_code=404,
            detail="Portada no encontrada."
        )

    return FileResponse(ruta)


# Obtener archivo EPUB de un libro

@app.get("/api/libros/{libro_id}/epub")
def obtener_epub(
    libro_id: int,
    usuario_id: int
):

    with get_db_connection() as conn:
        with conn.cursor() as cursor:

            cursor.execute(
                """
                SELECT archivo_epub
                FROM libros
                WHERE id = %s
                AND usuario_id = %s
                """,
                (libro_id, usuario_id)
            )

            libro = cursor.fetchone()

    if not libro:
        raise HTTPException(
            status_code=404,
            detail="Libro no encontrado."
        )

    ruta = UPLOAD_DIR / libro["archivo_epub"]

    if not ruta.is_file():
        raise HTTPException(
            status_code=404,
            detail="Archivo EPUB no encontrado."
        )

    return FileResponse(
        ruta,
        media_type="application/epub+zip"
    )

# Consultar progreso de lectura

@app.get("/api/libros/{libro_id}/progreso")
def consultar_progreso(libro_id: int, usuario_id: int):

    with get_db_connection() as conn:

        with conn.cursor() as cursor:

            cursor.execute(
                """
                SELECT
                    l.id,
                    p.posicion_cfi,
                    p.porcentaje,
                    p.ultima_lectura
                FROM libros l
                LEFT JOIN progreso_lectura p
                    ON l.id = p.libro_id
                WHERE l.id = %s
                AND l.usuario_id = %s
                """,
                (libro_id, usuario_id)
            )

            progreso = cursor.fetchone()

    if not progreso:

        raise HTTPException(
            status_code=404,
            detail="Libro no encontrado."
        )

    return {
        "libro_id": libro_id,
        "posicion_cfi": progreso["posicion_cfi"],
        "porcentaje": float(progreso["porcentaje"] or 0),
        "ultima_lectura": progreso["ultima_lectura"]
    }

 # Guardar o actualizar progreso de lectura

@app.put("/api/libros/{libro_id}/progreso")
def guardar_progreso(
    libro_id: int,
    usuario_id: int,
    progreso: ProgresoLectura
):

    with get_db_connection() as conn:

        with conn.cursor() as cursor:

            cursor.execute(
                """
                SELECT id
                FROM libros
                WHERE id = %s
                AND usuario_id = %s
                FOR UPDATE
                """,
                (libro_id, usuario_id)
            )

            libro = cursor.fetchone()

            if not libro:

                raise HTTPException(
                    status_code=404,
                    detail="Libro no encontrado."
                )

            cursor.execute(
                """
                INSERT INTO progreso_lectura (
                    libro_id,
                    posicion_cfi,
                    porcentaje,
                    ultima_lectura
                )
                VALUES (%s, %s, %s, CURRENT_TIMESTAMP)

                ON CONFLICT (libro_id)
                DO UPDATE SET
                    posicion_cfi = EXCLUDED.posicion_cfi,
                    porcentaje = EXCLUDED.porcentaje,
                    ultima_lectura = CURRENT_TIMESTAMP
                """,
                (
                    libro_id,
                    progreso.posicion_cfi,
                    progreso.porcentaje
                )
            )

        conn.commit()

    return {
        "mensaje": "Progreso guardado correctamente.",
        "libro_id": libro_id,
        "posicion_cfi": progreso.posicion_cfi,
        "porcentaje": progreso.porcentaje
    }
    
       
# Eliminar libro

@app.delete("/api/libros/{libro_id}")
def eliminar_libro(
    libro_id: int,
    usuario_id: int
):

    with get_db_connection() as conn:
        with conn.cursor() as cursor:

            cursor.execute(
                """
                DELETE FROM libros
                WHERE id = %s
                AND usuario_id = %s
                RETURNING archivo_epub, portada
                """,
                (libro_id, usuario_id)
            )

            libro = cursor.fetchone()

            if not libro:
                raise HTTPException(
                    status_code=404,
                    detail="Libro no encontrado."
                )

    (UPLOAD_DIR / libro["archivo_epub"]).unlink(
        missing_ok=True
    )

    if libro["portada"]:
        (UPLOAD_DIR / libro["portada"]).unlink(
            missing_ok=True
        )

    return {
        "mensaje": "Libro eliminado correctamente."
    }