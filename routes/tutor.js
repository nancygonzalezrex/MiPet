// Se importan las dependencias.
const express = require('express');
const db = require('../config/db');
const router = express.Router();

// Se verifica la sesión, el rol y el estado de la cuenta.
router.use(async (req, res, next) => {
    const usuario = req.session.usuario;

    if (!usuario) {
        return res.status(401).json({
            mensaje: 'Debe iniciar sesión.'
        });
    }

    if (usuario.rol !== 'tutor') {
        return res.status(403).json({
            mensaje: 'Acceso no autorizado.'
        });
    }

    try {
        const [filas] = await db.execute(`
            SELECT t.id_tutor, t.nombre
            FROM tutor t
            INNER JOIN usuario u
                ON t.id_usuario = u.id_usuario
            WHERE u.id_usuario = ?
            AND u.rol = 'tutor'
            AND u.estado = 1
        `, [usuario.id_usuario]);

        if (!filas.length) {
            return res.status(403).json({
                mensaje: 'Cuenta inactiva o no autorizada.'
            });
        }

        req.tutor = filas[0];
        next();

    } catch (error) {
        res.status(500).json({
            mensaje: 'No se pudieron verificar los permisos.'
        });
    }
});

// Se obtiene la información del tutor y sus mascotas.
router.get('/resumen', async (req, res) => {
    try {
        const [mascotas] = await db.execute(`
            SELECT id_mascota, nombre, especie, raza,
                   color, sexo,
                   DATE_FORMAT(fecha_nacimiento, '%Y-%m-%d')
                       AS fecha_nacimiento
            FROM mascota
            WHERE id_tutor = ?
            ORDER BY nombre
        `, [req.tutor.id_tutor]);

        res.json({
            tutor: req.tutor,
            mascotas
        });

    } catch (error) {
        res.status(500).json({
            mensaje: 'No se pudieron obtener las mascotas.'
        });
    }
});

// Se consulta el historial clínico de una mascota.
router.get('/historial/:id', async (req, res) => {
    const id = Number(req.params.id);

    // Se valida el identificador recibido.
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            mensaje: 'Identificador de mascota inválido.'
        });
    }

    try {
        // Se verifica que la mascota pertenezca al tutor.
        const [mascotas] = await db.execute(`
            SELECT m.id_mascota, m.nombre, m.especie,
                   m.raza, m.color, m.sexo,
                   t.nombre AS tutor,
                   DATE_FORMAT(m.fecha_nacimiento, '%Y-%m-%d')
                       AS fecha_nacimiento
            FROM mascota m
            INNER JOIN tutor t
                ON m.id_tutor = t.id_tutor
            WHERE m.id_mascota = ?
            AND m.id_tutor = ?
        `, [id, req.tutor.id_tutor]);

        if (!mascotas.length) {
            return res.status(404).json({
                mensaje: 'Mascota no encontrada.'
            });
        }

        // Se definen las consultas de antecedentes clínicos.
        const consultasSQL = {

            consultas: `
                SELECT c.id_consulta,
                       DATE_FORMAT(c.fecha, '%Y-%m-%d') AS fecha,
                       c.motivo, c.diagnostico,
                       c.tratamiento, c.observaciones,
                       u.nombre AS veterinario
                FROM consulta_veterinaria c
                INNER JOIN usuario u
                    ON c.id_usuario = u.id_usuario
                WHERE c.id_mascota = ?
                ORDER BY c.fecha DESC, c.id_consulta DESC
            `,

            vacunas: `
                SELECT nombre_vacuna,
                       DATE_FORMAT(fecha_aplicacion, '%Y-%m-%d')
                           AS fecha_aplicacion,
                       DATE_FORMAT(fecha_proxima_dosis, '%Y-%m-%d')
                           AS fecha_proxima_dosis
                FROM vacuna_aplicada
                WHERE id_mascota = ?
                ORDER BY fecha_aplicacion DESC, id_vacuna DESC
            `,

            medicamentos: `
                SELECT m.nombre, m.dosis,
                       m.frecuencia, m.duracion,
                       DATE_FORMAT(c.fecha, '%Y-%m-%d') AS fecha
                FROM medicamento_indicado m
                INNER JOIN consulta_veterinaria c
                    ON m.id_consulta = c.id_consulta
                WHERE c.id_mascota = ?
                ORDER BY c.fecha DESC, m.id_medicamento DESC
            `,

            controles: `
                SELECT motivo,
                       DATE_FORMAT(fecha_programada, '%Y-%m-%d')
                           AS fecha_programada
                FROM control_veterinario
                WHERE id_mascota = ?
                ORDER BY fecha_programada DESC, id_control DESC
            `,

            patologias: `
                SELECT nombre, observaciones,
                       DATE_FORMAT(fecha_registro, '%Y-%m-%d')
                           AS fecha_registro
                FROM patologia
                WHERE id_mascota = ?
                ORDER BY fecha_registro DESC, id_patologia DESC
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
        res.status(500).json({
            mensaje: 'No se pudo obtener el historial clínico.'
        });
    }
});

// Se exportan las rutas del portal de tutores.
module.exports = router;