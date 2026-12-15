// Se obtienen los elementos principales del portal.
const inicioTutor = document.getElementById('inicioTutor');
const fichaTutor = document.getElementById('fichaTutor');
const listaMascotas = document.getElementById('listaMascotasTutor');

// Se establece la comunicación con el backend.
async function apiTutor(ruta) {
    const respuesta = await fetch(`/api/tutor/${ruta}`);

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

// Se protege la presentación de los datos.
function escaparTutor(valor) {
    const elemento = document.createElement('div');
    elemento.textContent = valor ?? 'No registrado';
    return elemento.innerHTML;
}

// Se establece el formato de las fechas.
function fechaTutor(valor) {
    return valor
        ? String(valor).slice(0, 10).split('-').reverse().join('/')
        : 'No registrada';
}

// Se carga la información del tutor autenticado.
async function cargarPortalTutor() {
    try {
        const datos = await apiTutor('resumen');

        document.getElementById('nombreTutor').textContent =
            datos.tutor.nombre;

        document.getElementById('saludoTutor').textContent =
            `¡Hola, ${datos.tutor.nombre}!`;

        mostrarMascotasTutor(datos.mascotas);

    } catch (error) {
        listaMascotas.replaceChildren();

        const mensaje = document.getElementById('mensajeTutor');
        mensaje.className = 'alert alert-danger';
        mensaje.textContent = error.message;
    }
}

// Se generan las tarjetas de las mascotas registradas.
function mostrarMascotasTutor(mascotas) {
    listaMascotas.replaceChildren();

    if (!mascotas.length) {
        listaMascotas.textContent =
            'Todavía no tiene mascotas registradas.';
        return;
    }

    mascotas.forEach(mascota => {
        const tarjeta = document.createElement('article');
        tarjeta.className = 'tarjeta-mascota';

        const especie = mascota.especie.toLowerCase();

        const icono = especie === 'canino' ? '🐶'
            : especie === 'felino' ? '🐱' : '🐾';

        tarjeta.innerHTML = `
            <div class="icono-mascota">${icono}</div>

            <h3>${escaparTutor(mascota.nombre)}</h3>

            <p><strong>Especie:</strong>
                ${escaparTutor(mascota.especie)}</p>

            <p><strong>Raza:</strong>
                ${escaparTutor(mascota.raza)}</p>

            <p><strong>Sexo:</strong>
                ${escaparTutor(mascota.sexo)}</p>

            <p><strong>Color:</strong>
                ${escaparTutor(mascota.color)}</p>

            <p><strong>Fecha de nacimiento:</strong>
                ${fechaTutor(mascota.fecha_nacimiento)}</p>

            <button class="btn btn-mipet w-100 mt-3">
                Ver ficha clínica
            </button>
        `;

        tarjeta.querySelector('button')
            .addEventListener('click', () =>
                verFichaTutor(mascota.id_mascota)
            );

        listaMascotas.appendChild(tarjeta);
    });
}

// Se construyen las tablas de antecedentes clínicos.
function tablaTutor(titulo, columnas, registros) {
    return `
        <h3>${titulo}</h3>

        <div class="table-responsive">
            <table class="table align-middle">
                <thead>
                    <tr>
                        ${columnas.map(columna =>
                            `<th>${columna[0]}</th>`
                        ).join('')}
                    </tr>
                </thead>

                <tbody>
                    ${registros.length
                        ? registros.map(registro => `
                            <tr>
                                ${columnas.map(([titulo, campo]) => `
                                    <td>
                                        ${campo.startsWith('fecha')
                                            ? fechaTutor(registro[campo])
                                            : escaparTutor(registro[campo])}
                                    </td>
                                `).join('')}
                            </tr>
                        `).join('')
                        : `<tr>
                            <td colspan="${columnas.length}"
                                class="text-center text-muted">
                                No existen antecedentes registrados.
                            </td>
                           </tr>`
                    }
                </tbody>
            </table>
        </div>
    `;
}

// Se consulta y presenta la ficha clínica seleccionada.
async function verFichaTutor(idMascota) {
    inicioTutor.classList.add('d-none');
    fichaTutor.classList.remove('d-none');

    fichaTutor.innerHTML = '<p>Cargando ficha clínica...</p>';

    try {
        const datos = await apiTutor(`historial/${idMascota}`);
        const mascota = datos.mascota;

        fichaTutor.innerHTML = `
            <div class="ficha-clinica">

                <button id="volverMascotas"
                    class="btn btn-outline-secondary mb-4">
                    Volver a mis mascotas
                </button>

                <h2>Ficha clínica de
                    ${escaparTutor(mascota.nombre)}
                </h2>

                <p class="text-muted">
                    Consulta de antecedentes clínicos.
                </p>

                <div class="row g-3 border rounded p-3 mb-4">

                    <div class="col-md-4">
                        <strong>Nombre:</strong>
                        ${escaparTutor(mascota.nombre)}
                    </div>

                    <div class="col-md-4">
                        <strong>Especie:</strong>
                        ${escaparTutor(mascota.especie)}
                    </div>

                    <div class="col-md-4">
                        <strong>Raza:</strong>
                        ${escaparTutor(mascota.raza)}
                    </div>

                    <div class="col-md-4">
                        <strong>Sexo:</strong>
                        ${escaparTutor(mascota.sexo)}
                    </div>

                    <div class="col-md-4">
                        <strong>Color:</strong>
                        ${escaparTutor(mascota.color)}
                    </div>

                    <div class="col-md-4">
                        <strong>Fecha de nacimiento:</strong>
                        ${fechaTutor(mascota.fecha_nacimiento)}
                    </div>

                </div>

                ${tablaTutor('Consultas veterinarias', [
                    ['Fecha', 'fecha'],
                    ['Motivo', 'motivo'],
                    ['Diagnóstico', 'diagnostico'],
                    ['Tratamiento', 'tratamiento'],
                    ['Observaciones', 'observaciones'],
                    ['Veterinario', 'veterinario']
                ], datos.consultas)}

                ${tablaTutor('Vacunas', [
                    ['Vacuna', 'nombre_vacuna'],
                    ['Fecha de aplicación', 'fecha_aplicacion'],
                    ['Próxima dosis', 'fecha_proxima_dosis']
                ], datos.vacunas)}

                ${tablaTutor('Medicamentos', [
                    ['Medicamento', 'nombre'],
                    ['Dosis', 'dosis'],
                    ['Frecuencia', 'frecuencia'],
                    ['Duración', 'duracion'],
                    ['Fecha de consulta', 'fecha']
                ], datos.medicamentos)}

                ${tablaTutor('Controles veterinarios', [
                    ['Fecha programada', 'fecha_programada'],
                    ['Motivo', 'motivo']
                ], datos.controles)}

                ${tablaTutor('Patologías', [
                    ['Patología', 'nombre'],
                    ['Fecha de registro', 'fecha_registro'],
                    ['Observaciones', 'observaciones']
                ], datos.patologias)}

            </div>
        `;

    } catch (error) {
        fichaTutor.innerHTML = `
            <div class="alert alert-danger">
                ${escaparTutor(error.message)}
            </div>

            <button id="volverMascotas"
                class="btn btn-outline-secondary">
                Volver a mis mascotas
            </button>
        `;
    }

    // Se permite regresar al listado de mascotas.
    fichaTutor.querySelector('#volverMascotas')
        .addEventListener('click', () => {
            fichaTutor.classList.add('d-none');
            fichaTutor.replaceChildren();
            inicioTutor.classList.remove('d-none');
        });
}

// Se finaliza la sesión del tutor.
document.getElementById('cerrarSesion')
    .addEventListener('click', async () => {
        try {
            const respuesta = await fetch('/api/auth/logout', {
                method: 'POST'
            });

            if (!respuesta.ok) {
                throw new Error('No se pudo cerrar la sesión.');
            }

            location.replace('/');

        } catch (error) {
            alert(error.message);
        }
    });

// Se realiza la carga inicial del portal.
cargarPortalTutor();