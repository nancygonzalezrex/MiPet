// Se establece la comunicación con el backend de cuentas.
async function apiCuentas(ruta = '', opciones = {}) {
    const respuesta = await fetch(`/api/cuentas${ruta}`, opciones);

    if ([401, 403].includes(respuesta.status)) {
        location.replace('/');
        throw new Error('Acceso no autorizado.');
    }

    const datos = await respuesta.json();

    if (!respuesta.ok) {
        throw new Error(datos.mensaje);
    }

    return datos;
}

// Se construye la interfaz de gestión de cuentas.
async function cargarCuentas() {
    const contenedor = document.getElementById('moduloContenido');

    contenedor.innerHTML = `
        <h2>Gestión de cuentas de tutores</h2>

        <p class="text-muted">
            Administración de credenciales y acceso al sistema.
        </p>

        <input type="search" id="buscarCuenta"
            class="form-control mb-3"
            placeholder="Buscar por nombre, RUT o correo...">

        <div id="mensajeCuenta" role="status"></div>
        <div id="formularioCuenta"></div>

        <div class="table-responsive">
            <table class="table align-middle">
                <thead>
                    <tr>
                        <th>Tutor</th>
                        <th>RUT</th>
                        <th>Correo electrónico</th>
                        <th>Estado</th>
                        <th>Acciones</th>
                    </tr>
                </thead>
                <tbody id="tablaCuentas"></tbody>
            </table>
        </div>
    `;

    const tabla = contenedor.querySelector('#tablaCuentas');
    const buscador = contenedor.querySelector('#buscarCuenta');
    const formulario = contenedor.querySelector('#formularioCuenta');
    const mensaje = contenedor.querySelector('#mensajeCuenta');

    let cuentas = [];

    // Se informa el resultado de las operaciones.
    function mostrarMensaje(texto, correcto) {
        mensaje.className = correcto
            ? 'alert alert-success'
            : 'alert alert-danger';

        mensaje.textContent = texto;
    }

    // Se muestran y filtran las cuentas registradas.
    function mostrarCuentas() {
        const texto = buscador.value.toLowerCase().trim();

        const filtradas = cuentas.filter(cuenta =>
            `${cuenta.nombre} ${cuenta.rut} ${cuenta.correo_electronico}`
                .toLowerCase().includes(texto)
        );

        tabla.replaceChildren();

        if (!filtradas.length) {
            const celda = tabla.insertRow().insertCell();
            celda.colSpan = 5;
            celda.className = 'text-center';
            celda.textContent = 'No se encontraron cuentas.';
            return;
        }

        filtradas.forEach(cuenta => {
            const fila = tabla.insertRow();

            // Se incorporan los datos como texto seguro.
            [cuenta.nombre, cuenta.rut,
                cuenta.correo_electronico].forEach(valor => {
                    fila.insertCell().textContent = valor;
                });

            const estado = document.createElement('span');
            const activa = Number(cuenta.estado) === 1;

            estado.className = activa
                ? 'badge bg-success'
                : 'badge bg-danger';

            estado.textContent = activa ? 'Activa' : 'Inactiva';

            fila.insertCell().appendChild(estado);

            // Se crean los botones de administración.
            const editar = document.createElement('button');
            editar.className = 'btn btn-sm btn-outline-primary';
            editar.textContent = 'Editar';

            editar.addEventListener('click', () =>
                abrirFormularioCuenta(cuenta, false)
            );

            const contrasena = document.createElement('button');
            contrasena.className = 'btn btn-sm btn-mipet ms-2';
            contrasena.textContent = 'Restablecer contraseña';

            contrasena.addEventListener('click', () =>
                abrirFormularioCuenta(cuenta, true)
            );

            fila.insertCell().append(editar, contrasena);
        });
    }

    // Se actualiza el listado desde MySQL.
    async function actualizarCuentas() {
        cuentas = await apiCuentas();
        mostrarCuentas();
    }

    buscador.addEventListener('input', mostrarCuentas);

    // Se genera el formulario según la operación seleccionada.
    function abrirFormularioCuenta(cuenta, restablecer) {
        mensaje.textContent = '';
        mensaje.className = '';

        formulario.innerHTML = `
            <form class="border rounded p-3 mb-4">

                <h5>${restablecer
                    ? 'Restablecer contraseña'
                    : 'Editar cuenta'}</h5>

                <p>
                    <strong>Tutor:</strong>
                    ${escaparClinica(cuenta.nombre)}
                </p>

                ${restablecer ? `
                    <div class="mb-3">
                        <label for="nuevaContrasena">
                            Nueva contraseña
                        </label>

                        <input type="password"
                            id="nuevaContrasena"
                            class="form-control"
                            minlength="8" maxlength="72"
                            autocomplete="new-password" required>
                    </div>

                    <div class="mb-3">
                        <label for="confirmarContrasena">
                            Confirmar contraseña
                        </label>

                        <input type="password"
                            id="confirmarContrasena"
                            class="form-control"
                            autocomplete="new-password" required>
                    </div>
                ` : `
                    <div class="row g-3">
                        <div class="col-md-6">
                            <label for="correoCuenta">
                                Correo electrónico
                            </label>

                            <input type="email" id="correoCuenta"
                                class="form-control"
                                maxlength="150" required>
                        </div>

                        <div class="col-md-6">
                            <label for="estadoCuenta">
                                Estado de la cuenta
                            </label>

                            <select id="estadoCuenta"
                                class="form-select">
                                <option value="1">Activa</option>
                                <option value="0">Inactiva</option>
                            </select>
                        </div>
                    </div>
                `}

                <div class="mt-3">
                    <button type="submit" class="btn btn-mipet">
                        Guardar cambios
                    </button>

                    <button type="button" id="cancelarCuenta"
                        class="btn btn-outline-secondary">
                        Cancelar
                    </button>
                </div>
            </form>
        `;

        // Se incorporan los datos actuales de la cuenta.
        if (!restablecer) {
            formulario.querySelector('#correoCuenta').value =
                cuenta.correo_electronico;

            formulario.querySelector('#estadoCuenta').value =
                cuenta.estado;
        }

        formulario.querySelector('#cancelarCuenta')
            .addEventListener('click', () => {
                formulario.innerHTML = '';
            });

        // Se guardan los cambios de la cuenta.
        formulario.querySelector('form')
            .addEventListener('submit', async evento => {

                evento.preventDefault();

                const boton = evento.target.querySelector(
                    'button[type="submit"]'
                );

                let datos;
                let ruta = `/${cuenta.id_usuario}`;

                if (restablecer) {
                    const contrasena = formulario
                        .querySelector('#nuevaContrasena').value;

                    const confirmacion = formulario
                        .querySelector('#confirmarContrasena').value;

                    if (contrasena !== confirmacion) {
                        mostrarMensaje(
                            'Las contraseñas no coinciden.', false
                        );
                        return;
                    }

                    datos = { contrasena };
                    ruta += '/contrasena';

                } else {
                    datos = {
                        correo_electronico: formulario
                            .querySelector('#correoCuenta').value.trim(),

                        estado: Number(formulario
                            .querySelector('#estadoCuenta').value)
                    };
                }

                boton.disabled = true;

                try {
                    const resultado = await apiCuentas(ruta, {
                        method: 'PUT',
                        headers: {
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify(datos)
                    });

                    formulario.innerHTML = '';
                    mostrarMensaje(resultado.mensaje, true);

                    await actualizarCuentas();

                } catch (error) {
                    mostrarMensaje(error.message, false);

                } finally {
                    boton.disabled = false;
                }
            });
    }

    // Se realiza la carga inicial de las cuentas.
    try {
        await actualizarCuentas();

    } catch (error) {
        mostrarMensaje(error.message, false);
    }
}