const modalQuitarLibro = document.getElementById("modalQuitarLibro");

const libroIdQuitar = document.getElementById("libroIdQuitar");
const tituloQuitar = document.getElementById("tituloQuitar");

const cerrarQuitarLibro = document.getElementById("cerrarQuitarLibro");
const cancelarQuitarLibro = document.getElementById("cancelarQuitarLibro");


// Abrir ventana para quitar libro

document.querySelectorAll(".book-remove").forEach(button => {

    button.addEventListener("click", () => {

        libroIdQuitar.value = button.dataset.id;
        tituloQuitar.textContent = button.dataset.title;

        modalQuitarLibro.showModal();

    });

});


// Cerrar ventana

cerrarQuitarLibro.addEventListener("click", () => {

    modalQuitarLibro.close();

});

cancelarQuitarLibro.addEventListener("click", () => {

    modalQuitarLibro.close();

});