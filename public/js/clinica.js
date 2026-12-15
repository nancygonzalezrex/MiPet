// Se define la configuración de las interfaces clínicas.
const modulosClinicos = {
    consultas: {
        titulo: 'Consultas veterinarias',
        singular: 'consulta',
        campos: [
            ['id_mascota', 'Mascota', 'mascota'],
            ['fecha', 'Fecha', 'date'],
            ['motivo', 'Motivo', 'text'],
            ['diagnostico', 'Diagnóstico', 'textarea', false],
            ['tratamiento', 'Tratamiento', 'textarea', false],
            ['observaciones', 'Observaciones', 'textarea', false]
        ]
    },
    vacunas: {
        titulo: 'Vacunas',
        singular: 'vacuna',
        campos: [
            ['id_mascota', 'Mascota', 'mascota'],
            ['nombre_vacuna', 'Nombre de la vacuna', 'text'],
            ['fecha_aplicacion', 'Fecha de aplicación', 'date'],
            ['fecha_proxima_dosis', 'Próxima dosis', 'date', false]
        ]
    },
    medicamentos: {
        titulo: 'Medicamentos',
        singular: 'medicamento',
        campos: [
            ['id_consulta', 'Consulta veterinaria', 'consulta'],
            ['nombre', 'Medicamento', 'text'],
            ['dosis', 'Dosis', 'text'],
            ['frecuencia', 'Frecuencia', 'text'],
            ['duracion', 'Duración', 'text']
        ]
    },
    controles: {
        titulo: 'Controles veterinarios',
        singular: 'control',
        campos: [
            ['id_mascota', 'Mascota', 'mascota'],
            ['fecha_programada', 'Fecha programada', 'date'],
            ['motivo', 'Motivo', 'text']
        ]
    },
    patologias: {
        titulo: 'Patologías',
        singular: 'patología',
        campos: [
            ['id_mascota', 'Mascota', 'mascota'],
            ['nombre', 'Nombre de la patología', 'text'],
            ['fecha_registro', 'Fecha de registro', 'date'],
            ['observaciones', 'Observaciones', 'textarea', false]
        ]
    }
};

// Se protege la visualización de los datos ingresados.
function escaparClinica(valor) {
    const elemento = document.createElement('div');
    elemento.textContent = valor ?? '';
    return elemento.innerHTML;
}

// Se establece la comunicación con el backend.
async function apiClinica(ruta, opciones = {}) {
    const respuesta = await fetch(`/api/clinica/${ruta}`, opciones);
    const datos = await respuesta.json();

    if (!respuesta.ok) {
        throw new Error(datos.mensaje || 'Error de comunicación.');
    }

    return datos;
}

// Se formatean las fechas para su visualización.
function fechaClinica(valor) {
    if (!valor) return '—';

    return String(valor).slice(0, 10)
        .split('-').reverse().join('/');
}

// Se genera la interfaz del módulo seleccionado.
async function cargarClinica(tipo, contenedor) {
    const modulo = modulosClinicos[tipo];

    if (!modulo) return;

    contenedor.innerHTML = `
        <h4 class="mb-3">${modulo.titulo}</h4>

        <div class="d-flex gap-3 mb-3">
            <input type="search" id="buscarClinica"
                class="form-control"
                placeholder="Buscar mascota o tutor...">

            <button id="registrarClinica" class="btn btn-mipet">
                + Registrar ${modulo.singular}
            </button>
        </div>

        <div id="mensajeClinica"></div>
        <div id="formularioClinica"></div>

        <div class="table-responsive">
            <table class="table align-middle">
                <thead id="encabezadoClinica"></thead>
                <tbody id="tablaClinica"></tbody>
            </table>
        </div>
    `;

    const mensaje = contenedor.querySelector('#mensajeClinica');
    const tabla = contenedor.querySelector('#tablaClinica');
    const buscador = contenedor.querySelector('#buscarClinica');
    const formulario = contenedor.querySelector('#formularioClinica');

    const campos = modulo.campos.filter(c =>
        !c[0].startsWith('id_')
    );

    let registros = [];

    // Se muestran los encabezados de la tabla.
    contenedor.querySelector('#encabezadoClinica').innerHTML = `
        <tr>
            <th>Mascota</th>
            <th>Tutor</th>
            ${campos.map(c => `<th>${c[1]}</th>`).join('')}
        </tr>
    `;

    // Se muestran y filtran los antecedentes clínicos.
    function mostrarRegistros() {
        const texto = buscador.value.toLowerCase().trim();

        const filtrados = registros.filter(r =>
            `${r.mascota} ${r.tutor}`.toLowerCase().includes(texto)
        );

        tabla.innerHTML = filtrados.length
            ? filtrados.map(r => `
                <tr>
                    <td>${escaparClinica(r.mascota)}</td>
                    <td>${escaparClinica(r.tutor)}</td>

                    ${campos.map(([nombre, etiqueta, tipo]) => `
                        <td>${escaparClinica(
                            tipo === 'date'
                                ? fechaClinica(r[nombre])
                                : r[nombre] ?? '—'
                        )}</td>
                    `).join('')}
                </tr>
            `).join('')
            : `<tr>
                <td colspan="${campos.length + 2}"
                    class="text-center">
                    No se encontraron registros.
                </td>
               </tr>`;
    }

    // Se actualizan los datos desde MySQL.
    async function actualizarRegistros() {
        registros = await apiClinica(tipo);
        mostrarRegistros();
    }

    buscador.addEventListener('input', mostrarRegistros);

    // Se generan los formularios de registro.
    contenedor.querySelector('#registrarClinica')
        .addEventListener('click', async () => {

        try {
            const controles = [];

            for (const [nombre, etiqueta, clase, obligatorio = true]
                of modulo.campos) {

                const requerido = obligatorio ? 'required' : '';
                let campo;

                if (clase === 'mascota' || clase === 'consulta') {
                    const opciones = await apiClinica(
                        clase === 'mascota'
                            ? 'opciones/mascotas'
                            : 'opciones/consultas'
                    );

                    campo = `
                        <select name="${nombre}"
                            class="form-select" required>

                            <option value="">Seleccione...</option>

                            ${opciones.map(o => {
                                const id = clase === 'mascota'
                                    ? o.id_mascota
                                    : o.id_consulta;

                                const texto = clase === 'mascota'
                                    ? `${o.nombre} - ${o.tutor}`
                                    : `${o.mascota} - ${fechaClinica(o.fecha)} - ${o.motivo}`;

                                return `<option value="${Number(id)}">
                                    ${escaparClinica(texto)}
                                </option>`;
                            }).join('')}
                        </select>
                    `;

                } else if (clase === 'textarea') {
                    campo = `
                        <textarea name="${nombre}"
                            class="form-control"
                            rows="2" ${requerido}></textarea>
                    `;
                } else {
                    campo = `
                        <input type="${clase}" name="${nombre}"
                            class="form-control" ${requerido}>
                    `;
                }

                controles.push(`
                    <div class="col-md-6">
                        <label class="form-label">${etiqueta}</label>
                        ${campo}
                    </div>
                `);
            }

            formulario.innerHTML = `
                <form id="nuevoAntecedente"
                    class="border rounded p-3 mb-4">

                    <h5>Registrar ${modulo.singular}</h5>

                    <div class="row g-3">
                        ${controles.join('')}
                    </div>

                    <div class="mt-3 d-flex gap-2">
                        <button type="submit" class="btn btn-mipet">
                            Guardar
                        </button>

                        <button type="button" id="cancelarClinica"
                            class="btn btn-outline-secondary">
                            Cancelar
                        </button>
                    </div>
                </form>
            `;

            // Se permite cancelar el registro.
            formulario.querySelector('#cancelarClinica')
                .addEventListener('click', () => {
                    formulario.innerHTML = '';
                });

            // Se envían los datos al servidor.
            formulario.querySelector('#nuevoAntecedente')
                .addEventListener('submit', async evento => {

                evento.preventDefault();

                const boton = evento.target.querySelector(
                    'button[type="submit"]'
                );

                boton.disabled = true;

                const datos = Object.fromEntries(
                    new FormData(evento.target)
                );

                try {
                    const resultado = await apiClinica(tipo, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify(datos)
                    });

                    mensaje.className = 'alert alert-success';
                    mensaje.textContent = resultado.mensaje;

                    formulario.innerHTML = '';
                    buscador.value = '';

                    await actualizarRegistros();

                } catch (error) {
                    mensaje.className = 'alert alert-danger';
                    mensaje.textContent = error.message;
                } finally {
                    boton.disabled = false;
                }
            });

        } catch (error) {
            mensaje.className = 'alert alert-danger';
            mensaje.textContent = error.message;
        }
    });

    // Se realiza la carga inicial de los antecedentes.
    try {
        await actualizarRegistros();
    } catch (error) {
        mensaje.className = 'alert alert-danger';
        mensaje.textContent = error.message;
    }
}