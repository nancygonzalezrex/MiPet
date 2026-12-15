// Se inicializan los registros de mascotas.
let listaMascotas = [];

// Se construye la interfaz de gestión de mascotas.
async function cargarMascotas() {
    const contenedor = document.getElementById('moduloContenido');

    contenedor.innerHTML = `
        <h2>Gestión de mascotas</h2>

        <div class="acciones">
            <input type="search" id="buscarMascotaModulo"
                class="form-control"
                aria-label="Buscar mascota"
                placeholder="Buscar mascota o tutor...">

            <button id="nuevaMascota" class="btn btn-mipet">
                + Registrar mascota
            </button>
        </div>

        <form id="formMascota" class="mb-4" hidden>
            <h3 id="tituloMascota" class="h5">
                Registrar mascota
            </h3>

            <input type="hidden" id="idMascota">

            <div class="row g-3">

                <div class="col-md-6">
                    <label for="tutorMascota">Tutor</label>
                    <select id="tutorMascota"
                        class="form-select" required>
                    </select>
                </div>

                <div class="col-md-6">
                    <label for="nombreMascota">Nombre</label>
                    <input id="nombreMascota"
                        class="form-control"
                        maxlength="100" required>
                </div>

                <div class="col-md-6">
                    <label for="especieMascota">Especie</label>
                    <select id="especieMascota"
                        class="form-select" required>
                        <option value="">Seleccionar</option>
                        <option>Canino</option>
                        <option>Felino</option>
                        <option>Otro</option>
                    </select>
                </div>

                <div class="col-md-6">
                    <label for="razaMascota">Raza</label>
                    <input id="razaMascota"
                        class="form-control" maxlength="100">
                </div>

                <div class="col-md-6">
                    <label for="colorMascota">Color</label>
                    <input id="colorMascota"
                        class="form-control" maxlength="50">
                </div>

                <div class="col-md-6">
                    <label for="sexoMascota">Sexo</label>
                    <select id="sexoMascota"
                        class="form-select" required>
                        <option value="">Seleccionar</option>
                        <option value="macho">Macho</option>
                        <option value="hembra">Hembra</option>
                    </select>
                </div>

                <div class="col-md-6">
                    <label for="fechaMascota">
                        Fecha de nacimiento
                    </label>
                    <input type="date" id="fechaMascota"
                        class="form-control">
                </div>

            </div>

            <div class="mt-3">
                <button type="submit" class="btn btn-mipet">
                    Guardar mascota
                </button>

                <button type="button" id="cancelarMascota"
                    class="btn btn-outline-secondary">
                    Cancelar
                </button>
            </div>
        </form>

        <div id="mensajeMascota" role="status"
            class="mb-3"></div>

        <div class="table-responsive">
            <table class="table align-middle">
                <thead>
                    <tr>
                        <th>Mascota</th>
                        <th>Especie</th>
                        <th>Raza</th>
                        <th>Tutor</th>
                        <th>Acciones</th>
                    </tr>
                </thead>
                <tbody id="tablaMascotasModulo"></tbody>
            </table>
        </div>
    `;

    // Se vinculan los eventos del módulo.
    document.getElementById('nuevaMascota')
        .addEventListener('click', () => abrirFormularioMascota());

    document.getElementById('cancelarMascota')
        .addEventListener('click', () => {
            document.getElementById('formMascota').hidden = true;
        });

    document.getElementById('formMascota')
        .addEventListener('submit', guardarMascotaModulo);

    document.getElementById('buscarMascotaModulo')
        .addEventListener('input', filtrarMascotasModulo);

    document.getElementById('fechaMascota').max =
        new Date().toLocaleDateString('sv-SE');

    await consultarMascotasModulo();
}

// Se consultan las mascotas registradas.
async function consultarMascotasModulo() {
    try {
        const respuesta = await fetch('/api/veterinario/mascotas');

        if ([401, 403].includes(respuesta.status)) {
            location.replace('/');
            return;
        }

        if (!respuesta.ok) throw new Error();

        listaMascotas = await respuesta.json();

        if (document.getElementById('tablaMascotasModulo')) {
            filtrarMascotasModulo();
        }

    } catch (error) {
        mostrarMensajeMascota(
            'No se pudieron cargar las mascotas.', false
        );
    }
}

// Se muestran las mascotas en la tabla.
function mostrarMascotasModulo(registros) {
    const tabla = document.getElementById('tablaMascotasModulo');
    tabla.replaceChildren();

    if (!registros.length) {
        const celda = tabla.insertRow().insertCell();
        celda.colSpan = 5;
        celda.className = 'text-center';
        celda.textContent = 'No se encontraron mascotas.';
        return;
    }

    registros.forEach(mascota => {
        const fila = tabla.insertRow();

        [mascota.nombre, mascota.especie,
         mascota.raza || 'Sin especificar',
         mascota.tutor].forEach(valor => {
            fila.insertCell().textContent = valor;
        });

        // Se crea el botón de edición de la mascota.
const boton = document.createElement('button');
boton.className = 'btn btn-sm btn-outline-primary';
boton.textContent = 'Editar';

boton.addEventListener('click', () =>
    abrirFormularioMascota(mascota)
);

// Se crea el botón de acceso a la ficha clínica.
const botonHistorial = document.createElement('button');
botonHistorial.className = 'btn btn-sm btn-mipet ms-2';
botonHistorial.textContent = 'Ver ficha clínica';

botonHistorial.addEventListener('click', () =>
    verHistorial(mascota.id_mascota)
);

// Se incorporan ambos botones en la columna de acciones.
const celdaAcciones = fila.insertCell();
celdaAcciones.append(boton, botonHistorial);
    });
}

// Se filtran las mascotas por nombre o tutor.
function filtrarMascotasModulo() {
    const texto = document
        .getElementById('buscarMascotaModulo')
        .value.toLowerCase().trim();

    mostrarMascotasModulo(listaMascotas.filter(mascota =>
        `${mascota.nombre} ${mascota.tutor}`
            .toLowerCase().includes(texto)
    ));
}

// Se prepara el formulario de registro o edición.
async function abrirFormularioMascota(mascota = null) {
    const formulario = document.getElementById('formMascota');

    try {
        // Se consultan los tutores disponibles.
        const respuesta = await fetch('/api/veterinario/tutores');

        if ([401, 403].includes(respuesta.status)) {
            location.replace('/');
            return;
        }

        if (!respuesta.ok) throw new Error();

        const tutores = await respuesta.json();

        if (!formulario.isConnected) return;

        formulario.reset();

        const selector = document.getElementById('tutorMascota');

        selector.replaceChildren(
            new Option('Seleccionar tutor', '')
        );

        tutores.forEach(tutor => {
            selector.add(new Option(
                `${tutor.nombre} - ${tutor.rut}`,
                tutor.id_tutor
            ));
        });

        document.getElementById('tituloMascota').textContent =
            mascota ? 'Editar mascota' : 'Registrar mascota';

        document.getElementById('idMascota').value =
            mascota?.id_mascota || '';

        selector.value = mascota?.id_tutor || '';

        document.getElementById('nombreMascota').value =
            mascota?.nombre || '';

        document.getElementById('especieMascota').value =
            mascota?.especie || '';

        document.getElementById('razaMascota').value =
            mascota?.raza || '';

        document.getElementById('colorMascota').value =
            mascota?.color || '';

        document.getElementById('sexoMascota').value =
            mascota?.sexo || '';

        document.getElementById('fechaMascota').value =
            mascota?.fecha_nacimiento || '';

        formulario.hidden = false;

    } catch (error) {
        mostrarMensajeMascota(
            'No se pudieron cargar los tutores.', false
        );
    }
}

// Se registra o actualiza la mascota.
async function guardarMascotaModulo(evento) {
    evento.preventDefault();

    const formulario = evento.currentTarget;
    const boton = formulario.querySelector('[type="submit"]');
    const id = document.getElementById('idMascota').value;

    const datos = {
        id_tutor: Number(
            document.getElementById('tutorMascota').value
        ),
        nombre: document.getElementById('nombreMascota').value,
        especie: document.getElementById('especieMascota').value,
        raza: document.getElementById('razaMascota').value,
        color: document.getElementById('colorMascota').value,
        sexo: document.getElementById('sexoMascota').value,
        fecha_nacimiento:
            document.getElementById('fechaMascota').value || null
    };

    boton.disabled = true;

    try {
        const respuesta = await fetch(
            `/api/veterinario/mascotas${id ? '/' + id : ''}`,
            {
                method: id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(datos)
            }
        );

        if ([401, 403].includes(respuesta.status)) {
            location.replace('/');
            return;
        }

        const resultado = await respuesta.json();

        mostrarMensajeMascota(resultado.mensaje, respuesta.ok);

        if (respuesta.ok) {
            formulario.reset();
            formulario.hidden = true;
            await consultarMascotasModulo();
        }

    } catch (error) {
        mostrarMensajeMascota('Error de comunicación.', false);

    } finally {
        boton.disabled = false;
    }
}

// Se informa el resultado de las operaciones.
function mostrarMensajeMascota(mensaje, correcto) {
    const elemento = document.getElementById('mensajeMascota');

    if (!elemento) return;

    elemento.className = correcto
        ? 'alert alert-success'
        : 'alert alert-danger';

    elemento.textContent = mensaje;
}