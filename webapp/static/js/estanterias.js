
const modalEstanteria = document.getElementById("modalEstanteria");

const abrirEstanteria = document.getElementById("abrirEstanteria");
const nuevaEstanteria = document.getElementById("nuevaEstanteria");

const cerrarEstanteria = document.getElementById("cerrarEstanteria");
const cancelarEstanteria = document.getElementById("cancelarEstanteria");

const formEstanteria = document.getElementById("formEstanteria");
const tituloModal = document.getElementById("tituloModalEstanteria");
const descripcionModal = document.getElementById("descripcionModalEstanteria");
const guardarEstanteria = document.getElementById("guardarEstanteria");

const nombre = document.getElementById("nombre");
const colores = document.querySelectorAll('input[name="color"]');

const imagenEstanteria = document.getElementById("imagenEstanteria");
const vistaPrevia = document.getElementById("vistaPreviaEstanteria");
const imagenVistaPrevia = document.getElementById("imagenVistaPrevia");
const nombreImagen = document.getElementById("nombreImagen");
const eliminarImagen = document.getElementById("eliminarImagen");
const quitarImagen = document.getElementById("quitarImagen");

const modalEliminar = document.getElementById("modalEliminarEstanteria");
const formEliminar = document.getElementById("formEliminarEstanteria");
const nombreEliminar = document.getElementById("nombreEliminarEstanteria");

const cerrarEliminar = document.getElementById("cerrarEliminarEstanteria");
const cancelarEliminar = document.getElementById("cancelarEliminarEstanteria");

const botonesMenu = document.querySelectorAll(".shelf-menu-button");

const COLOR_DEFAULT = "#38304F";
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

let imagenActual = "";
let imagenTemporal = "";


// Menu de opciones

function cerrarMenus() {

    botonesMenu.forEach(boton => {

        boton.setAttribute("aria-expanded", "false");

        const menu = boton.nextElementSibling;

        menu.hidden = true;

        boton.closest(".shelf-card").style.zIndex = "";

    });

}

botonesMenu.forEach(boton => {

    boton.addEventListener("click", event => {

        event.stopPropagation();

        const menu = boton.nextElementSibling;
        const estabaAbierto = !menu.hidden;

        cerrarMenus();

        if (!estabaAbierto) {

            menu.hidden = false;

            boton.setAttribute("aria-expanded", "true");

            boton.closest(".shelf-card").style.zIndex = "10";

        }

    });

});

document.addEventListener("click", event => {

    if (!event.target.closest(".shelf-options")) {
        cerrarMenus();
    }

});

document.addEventListener("keydown", event => {

    if (event.key === "Escape") {
        cerrarMenus();
    }

});


// Actualizar color de la vista previa

function actualizarColor() {

    const seleccionado = formEstanteria.querySelector(
        'input[name="color"]:checked'
    );

    const color = seleccionado
        ? seleccionado.value
        : COLOR_DEFAULT;

    vistaPrevia.style.backgroundColor = color;

    const icono = document.getElementById("iconoVistaPrevia");

    if (icono) {

        icono.style.color =
            color === "#F39F5A" || color === "#E8BCB9"
                ? "#451952"
                : "#E8BCB9";

    }

}

colores.forEach(color => {

    color.addEventListener("change", actualizarColor);

});


// Seleccionar color

function seleccionarColor(valor) {

    const existe = Array.from(colores).some(
        color => color.value === valor
    );

    colores.forEach(color => {

        color.checked = color.value === (
            existe ? valor : COLOR_DEFAULT
        );

    });

    actualizarColor();

}


// Liberar imagen temporal

function liberarImagenTemporal() {

    if (imagenTemporal) {

        URL.revokeObjectURL(imagenTemporal);

        imagenTemporal = "";

    }

}


// Mostrar imagen en la vista previa

function mostrarImagen(url, archivoNombre = "") {

    const icono = document.getElementById("iconoVistaPrevia");

    if (url) {

        imagenVistaPrevia.src = url;
        imagenVistaPrevia.hidden = false;

        if (icono) {
            icono.hidden = true;
        }

        eliminarImagen.hidden = false;

        nombreImagen.textContent = archivoNombre;
        nombreImagen.hidden = !archivoNombre;

    } else {

        imagenVistaPrevia.removeAttribute("src");
        imagenVistaPrevia.hidden = true;

        if (icono) {
            icono.hidden = false;
        }

        eliminarImagen.hidden = true;

        nombreImagen.textContent = "";
        nombreImagen.hidden = true;

    }

}


// Seleccionar imagen personalizada

imagenEstanteria.addEventListener("change", () => {

    const archivo = imagenEstanteria.files[0];

    if (!archivo) {
        return;
    }

    const extensionValida = /\.(jpg|jpeg|png)$/i.test(
        archivo.name
    );

    const tipoValido =
        !archivo.type ||
        ["image/jpeg", "image/png"].includes(archivo.type);

    if (!extensionValida || !tipoValido) {

        alert("Solo se permiten imágenes JPG o PNG.");

        imagenEstanteria.value = "";

        liberarImagenTemporal();

        mostrarImagen(
            quitarImagen.value === "1" ? "" : imagenActual
        );

        return;

    }

    if (archivo.size > MAX_IMAGE_SIZE) {

        alert("La imagen no puede superar los 5 MB.");

        imagenEstanteria.value = "";

        liberarImagenTemporal();

        mostrarImagen(
            quitarImagen.value === "1" ? "" : imagenActual
        );

        return;

    }

    liberarImagenTemporal();

    imagenTemporal = URL.createObjectURL(archivo);

    quitarImagen.value = "0";

    mostrarImagen(imagenTemporal, archivo.name);

});


// Quitar imagen personalizada

eliminarImagen.addEventListener("click", () => {

    imagenEstanteria.value = "";

    liberarImagenTemporal();

    quitarImagen.value = imagenActual ? "1" : "0";

    mostrarImagen("");

});


// Restablecer formulario

function limpiarFormulario() {

    liberarImagenTemporal();

    formEstanteria.reset();

    imagenActual = "";

    quitarImagen.value = "0";

    guardarEstanteria.disabled = false;

    mostrarImagen("");

    seleccionarColor(COLOR_DEFAULT);

}


// Abrir ventana de creacion

function abrirCreacion() {

    cerrarMenus();

    limpiarFormulario();

    formEstanteria.action = formEstanteria.dataset.crearUrl;

    tituloModal.textContent = "Crear estantería";

    descripcionModal.textContent =
        "Crea una colección para tus libros.";

    guardarEstanteria.textContent = "Crear estantería";

    modalEstanteria.showModal();

    nombre.focus();

}

abrirEstanteria.addEventListener("click", abrirCreacion);

nuevaEstanteria.addEventListener("click", abrirCreacion);


// Abrir ventana de edicion

document.querySelectorAll(".editar-estanteria").forEach(boton => {

    boton.addEventListener("click", () => {

        cerrarMenus();

        limpiarFormulario();

        formEstanteria.action = boton.dataset.url;

        tituloModal.textContent = "Editar estantería";

        descripcionModal.textContent =
            "Personaliza tu colección.";

        guardarEstanteria.textContent = "Guardar cambios";

        nombre.value = boton.dataset.nombre;

        seleccionarColor(
            boton.dataset.color || COLOR_DEFAULT
        );

        imagenActual = boton.dataset.imagen || "";

        mostrarImagen(imagenActual);

        modalEstanteria.showModal();

        nombre.focus();

    });

});


// Cerrar ventana de creacion o edicion

cerrarEstanteria.addEventListener("click", () => {

    modalEstanteria.close();

});

cancelarEstanteria.addEventListener("click", () => {

    modalEstanteria.close();

});

modalEstanteria.addEventListener("close", () => {

    limpiarFormulario();

});


// Enviar formulario

formEstanteria.addEventListener("submit", event => {

    nombre.value = nombre.value.trim();

    if (!nombre.value) {

        event.preventDefault();

        alert("Ingresa un nombre para la estantería.");

        nombre.focus();

        return;

    }

    guardarEstanteria.disabled = true;

    guardarEstanteria.textContent = "Guardando...";

});


// Abrir confirmacion de eliminacion

document.querySelectorAll(".eliminar-estanteria").forEach(boton => {

    boton.addEventListener("click", () => {

        cerrarMenus();

        formEliminar.action = boton.dataset.url;

        nombreEliminar.textContent = boton.dataset.nombre;

        modalEliminar.showModal();

    });

});


// Cerrar confirmacion de eliminacion

cerrarEliminar.addEventListener("click", () => {

    modalEliminar.close();

});

cancelarEliminar.addEventListener("click", () => {

    modalEliminar.close();

});
