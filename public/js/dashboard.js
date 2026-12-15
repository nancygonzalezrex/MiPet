// Se obtienen los elementos principales del panel.
const $ = id => document.getElementById(id);
const menu = document.querySelectorAll('.menu-item');
let mascotas = [];

// Se consulta la información del panel desde el servidor.
async function cargarPanel() {
    try {
        const respuesta = await fetch('/api/veterinario/resumen');

        if (respuesta.status === 401 || respuesta.status === 403) {
            location.replace('/');
            return;
        }

        if (!respuesta.ok) {
            throw new Error('No se pudo cargar la información.');
        }

        const datos = await respuesta.json();

        // Se actualizan el perfil y los indicadores.
        $('nombreUsuario').textContent = datos.usuario.nombre;
        $('totalTutores').textContent = datos.totalTutores;
        $('totalMascotas').textContent = datos.totalMascotas;
        $('totalConsultas').textContent = datos.totalConsultas;
        $('totalControles').textContent = datos.totalControles;

        mascotas = datos.mascotas;
        mostrarMascotas(mascotas);

    } catch (error) {
        mostrarMensajeTabla('No se pudo cargar la información.');
    }
}

// Se presentan los mensajes de la tabla.
function mostrarMensajeTabla(mensaje) {
    const fila = $('tablaMascotas').insertRow();
    const celda = fila.insertCell();

    celda.colSpan = 5;
    celda.className = 'text-center';
    celda.textContent = mensaje;
}

// Se muestran las mascotas registradas.
function mostrarMascotas(registros) {
    $('tablaMascotas').replaceChildren();

    if (!registros.length) {
        mostrarMensajeTabla('No se encontraron mascotas.');
        return;
    }

    registros.forEach(mascota => {
        const fila = $('tablaMascotas').insertRow();

        // Se incorporan los datos como texto para evitar código HTML malicioso.
        [mascota.nombre, mascota.especie,
         mascota.raza, mascota.tutor].forEach(valor => {
            fila.insertCell().textContent = valor || '—';
        });

        fila.insertCell().textContent = 'Pendiente';
    });
}

// Se filtran las mascotas por nombre o tutor.
$('buscarMascota').addEventListener('input', evento => {
    const texto = evento.target.value.toLowerCase().trim();

    mostrarMascotas(mascotas.filter(mascota =>
        `${mascota.nombre} ${mascota.tutor}`
            .toLowerCase().includes(texto)
    ));
});

// Se gestiona la navegación entre los módulos.
function abrirModulo(seccion) {
    menu.forEach(boton => {
        boton.classList.toggle(
            'activo', boton.dataset.seccion === seccion
        );
    });

    $('inicio').hidden = seccion !== 'inicio';
    $('moduloContenido').hidden = seccion === 'inicio';
    $('moduloContenido').className = 'panel';

    // Se actualiza el panel principal.
    if (seccion === 'inicio') {
        cargarPanel();
        return;
    }

    // Se carga el módulo de gestión de tutores.
    if (seccion === 'tutores') {
        cargarTutores();
        return;
    }

    // Se carga el módulo de gestión de mascotas.
    if (seccion === 'mascotas') {
        cargarMascotas();
        return;
    }

    // Se cargan los módulos de antecedentes clínicos.
    if (Object.hasOwn(modulosClinicos, seccion)) {
        cargarClinica(seccion, $('moduloContenido'));
        return;
    }

    // Se carga el módulo de gestión de cuentas.
    if (seccion === 'cuentas') {
    cargarCuentas();
    return;
    }

    // Se presentan los módulos pendientes de implementación.
    const boton = [...menu].find(
        item => item.dataset.seccion === seccion
    );

    const titulo = document.createElement('h2');
    const mensaje = document.createElement('p');

    titulo.textContent = boton.textContent;
    mensaje.textContent = 'Módulo en desarrollo.';

    $('moduloContenido').replaceChildren(titulo, mensaje);
}

// Se vinculan los botones del menú.
menu.forEach(boton => {
    boton.addEventListener('click', () =>
        abrirModulo(boton.dataset.seccion)
    );
});

// Se abre el formulario de registro desde el panel principal.
document.getElementById('registrarMascota')
    .addEventListener('click', async () => {
        abrirModulo('mascotas');
        await abrirFormularioMascota();
    });

// Se solicita el cierre de sesión al servidor.
$('cerrarSesion').addEventListener('click', async () => {
    try {
        const respuesta = await fetch('/api/auth/logout', {
            method: 'POST'
        });

        if (!respuesta.ok) {
            throw new Error();
        }

        location.replace('/');

    } catch (error) {
        alert('No se pudo cerrar la sesión.');
    }
});

// Se carga la información al iniciar el panel.
cargarPanel();