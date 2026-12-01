// Elementos del lector

const lector = document.getElementById("lector");

const visorEpub = document.getElementById("visorEpub");

const cargandoLibro = document.getElementById("cargandoLibro");

const errorLectura = document.getElementById("errorLectura");

const mensajeError = document.getElementById("mensajeError");

const paginaAnterior = document.getElementById("paginaAnterior");

const paginaSiguiente = document.getElementById("paginaSiguiente");

const abrirIndice = document.getElementById("abrirIndice");

const cerrarIndice = document.getElementById("cerrarIndice");

const panelIndice = document.getElementById("panelIndice");

const listaCapitulos = document.getElementById("listaCapitulos");

const abrirAjustes = document.getElementById("abrirAjustes");

const cerrarAjustes = document.getElementById("cerrarAjustes");

const panelAjustes = document.getElementById("panelAjustes");

const disminuirLetra = document.getElementById("disminuirLetra");

const aumentarLetra = document.getElementById("aumentarLetra");

const tamanoLetra = document.getElementById("tamanoLetra");

const capituloActual = document.getElementById("capituloActual");

const porcentajeLectura = document.getElementById("porcentajeLectura");

const barraProgreso = document.getElementById("barraProgreso");

const progresoLectura = document.getElementById("progresoLectura");

// Configuracion inicial

let libro = null;

let rendition = null;

let porcentajeFuente = 100;

let temaActual = "dark";

let capitulos = [];

let ubicacionActual = null;

let ubicacionesGeneradas = false;

let lectorListo = false;

let navegando = false;
let progresoDisponible = false;
let porcentajeActual = 0;
let pendiente = null;
let guardando = false;
let temporizador = null;
let ultimoGuardado = null;

// Consultar la ultima posicion guardada
async function recuperarProgreso() {
    try {
        const respuesta = await fetch(lector.dataset.progresoUrl, {
            credentials: "same-origin",
            cache: "no-store"
        });
        if (!respuesta.ok || respuesta.redirected) {
            throw new Error("No se pudo consultar el progreso.");
        }
        const datos = await respuesta.json();
        progresoDisponible = true;
        porcentajeActual = Math.max(0, Math.min(100, Number(datos.porcentaje) || 0));
        return datos.posicion_cfi || null;
    } catch (error) {
        console.error("Error al recuperar progreso:", error);
        // Evitar sobrescribir una posicion que no pudimos consultar.
        return null;
    }
}

// Guardar cambios de forma secuencial
async function guardarProgreso() {
    clearTimeout(temporizador);
    if (!progresoDisponible || guardando || !pendiente) return;
    const datos = pendiente;
    pendiente = null;
    guardando = true;
    try {
        const respuesta = await fetch(lector.dataset.progresoUrl, {
            method: "PUT",
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json",
                "X-CSRFToken": lector.dataset.csrfToken
            },
            body: JSON.stringify(datos),
            keepalive: true
        });
        if (!respuesta.ok || respuesta.redirected) {
            throw new Error("No se pudo guardar el progreso.");
        }
        ultimoGuardado = JSON.stringify(datos);
    } catch (error) {
        console.error("Error al guardar progreso:", error);
        if (!pendiente) pendiente = datos;
    } finally {
        guardando = false;
        if (pendiente) {
            temporizador = setTimeout(guardarProgreso, 1000);
        }
    }
}

function programarGuardado(location) {
    if (!lectorListo || !progresoDisponible || !location?.start?.cfi) return;
    const datos = {
        posicion_cfi: location.start.cfi,
        porcentaje: Math.round(porcentajeActual * 100) / 100
    };
    if (!guardando && JSON.stringify(datos) === ultimoGuardado) {
        pendiente = null;
        clearTimeout(temporizador);
        return;
    }
    pendiente = datos;
    clearTimeout(temporizador);
    temporizador = setTimeout(guardarProgreso, 500);
}

// Intentar guardar antes de abandonar la pantalla
window.addEventListener("pagehide", guardarProgreso);
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") guardarProgreso();
});

// Esperar el guardado al regresar mediante el enlace del lector
const enlaceRegreso = document.querySelector(".reader-back");
if (enlaceRegreso) {
    enlaceRegreso.addEventListener("click", async event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        const limite = Date.now() + 2500;
        while ((guardando || pendiente) && Date.now() < limite) {
            if (!guardando) await guardarProgreso();
            if (guardando || pendiente) await new Promise(resolve => setTimeout(resolve, 100));
        }
        window.location.href = enlaceRegreso.href;
    });
}

// Mostrar errores de lectura

function mostrarError(mensaje) {

    lectorListo = false;

    cargandoLibro.hidden = true;

    errorLectura.hidden = false;

    mensajeError.textContent = mensaje;

    paginaAnterior.disabled = true;

    paginaSiguiente.disabled = true;

}

// Configurar temas

function configurarTemas() {

    const temas = {

        light: {

            fondo: "#FFFFFF",

            texto: "#302B32",

            enlace: "#662549"

        },

        sepia: {

            fondo: "#F5E9D5",

            texto: "#594534",

            enlace: "#8C5035"

        },

        dark: {

            fondo: "#29243E",

            texto: "#E8BCB9",

            enlace: "#F39F5A"

        }

    };

    Object.entries(temas).forEach(([nombre, colores]) => {

        rendition.themes.register(nombre, {

            "html": {

                "background": `${colores.fondo} !important`

            },

            "body": {

                "background": `${colores.fondo} !important`,

                "color": `${colores.texto} !important`,

                "font-family": "Georgia, serif !important",

                "line-height": "1.8 !important",

                "padding": "0 !important",

                "margin": "0 !important"

            },

            "p, span, div, li, blockquote, h1, h2, h3, h4, h5, h6": {

                "color": `${colores.texto} !important`

            },

            "a": {

                "color": `${colores.enlace} !important`

            },

            "img": {

                "max-width": "100% !important",

                "max-height": "100% !important",

                "object-fit": "contain"

            }

        });

    });

}

// Cambiar tema de lectura

function cambiarTema(tema) {

    if (!["light", "sepia", "dark"].includes(tema)) {

        return;

    }

    temaActual = tema;

    lector.dataset.theme = tema;

    if (rendition) {

    const colores = {

        light: {

            fondo: "#FFFFFF",

            texto: "#302B32",

            enlace: "#662549"

        },

        sepia: {

            fondo: "#F5E9D5",

            texto: "#594534",

            enlace: "#8C5035"

        },

        dark: {

            fondo: "#29243E",

            texto: "#E8BCB9",

            enlace: "#F39F5A"

        }

    };

    rendition.themes.select(tema);

    rendition.themes.override(

        "background-color",

        colores[tema].fondo,

        true

    );

    rendition.themes.override(

        "color",

        colores[tema].texto,

        true

    );

    }

    document.querySelectorAll(".theme-option").forEach(button => {

        const seleccionado = button.dataset.theme === tema;

        button.classList.toggle("active", seleccionado);

        button.setAttribute(

            "aria-pressed",

            String(seleccionado)

        );

    });

}

document.querySelectorAll(".theme-option").forEach(button => {

    button.addEventListener("click", () => {

        cambiarTema(button.dataset.theme);

    });

});

// Cambiar tamaño de letra

function actualizarTamanoLetra() {

    tamanoLetra.textContent = `${porcentajeFuente}%`;

    disminuirLetra.disabled = porcentajeFuente <= 80;

    aumentarLetra.disabled = porcentajeFuente >= 160;

    if (rendition) {

        rendition.themes.fontSize(

            `${porcentajeFuente}%`

        );

    }

}

disminuirLetra.addEventListener("click", () => {

    if (porcentajeFuente > 80) {

        porcentajeFuente -= 10;

        actualizarTamanoLetra();

    }

});

aumentarLetra.addEventListener("click", () => {

    if (porcentajeFuente < 160) {

        porcentajeFuente += 10;

        actualizarTamanoLetra();

    }

});

// Gestionar paneles

function cerrarPaneles() {

    panelIndice.hidden = true;

    panelAjustes.hidden = true;

    abrirIndice.setAttribute("aria-expanded", "false");

    abrirAjustes.setAttribute("aria-expanded", "false");

}

abrirIndice.addEventListener("click", () => {

    const estabaAbierto = !panelIndice.hidden;

    cerrarPaneles();

    if (!estabaAbierto) {

        panelIndice.hidden = false;

        abrirIndice.setAttribute(

            "aria-expanded",

            "true"

        );

    }

});

abrirAjustes.addEventListener("click", () => {

    const estabaAbierto = !panelAjustes.hidden;

    cerrarPaneles();

    if (!estabaAbierto) {

        panelAjustes.hidden = false;

        abrirAjustes.setAttribute(

            "aria-expanded",

            "true"

        );

    }

});

cerrarIndice.addEventListener("click", cerrarPaneles);

cerrarAjustes.addEventListener("click", cerrarPaneles);

document.addEventListener("click", event => {

    if (!event.target.closest(

        ".reader-panel, .reader-tools"

    )) {

        cerrarPaneles();

    }

});

// Crear indice de capitulos

function crearIndice(elementos, nivel = 0) {

    elementos.forEach(elemento => {

        const titulo = (

            elemento.label || "Sin título"

        ).trim();

        if (elemento.href) {

            const button = document.createElement("button");

            button.type = "button";

            button.textContent = titulo;

            button.dataset.href = elemento.href;

            button.style.paddingLeft = `${12 + nivel * 14}px`;

            capitulos.push({

                titulo: titulo,

                href: elemento.href,

                button: button

            });

            button.addEventListener("click", async () => {

                if (!lectorListo || navegando) {

                    return;

                }

                navegando = true;

                try {

                    await rendition.display(elemento.href);

                    cerrarPaneles();

                } catch (error) {

                    console.error(

                        "No se pudo abrir el capítulo:",

                        error

                    );

                } finally {

                    navegando = false;

                }

            });

            listaCapitulos.appendChild(button);

        }

        if (elemento.subitems && elemento.subitems.length) {

            crearIndice(elemento.subitems, nivel + 1);

        }

    });

}

// Normalizar rutas de capitulos

function normalizarRuta(ruta) {

    let resultado = String(ruta || "").split("#")[0];

    try {

        resultado = decodeURIComponent(resultado);

    } catch (error) {

        // Conservar la ruta original

    }

    return resultado.replace(/^(\.\/|\/)+/, "");

}

// Identificar capitulo actual

function actualizarCapitulo(location) {

    if (!location || !location.start) {

        return;

    }

    const rutaActual = normalizarRuta(

        location.start.href

    );

    const capitulo = capitulos.find(item => {

        const rutaCapitulo = normalizarRuta(item.href);

        return rutaActual === rutaCapitulo ||

            rutaActual.endsWith("/" + rutaCapitulo) ||

            rutaCapitulo.endsWith("/" + rutaActual);

    });

    capitulos.forEach(item => {

        item.button.classList.toggle(

            "active",

            item === capitulo

        );

    });

    if (capitulo) {

        capituloActual.textContent = capitulo.titulo;

    } else {

        capituloActual.textContent = "En lectura";

    }

}

// Actualizar progreso visual

function actualizarProgreso(location) {

    if (!location || !location.start) {

        return;

    }

    ubicacionActual = location;

    actualizarCapitulo(location);

    paginaAnterior.disabled = !lectorListo || Boolean(location.atStart);

    paginaSiguiente.disabled = !lectorListo || Boolean(location.atEnd);

    if (!ubicacionesGeneradas) {

        programarGuardado(location);
        return;

    }

    let porcentaje = libro.locations.percentageFromCfi(

        location.start.cfi

    ) * 100;

    if (location.atStart) {

        porcentaje = 0;

    }

    if (location.atEnd) {

        porcentaje = 100;

    }

    if (!Number.isFinite(porcentaje)) {

        return;

    }

    porcentaje = Math.max(

        0,

        Math.min(100, porcentaje)

    );

    porcentajeActual = porcentaje;
    const porcentajeRedondeado = Math.round(porcentaje);

    porcentajeLectura.textContent = `${porcentajeRedondeado}%`;

    barraProgreso.style.width = `${porcentaje}%`;

    progresoLectura.setAttribute(

        "aria-valuenow",

        porcentajeRedondeado

    );

    programarGuardado(location);

}

// Navegar entre paginas

async function cambiarPagina(direccion) {

    if (!lectorListo || navegando) {

        return;

    }

    if (direccion === "anterior" && paginaAnterior.disabled) {

        return;

    }

    if (direccion === "siguiente" && paginaSiguiente.disabled) {

        return;

    }

    navegando = true;

    try {

        if (direccion === "anterior") {

            await rendition.prev();

        } else {

            await rendition.next();

        }

    } catch (error) {

        console.error(

            "Error al cambiar de página:",

            error

        );

    } finally {

        navegando = false;

    }

}

paginaAnterior.addEventListener("click", () => {

    cambiarPagina("anterior");

});

paginaSiguiente.addEventListener("click", () => {

    cambiarPagina("siguiente");

});

// Navegacion mediante teclado

function manejarTeclado(event) {

    if (event.key === "Escape") {

        cerrarPaneles();

        return;

    }

    if (event.ctrlKey || event.altKey || event.metaKey) {

        return;

    }

    if (!panelIndice.hidden || !panelAjustes.hidden) {

        return;

    }

    if (event.key === "ArrowLeft") {

        event.preventDefault();

        cambiarPagina("anterior");

    }

    if (event.key === "ArrowRight") {

        event.preventDefault();

        cambiarPagina("siguiente");

    }

}

document.addEventListener("keydown", manejarTeclado);

// Inicializar lector EPUB

async function iniciarLector() {

    try {

        if (typeof ePub !== "function") {

            throw new Error(

                "No se pudo cargar epub.js."

            );

        }

        const respuesta = await fetch(

            lector.dataset.epubUrl,

            {

                credentials: "same-origin"

            }

        );

        if (!respuesta.ok) {

            throw new Error(

                "No se pudo recuperar el archivo EPUB."

            );

        }

        const contenido = await respuesta.arrayBuffer();

        // Abrir archivo EPUB

        libro = ePub(contenido);

        await libro.ready;

        // Configurar visualizacion

        rendition = libro.renderTo(visorEpub, {

            width: "100%",

            height: "100%",

            flow: "paginated",

            spread: "none",

            allowScriptedContent: false

        });

        configurarTemas();

        cambiarTema(temaActual);

        actualizarTamanoLetra();

        // Eventos del lector

        rendition.on("relocated", location => {

            actualizarProgreso(location);

        });

        rendition.on("keydown", manejarTeclado);

        rendition.on("click", cerrarPaneles);

        // Recuperar la ultima posicion antes de mostrar el libro
        const posicionGuardada = await recuperarProgreso();
        porcentajeLectura.textContent = `${Math.round(porcentajeActual)}%`;
        barraProgreso.style.width = `${porcentajeActual}%`;
        progresoLectura.setAttribute("aria-valuenow", Math.round(porcentajeActual));

        if (posicionGuardada) {
            try {
                await rendition.display(posicionGuardada);
            } catch (error) {
                console.error("No se pudo retomar la posicion:", error);
                progresoDisponible = false;
                await rendition.display();
            }
        } else {
            await rendition.display();
        }

        lectorListo = true;

        cargandoLibro.hidden = true;

        paginaAnterior.disabled = false;

        paginaSiguiente.disabled = false;

        if (ubicacionActual) {

            actualizarProgreso(ubicacionActual);

        }

        // Cargar indice

        try {

            const navegacion = await libro.loaded.navigation;

            listaCapitulos.replaceChildren();

            crearIndice(navegacion.toc || []);

            if (!capitulos.length) {

                const mensaje = document.createElement("p");

                mensaje.textContent =

                    "Este libro no contiene un índice disponible.";

                listaCapitulos.appendChild(mensaje);

            }

            if (ubicacionActual) {

                actualizarCapitulo(ubicacionActual);

            }

        } catch (error) {

            listaCapitulos.textContent =

                "No se pudo cargar el índice.";

        }

        // Generar ubicaciones para calcular el progreso

        try {

            await libro.locations.generate(1600);

            ubicacionesGeneradas = true;

            if (ubicacionActual) {

                actualizarProgreso(ubicacionActual);

            }

        } catch (error) {

            console.error(

                "No se pudo calcular el progreso:",

                error

            );

            porcentajeLectura.textContent = "—";

        }

    } catch (error) {

        console.error("Error al abrir EPUB:", error);

        mostrarError(

            "No se pudo abrir el libro. Verifica el archivo EPUB y tu conexión a Internet."

        );

    }

}

// Iniciar lectura

iniciarLector();
