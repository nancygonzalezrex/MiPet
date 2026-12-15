// Se importan las dependencias.
const express = require('express');
const db = require('../config/db');
const router = express.Router();

// Se restringe el acceso al personal veterinario.
router.use((req, res, next) => {
    if (!req.session.usuario) {
        return res.status(401).json({
            mensaje: 'Debe iniciar sesión.'
        });
    }

    if (req.session.usuario.rol !== 'veterinario') {
        return res.status(403).json({
            mensaje: 'Acceso no autorizado.'
        });
    }

    next();
});

// Se define la configuración de los módulos clínicos.
const modulos = {
    consultas: {
        tabla: 'consulta_veterinaria',
        id: 'id_consulta',
        campos: ['id_mascota', 'fecha', 'motivo',
            'diagnostico', 'tratamiento', 'observaciones'],
        opcionales: ['diagnostico', 'tratamiento', 'observaciones'],
        usuario: true
    },
    vacunas: {
        tabla: 'vacuna_aplicada',
        id: 'id_vacuna',
        campos: ['id_mascota', 'nombre_vacuna',
            'fecha_aplicacion', 'fecha_proxima_dosis'],
        opcionales: ['fecha_proxima_dosis'],
        usuario: true
    },
    medicamentos: {
        tabla: 'medicamento_indicado',
        id: 'id_medicamento',
        campos: ['id_consulta', 'nombre', 'dosis',
            'frecuencia', 'duracion'],
        opcionales: []
    },
    controles: {
        tabla: 'control_veterinario',
        id: 'id_control',
        campos: ['id_mascota', 'fecha_programada', 'motivo'],
        opcionales: []
    },
    patologias: {
        tabla: 'patologia',
        id: 'id_patologia',
        campos: ['id_mascota', 'nombre',
            'fecha_registro', 'observaciones'],
        opcionales: ['observaciones']
    }
};

// Se obtienen las mascotas para los formularios.
router.get('/opciones/mascotas', async (req, res) => {
    try {
        const [filas] = await db.execute(`
            SELECT m.id_mascota, m.nombre, t.nombre AS tutor
            FROM mascota m
            INNER JOIN tutor t ON m.id_tutor = t.id_tutor
            ORDER BY m.nombre
        `);

        res.json(filas);
    } catch (error) {
        res.status(500).json({
            mensaje: 'No se pudieron obtener las mascotas.'
        });
    }
});

// Se obtienen las consultas para asociar medicamentos.
router.get('/opciones/consultas', async (req, res) => {
    try {
        const [filas] = await db.execute(`
            SELECT c.id_consulta, c.fecha, c.motivo,
                   m.nombre AS mascota
            FROM consulta_veterinaria c
            INNER JOIN mascota m ON c.id_mascota = m.id_mascota
            ORDER BY c.fecha DESC
        `);

        res.json(filas);
    } catch (error) {
        res.status(500).json({
            mensaje: 'No se pudieron obtener las consultas.'
        });
    }
});

// Se generan las rutas de cada módulo clínico.
for (const [ruta, modulo] of Object.entries(modulos)) {

    // Se consultan los antecedentes registrados.
    router.get(`/${ruta}`, async (req, res) => {
        try {
            const relacion = ruta === 'medicamentos'
                ? `INNER JOIN consulta_veterinaria c
                   ON a.id_consulta = c.id_consulta
                   INNER JOIN mascota m
                   ON c.id_mascota = m.id_mascota`
                : `INNER JOIN mascota m
                   ON a.id_mascota = m.id_mascota`;

            const [filas] = await db.execute(`
                SELECT a.*, m.nombre AS mascota,
                       t.nombre AS tutor
                FROM ${modulo.tabla} a
                ${relacion}
                INNER JOIN tutor t ON m.id_tutor = t.id_tutor
                ORDER BY a.${modulo.id} DESC
            `);

            res.json(filas);
        } catch (error) {
            console.error(error.code);
            res.status(500).json({
                mensaje: 'No se pudieron obtener los registros.'
            });
        }
    });

    // Se registra un nuevo antecedente clínico.
    router.post(`/${ruta}`, async (req, res) => {
        const campos = [...modulo.campos];
        const datos = req.body || {};

        const valores = campos.map(campo => {
            const valor = datos[campo];
            return typeof valor === 'string'
                ? valor.trim() || null
                : valor ?? null;
        });

        // Se validan los campos obligatorios.
        const incompleto = campos.some((campo, i) =>
            !modulo.opcionales.includes(campo) &&
            valores[i] === null
        );

        if (incompleto) {
            return res.status(400).json({
                mensaje: 'Complete los campos obligatorios.'
            });
        }

        // Se validan los identificadores y tipos de datos.
        const invalido = campos.some((campo, i) => {
            const valor = valores[i];

            if (valor === null) return false;

            if (campo.startsWith('id_')) {
                return !/^[1-9]\d*$/.test(String(valor)) ||
                    !Number.isSafeInteger(Number(valor));
            }

            return typeof valor !== 'string';
        });

        if (invalido) {
            return res.status(400).json({
                mensaje: 'Los datos ingresados no son válidos.'
            });
        }

        // Se obtiene el veterinario desde la sesión.
        const idUsuario = req.session.usuario.id_usuario;

        if (modulo.usuario) {
            campos.push('id_usuario');
            valores.push(idUsuario);
        }

        let conexion;

        try {
            // Se inicia una transacción.
            conexion = await db.getConnection();
            await conexion.beginTransaction();

            const [resultado] = await conexion.execute(`
                INSERT INTO ${modulo.tabla}
                (${campos.join(', ')})
                VALUES (${campos.map(() => '?').join(', ')})
            `, valores);

            // Se registra automáticamente la actividad clínica.
            await conexion.execute(`
                INSERT INTO registro_actividad_clinica
                (id_usuario, tipo_antecedente, id_antecedente)
                VALUES (?, ?, ?)
            `, [idUsuario, modulo.tabla, resultado.insertId]);

            // Se confirman ambas operaciones.
            await conexion.commit();

            res.status(201).json({
                mensaje: 'Antecedente registrado correctamente.'
            });

        } catch (error) {
            if (conexion) await conexion.rollback();

            console.error('Error clínico:', error.code);

            const erroresDatos = [
                'ER_NO_REFERENCED_ROW_2',
                'ER_TRUNCATED_WRONG_VALUE',
                'ER_DATA_TOO_LONG',
                'ER_WRONG_VALUE_FOR_TYPE'
            ];

            const errorDatos = erroresDatos.includes(error.code);

            res.status(errorDatos ? 400 : 500).json({
                mensaje: errorDatos
                    ? 'Revise los datos ingresados.'
                    : 'No se pudo registrar el antecedente.'
            });

        } finally {
            if (conexion) conexion.release();
        }
    });
}

// Se consulta el historial clínico de una mascota.
router.get('/historial/:id', async (req, res) => {
    const id = Number(req.params.id);

    // Se valida el identificador de la mascota.
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            mensaje: 'Identificador de mascota no válido.'
        });
    }

    try {
        // Se obtienen los datos de identificación de la mascota.
        const [mascotas] = await db.execute(`
            SELECT m.*, t.nombre AS tutor,
                   DATE_FORMAT(m.fecha_nacimiento, '%Y-%m-%d')
                   AS fecha_nacimiento
            FROM mascota m
            INNER JOIN tutor t ON m.id_tutor = t.id_tutor
            WHERE m.id_mascota = ?
        `, [id]);

        if (!mascotas.length) {
            return res.status(404).json({
                mensaje: 'Mascota no encontrada.'
            });
        }

        // Se consultan los antecedentes clínicos asociados.
        const consultasSQL = {
            consultas: `
                SELECT c.*,
                       DATE_FORMAT(c.fecha, '%Y-%m-%d') AS fecha,
                       u.nombre AS veterinario
                FROM consulta_veterinaria c
                INNER JOIN usuario u ON c.id_usuario = u.id_usuario
                WHERE c.id_mascota = ?
                ORDER BY c.fecha DESC, c.id_consulta DESC
            `,
            vacunas: `
                SELECT v.*,
                       DATE_FORMAT(v.fecha_aplicacion, '%Y-%m-%d')
                       AS fecha_aplicacion,
                       DATE_FORMAT(v.fecha_proxima_dosis, '%Y-%m-%d')
                       AS fecha_proxima_dosis
                FROM vacuna_aplicada v
                WHERE v.id_mascota = ?
                ORDER BY v.fecha_aplicacion DESC, v.id_vacuna DESC
            `,
            medicamentos: `
                SELECT m.*,
                       DATE_FORMAT(c.fecha, '%Y-%m-%d') AS fecha
                FROM medicamento_indicado m
                INNER JOIN consulta_veterinaria c
                    ON m.id_consulta = c.id_consulta
                WHERE c.id_mascota = ?
                ORDER BY c.fecha DESC, m.id_medicamento DESC
            `,
            controles: `
                SELECT c.*,
                       DATE_FORMAT(c.fecha_programada, '%Y-%m-%d')
                       AS fecha_programada
                FROM control_veterinario c
                WHERE c.id_mascota = ?
                ORDER BY c.fecha_programada DESC, c.id_control DESC
            `,
            patologias: `
                SELECT p.*,
                       DATE_FORMAT(p.fecha_registro, '%Y-%m-%d')
                       AS fecha_registro
                FROM patologia p
                WHERE p.id_mascota = ?
                ORDER BY p.fecha_registro DESC, p.id_patologia DESC
            `
        };

        // Se ejecutan las consultas de forma paralela.
        const resultados = await Promise.all(
            Object.entries(consultasSQL).map(
                async ([nombre, sql]) => {
                    const [filas] = await db.execute(sql, [id]);
                    return [nombre, filas];
                }
            )
        );

        // Se entrega la ficha clínica completa.
        res.json({
            mascota: mascotas[0],
            ...Object.fromEntries(resultados)
        });

    } catch (error) {
        console.error('Error de historial:', error.code);

        res.status(500).json({
            mensaje: 'No se pudo obtener el historial clínico.'
        });
    }
});

// Se exportan las rutas clínicas.
module.exports = router;