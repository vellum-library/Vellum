const modalEstanteria = document.getElementById("modalEstanteria");

const abrirEstanteria = document.getElementById("abrirEstanteria");
const nuevaEstanteria = document.getElementById("nuevaEstanteria");

const cerrarEstanteria = document.getElementById("cerrarEstanteria");
const cancelarEstanteria = document.getElementById("cancelarEstanteria");


// Abrir ventana

abrirEstanteria.addEventListener("click", () => {
    modalEstanteria.showModal();
});

nuevaEstanteria.addEventListener("click", () => {
    modalEstanteria.showModal();
});


// Cerrar ventana

cerrarEstanteria.addEventListener("click", () => {
    modalEstanteria.close();
});

cancelarEstanteria.addEventListener("click", () => {
    modalEstanteria.close();
});