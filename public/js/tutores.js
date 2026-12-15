// Se inicializa el listado de tutores.
let listaTutores = [];

// Se construye la interfaz del módulo de tutores.
async function cargarTutores() {
    const contenedor = document.getElementById('moduloContenido');

    contenedor.innerHTML = `
        <h2>Gestión de tutores</h2>

        <div class="acciones">
            <input type="search" id="buscarTutor"
                class="form-control"
                aria-label="Buscar tutor"
                placeholder="Buscar por nombre o RUT...">

            <button id="nuevoTutor" class="btn btn-mipet">
                + Registrar tutor
            </button>
        </div>

        <form id="formTutor" class="mb-4" hidden>
            <h3 id="tituloTutor" class="h5">Registrar tutor</h3>

            <input type="hidden" id="idTutor">

            <div class="row g-3">
                <div class="col-md-6">
                    <label for="nombreTutor">Nombre completo</label>
                    <input id="nombreTutor" class="form-control"
                        maxlength="100" required>
                </div>

                <div class="col-md-6">
                    <label for="rutTutor">RUT</label>
                    <input id="rutTutor" class="form-control"
                        placeholder="12345678-5"
                        maxlength="12" required>
                </div>

                <div class="col-md-6">
                    <label for="telefonoTutor">Teléfono</label>
                    <input type="tel" id="telefonoTutor"
                        class="form-control" maxlength="20" required>
                </div>

                <div class="col-md-6">
                    <label for="correoTutor">Correo electrónico</label>
                    <input type="email" id="correoTutor"
                        class="form-control" maxlength="150" required>
                </div>

                <div class="col-md-6" id="campoContrasenaTutor">
                    <label for="contrasenaTutor">Contraseña inicial</label>
                    <input type="password" id="contrasenaTutor"
                        class="form-control" minlength="8"
                        autocomplete="new-password" required>
                </div>
            </div>

            <div class="mt-3">
                <button type="submit" class="btn btn-mipet">
                    Guardar tutor
                </button>

                <button type="button" id="cancelarTutor"
                    class="btn btn-outline-secondary">
                    Cancelar
                </button>
            </div>
        </form>

        <div id="mensajeTutor" role="status" class="mb-3"></div>

        <div class="table-responsive">
            <table class="table align-middle">
                <thead>
                    <tr>
                        <th>Nombre</th>
                        <th>RUT</th>
                        <th>Teléfono</th>
                        <th>Correo electrónico</th>
                        <th>Acciones</th>
                    </tr>
                </thead>
                <tbody id="tablaTutores"></tbody>
            </table>
        </div>
    `;

    // Se vinculan los eventos del módulo.
    document.getElementById('nuevoTutor')
        .addEventListener('click', () => abrirFormularioTutor());

    document.getElementById('cancelarTutor')
        .addEventListener('click', () => {
            document.getElementById('formTutor').hidden = true;
        });

    document.getElementById('formTutor')
        .addEventListener('submit', guardarTutor);

    document.getElementById('buscarTutor')
        .addEventListener('input', filtrarTutores);

    await consultarTutores();
}

// Se obtienen los tutores registrados desde el servidor.
async function consultarTutores() {
    try {
        const respuesta = await fetch('/api/veterinario/tutores');

        if ([401, 403].includes(respuesta.status)) {
            location.replace('/');
            return;
        }

        if (!respuesta.ok) throw new Error();

        listaTutores = await respuesta.json();

        if (document.getElementById('tablaTutores')) {
            filtrarTutores();
        }

    } catch (error) {
        mostrarMensajeTutor('No se pudieron cargar los tutores.', false);
    }
}

// Se muestran los registros en la tabla.
function mostrarTutores(registros) {
    const tabla = document.getElementById('tablaTutores');
    tabla.replaceChildren();

    if (!registros.length) {
        const celda = tabla.insertRow().insertCell();
        celda.colSpan = 5;
        celda.className = 'text-center';
        celda.textContent = 'No se encontraron tutores.';
        return;
    }

    registros.forEach(tutor => {
        const fila = tabla.insertRow();

        [tutor.nombre, tutor.rut, tutor.telefono,
         tutor.correo_electronico].forEach(valor => {
            fila.insertCell().textContent = valor;
        });

        const boton = document.createElement('button');
        boton.className = 'btn btn-sm btn-outline-primary';
        boton.textContent = 'Editar';

        boton.addEventListener('click', () =>
            abrirFormularioTutor(tutor)
        );

        fila.insertCell().appendChild(boton);
    });
}

// Se filtran los tutores por nombre o RUT.
function filtrarTutores() {
    const texto = document.getElementById('buscarTutor')
        .value.toLowerCase().replace(/\./g, '').trim();

    mostrarTutores(listaTutores.filter(tutor =>
        `${tutor.nombre} ${tutor.rut}`
            .toLowerCase().includes(texto)
    ));
}

// Se prepara el formulario de registro o edición.
function abrirFormularioTutor(tutor = null) {
    const formulario = document.getElementById('formTutor');
    formulario.reset();
    formulario.hidden = false;

    document.getElementById('tituloTutor').textContent =
        tutor ? 'Editar tutor' : 'Registrar tutor';

    document.getElementById('idTutor').value =
        tutor?.id_tutor || '';

    document.getElementById('nombreTutor').value =
        tutor?.nombre || '';

    document.getElementById('rutTutor').value =
        tutor?.rut || '';

    document.getElementById('telefonoTutor').value =
        tutor?.telefono || '';

    document.getElementById('correoTutor').value =
        tutor?.correo_electronico || '';

    document.getElementById('campoContrasenaTutor').hidden =
        Boolean(tutor);

    document.getElementById('contrasenaTutor').required =
        !tutor;
}

// Se registran o actualizan los datos del tutor.
async function guardarTutor(evento) {
    evento.preventDefault();

    const formulario = evento.currentTarget;
    const boton = formulario.querySelector('[type="submit"]');
    const id = document.getElementById('idTutor').value;

    const datos = {
        nombre: document.getElementById('nombreTutor').value,
        rut: document.getElementById('rutTutor').value,
        telefono: document.getElementById('telefonoTutor').value,
        correo_electronico: document.getElementById('correoTutor').value
    };

    if (!id) {
        datos.contrasena =
            document.getElementById('contrasenaTutor').value;
    }

    boton.disabled = true;

    try {
        const respuesta = await fetch(
            `/api/veterinario/tutores${id ? '/' + id : ''}`,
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

        mostrarMensajeTutor(resultado.mensaje, respuesta.ok);

        if (respuesta.ok) {
            formulario.reset();
            formulario.hidden = true;
            await consultarTutores();
        }

    } catch (error) {
        mostrarMensajeTutor('Error de comunicación.', false);

    } finally {
        boton.disabled = false;
    }
}

// Se informa el resultado de las operaciones.
function mostrarMensajeTutor(mensaje, correcto) {
    const elemento = document.getElementById('mensajeTutor');

    if (!elemento) return;

    elemento.className = correcto
        ? 'alert alert-success'
        : 'alert alert-danger';

    elemento.textContent = mensaje;
}