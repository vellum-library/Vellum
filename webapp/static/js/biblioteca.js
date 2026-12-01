const modalImportar = document.getElementById("modalImportar");
const modalEliminar = document.getElementById("modalEliminar");
const modalAgregarEstanteria = document.getElementById("modalAgregarEstanteria");

const abrirImportar = document.getElementById("abrirImportar");
const importarVacio = document.getElementById("importarVacio");

const archivoEpub = document.getElementById("archivoEpub");
const nombreArchivo = document.getElementById("nombreArchivo");

const formImportar = document.getElementById("formImportar");
const confirmarImportar = document.getElementById("confirmarImportar");

const formEliminar = document.getElementById("formEliminar");
const tituloEliminar = document.getElementById("tituloEliminar");

const formAgregarEstanteria = document.getElementById("formAgregarEstanteria");
const tituloAgregar = document.getElementById("tituloAgregar");
const seleccionarEstanteria = document.getElementById("seleccionarEstanteria");


// Abrir ventana de importacion

abrirImportar.addEventListener("click", () => {
    modalImportar.showModal();
});

if (importarVacio) {

    importarVacio.addEventListener("click", () => {
        modalImportar.showModal();
    });

}


// Mostrar archivo seleccionado

archivoEpub.addEventListener("change", () => {

    const archivo = archivoEpub.files[0];

    archivoEpub.setCustomValidity("");

    if (!archivo) {
        nombreArchivo.textContent = "";
        return;
    }

    if (!archivo.name.toLowerCase().endsWith(".epub")) {

        archivoEpub.setCustomValidity(
            "Selecciona un archivo EPUB."
        );

    } else if (archivo.size > 45 * 1024 * 1024) {

        archivoEpub.setCustomValidity(
            "El archivo supera los 45 MB."
        );

    }

    nombreArchivo.textContent = archivo.name;

    archivoEpub.reportValidity();

});


// Mostrar estado de importacion

formImportar.addEventListener("submit", () => {

    confirmarImportar.disabled = true;
    confirmarImportar.textContent = "Importando...";

});


// Cerrar menus de opciones

function cerrarMenus() {

    document.querySelectorAll(".book-menu").forEach(menu => {
        menu.hidden = true;
    });

    document.querySelectorAll(".book-menu-button").forEach(button => {
        button.setAttribute("aria-expanded", "false");
    });

    document.querySelectorAll(".book-card").forEach(card => {
        card.style.zIndex = "";
    });

}


// Abrir menu de opciones

document.querySelectorAll(".book-menu-button").forEach(button => {

    button.addEventListener("click", event => {

        event.stopPropagation();

        const menu = button.nextElementSibling;
        const card = button.closest(".book-card");
        const estabaAbierto = !menu.hidden;

        cerrarMenus();

        if (!estabaAbierto) {

            menu.hidden = false;
            button.setAttribute("aria-expanded", "true");
            card.style.zIndex = "10";

        }

    });

});


// Cerrar menus al hacer clic fuera

document.addEventListener("click", event => {

    if (!event.target.closest(".book-options")) {
        cerrarMenus();
    }

});

document.addEventListener("keydown", event => {

    if (event.key === "Escape") {
        cerrarMenus();
    }

});


// Agregar libro a estanteria

document.querySelectorAll(".book-add").forEach(button => {

    button.addEventListener("click", () => {

        formAgregarEstanteria.reset();

        tituloAgregar.textContent = button.dataset.title;
        formAgregarEstanteria.action = button.dataset.url;

        seleccionarEstanteria.value = "";

        cerrarMenus();

        modalAgregarEstanteria.showModal();

    });

});


// Abrir ventana de eliminacion

document.querySelectorAll(".book-delete").forEach(button => {

    button.addEventListener("click", () => {

        const id = button.dataset.id;
        const titulo = button.dataset.title;

        tituloEliminar.textContent = titulo;

        formEliminar.action = `/libros/${id}/eliminar`;

        cerrarMenus();

        modalEliminar.showModal();

    });

});


// Cerrar ventanas

document.querySelectorAll("[data-close]").forEach(button => {

    button.addEventListener("click", () => {

        const modal = document.getElementById(
            button.dataset.close
        );

        modal.close();

    });

});