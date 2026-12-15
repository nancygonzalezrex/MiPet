// Se consulta y presenta el historial clínico de una mascota.
async function verHistorial(idMascota) {
    const contenedor = document.getElementById('moduloContenido');

    contenedor.innerHTML = '<p>Cargando ficha clínica...</p>';

    try {
        const datos = await apiClinica(`historial/${idMascota}`);
        const mascota = datos.mascota;

        // Se define la información de cada categoría clínica.
        const categorias = [
            ['Consultas veterinarias', datos.consultas, [
                ['fecha', 'Fecha'],
                ['motivo', 'Motivo'],
                ['diagnostico', 'Diagnóstico'],
                ['tratamiento', 'Tratamiento'],
                ['observaciones', 'Observaciones'],
                ['veterinario', 'Veterinario']
            ]],
            ['Vacunas', datos.vacunas, [
                ['nombre_vacuna', 'Vacuna'],
                ['fecha_aplicacion', 'Fecha de aplicación'],
                ['fecha_proxima_dosis', 'Próxima dosis']
            ]],
            ['Medicamentos', datos.medicamentos, [
                ['fecha', 'Fecha de consulta'],
                ['nombre', 'Medicamento'],
                ['dosis', 'Dosis'],
                ['frecuencia', 'Frecuencia'],
                ['duracion', 'Duración']
            ]],
            ['Controles veterinarios', datos.controles, [
                ['fecha_programada', 'Fecha programada'],
                ['motivo', 'Motivo']
            ]],
            ['Patologías', datos.patologias, [
                ['nombre', 'Patología'],
                ['fecha_registro', 'Fecha de registro'],
                ['observaciones', 'Observaciones']
            ]]
        ];

        // Se generan las tablas de antecedentes clínicos.
        const contenido = categorias.map(
            ([titulo, registros, campos]) => `
                <section class="border rounded p-3 mb-3">

                    <h5 style="color: #382583;">
                        ${titulo}
                        <span class="badge bg-secondary">
                            ${registros.length}
                        </span>
                    </h5>

                    ${registros.length ? `
                        <div class="table-responsive">
                            <table class="table align-middle mb-0">
                                <thead>
                                    <tr>
                                        ${campos.map(c =>
                                            `<th>${c[1]}</th>`
                                        ).join('')}
                                    </tr>
                                </thead>

                                <tbody>
                                    ${registros.map(registro => `
                                        <tr>
                                            ${campos.map(([campo]) => `
                                                <td>${escaparClinica(
                                                    campo.startsWith('fecha')
                                                        ? fechaClinica(registro[campo])
                                                        : registro[campo] ?? '—'
                                                )}</td>
                                            `).join('')}
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>
                    ` : `
                        <p class="text-muted mb-0">
                            No existen antecedentes registrados.
                        </p>
                    `}
                </section>
            `
        ).join('');

        // Se presenta la identificación de la mascota.
        contenedor.innerHTML = `
            <div class="d-flex justify-content-between
                        align-items-center mb-3">

                <h4>Ficha clínica</h4>

                <button id="volverMascotas"
                    class="btn btn-outline-secondary">
                    Volver a mascotas
                </button>
            </div>

            <div class="rounded p-4 mb-4"
                style="background-color: #F3F0FC;">

                <h3 style="color: #382583;">
                    ${escaparClinica(mascota.nombre)}
                </h3>

                <div class="row g-2">
                    ${[
                        ['Tutor', mascota.tutor],
                        ['Especie', mascota.especie],
                        ['Raza', mascota.raza],
                        ['Sexo', mascota.sexo],
                        ['Color', mascota.color],
                        ['Fecha de nacimiento',
                            fechaClinica(mascota.fecha_nacimiento)]
                    ].map(([etiqueta, valor]) => `
                        <div class="col-md-4">
                            <strong>${etiqueta}:</strong>
                            ${escaparClinica(valor || '—')}
                        </div>
                    `).join('')}
                </div>
            </div>

            <h4 class="mb-3">Historial clínico</h4>

            ${contenido}
        `;

        // Se permite regresar al listado de mascotas.
        document.getElementById('volverMascotas')
            .addEventListener('click', () => {
                abrirModulo('mascotas');
            });

    } catch (error) {
        contenedor.innerHTML = `
            <div class="alert alert-danger">
                ${escaparClinica(error.message)}
            </div>

            <button id="volverMascotas"
                class="btn btn-outline-secondary">
                Volver a mascotas
            </button>
        `;

        document.getElementById('volverMascotas')
            .addEventListener('click', () => {
                abrirModulo('mascotas');
            });
    }
}