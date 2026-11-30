const modalImportar = document.getElementById("modalImportar");
const modalEliminar = document.getElementById("modalEliminar");

const abrirImportar = document.getElementById("abrirImportar");
const importarVacio = document.getElementById("importarVacio");

const archivoEpub = document.getElementById("archivoEpub");
const nombreArchivo = document.getElementById("nombreArchivo");

const formImportar = document.getElementById("formImportar");
const confirmarImportar = document.getElementById("confirmarImportar");

const formEliminar = document.getElementById("formEliminar");
const tituloEliminar = document.getElementById("tituloEliminar");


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


// Abrir ventana de eliminacion

document.querySelectorAll(".book-delete").forEach(button => {

    button.addEventListener("click", () => {

        const id = button.dataset.id;
        const titulo = button.dataset.title;

        tituloEliminar.textContent = titulo;

        formEliminar.action = `/libros/${id}/eliminar`;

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