// Se importan Express y la conexión con MySQL.
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const router = express.Router();

// Se verifica la sesión y el rol del usuario.
router.use(async (req, res, next) => {
    const usuario = req.session.usuario;

    if (!usuario) {
        return res.status(401).json({
            mensaje: 'Debe iniciar sesión.'
        });
    }

    try {
        const [cuentas] = await db.execute(
            `SELECT id_usuario FROM usuario
             WHERE id_usuario = ?
             AND rol = 'veterinario'
             AND estado = TRUE`,
            [usuario.id_usuario]
        );

        if (!cuentas.length) {
            return res.status(403).json({
                mensaje: 'Acceso no autorizado.'
            });
        }

        next();
    } catch (error) {
        res.status(500).json({
            mensaje: 'No se pudo verificar el acceso.'
        });
    }
});

// Se obtiene el resumen del panel veterinario.
router.get('/resumen', async (req, res) => {
    try {
        // Se consultan los indicadores generales.
        const [indicadores] = await db.query(`
            SELECT
                (SELECT COUNT(*) FROM tutor) AS totalTutores,
                (SELECT COUNT(*) FROM mascota) AS totalMascotas,
                (SELECT COUNT(*) FROM consulta_veterinaria) AS totalConsultas,
                (SELECT COUNT(*) FROM control_veterinario
                 WHERE fecha_programada >= CURDATE()) AS totalControles
        `);

        // Se consultan las mascotas y sus respectivos tutores.
        const [mascotas] = await db.query(`
            SELECT m.id_mascota, m.nombre, m.especie,
                   m.raza, t.nombre AS tutor
            FROM mascota m
            INNER JOIN tutor t ON m.id_tutor = t.id_tutor
            ORDER BY m.nombre
        `);

        // Se envía la información al panel.
        res.json({
            usuario: req.session.usuario,
            ...indicadores[0],
            mascotas
        });

    } catch (error) {
        console.error('Error del panel:', error.code);

        res.status(500).json({
            mensaje: 'No se pudo obtener la información.'
        });
    }
});

// Se consultan los tutores y el estado de sus cuentas.
router.get('/tutores', async (req, res) => {
    try {
        const [tutores] = await db.query(`
            SELECT t.id_tutor, t.nombre, t.rut,
                   t.telefono, t.correo_electronico,
                   u.estado
            FROM tutor t
            INNER JOIN usuario u
                ON t.id_usuario = u.id_usuario
            ORDER BY t.nombre
        `);

        res.json(tutores);

    } catch (error) {
        console.error('Error al consultar tutores:', error.code);

        res.status(500).json({
            mensaje: 'No se pudieron consultar los tutores.'
        });
    }
});

// Se valida el dígito verificador del RUT.
function validarRut(rut) {
    if (!/^\d{7,8}-[\dK]$/.test(rut)) return false;

    const [numero, dv] = rut.split('-');
    let suma = 0;
    let factor = 2;

    for (const digito of [...numero].reverse()) {
        suma += Number(digito) * factor;
        factor = factor === 7 ? 2 : factor + 1;
    }

    const resultado = 11 - (suma % 11);
    const verificador = resultado === 11 ? '0'
        : resultado === 10 ? 'K' : String(resultado);

    return dv === verificador;
}

// Se registra un tutor junto con su cuenta de acceso.
router.post('/tutores', async (req, res) => {
    const campos = req.body || {};

    const nombre = String(campos.nombre || '').trim();
    const rut = String(campos.rut || '')
        .replace(/\./g, '').trim().toUpperCase();
    const telefono = String(campos.telefono || '').trim();
    const correo = String(campos.correo_electronico || '')
        .trim().toLowerCase();
    const contrasena = campos.contrasena;

    // Se validan los datos recibidos.
    if (!nombre || nombre.length > 100 ||
        !validarRut(rut) ||
        !telefono || telefono.length > 20 ||
        correo.length > 150 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) ||
        typeof contrasena !== 'string' ||
        contrasena.length < 8 ||
        Buffer.byteLength(contrasena, 'utf8') > 72) {

        return res.status(400).json({
            mensaje: 'Revise los datos ingresados.'
        });
    }

    let conexion;

    try {
        // Se protege la contraseña mediante bcrypt.
        const hash = await bcrypt.hash(contrasena, 12);

        // Se inicia una transacción en MySQL.
        conexion = await db.getConnection();
        await conexion.beginTransaction();

        // Se crea la cuenta con el rol de tutor.
        const [usuario] = await conexion.execute(`
            INSERT INTO usuario
            (nombre, correo_electronico, hash_contrasena, rol)
            VALUES (?, ?, ?, 'tutor')
        `, [nombre, correo, hash]);

        // Se registra el tutor asociado a la cuenta.
        await conexion.execute(`
            INSERT INTO tutor
            (id_usuario, nombre, rut, telefono, correo_electronico)
            VALUES (?, ?, ?, ?, ?)
        `, [usuario.insertId, nombre, rut, telefono, correo]);

        // Se confirman ambas operaciones.
        await conexion.commit();

        res.status(201).json({
            mensaje: 'Tutor registrado correctamente.'
        });

    } catch (error) {
        // Se revierten los cambios si ocurre un error.
        if (conexion) await conexion.rollback();

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                mensaje: 'El RUT o correo ya se encuentra registrado.'
            });
        }

        console.error('Error al registrar tutor:', error.code);

        res.status(500).json({
            mensaje: 'No se pudo registrar el tutor.'
        });

    } finally {
        // Se libera la conexión utilizada.
        if (conexion) conexion.release();
    }
});

// Se actualizan los datos personales del tutor.
router.put('/tutores/:id', async (req, res) => {
    const id = Number(req.params.id);
    const campos = req.body || {};

    const nombre = String(campos.nombre || '').trim();
    const rut = String(campos.rut || '')
        .replace(/\./g, '').trim().toUpperCase();
    const telefono = String(campos.telefono || '').trim();
    const correo = String(campos.correo_electronico || '')
        .trim().toLowerCase();

    // Se validan los datos recibidos.
    if (!Number.isSafeInteger(id) || id <= 0 ||
        !nombre || nombre.length > 100 ||
        !validarRut(rut) ||
        !telefono || telefono.length > 20 ||
        correo.length > 150 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {

        return res.status(400).json({
            mensaje: 'Revise los datos ingresados.'
        });
    }

    let conexion;

    try {
        // Se inicia una transacción.
        conexion = await db.getConnection();
        await conexion.beginTransaction();

        // Se obtiene la cuenta asociada al tutor.
        const [tutores] = await conexion.execute(`
            SELECT id_usuario FROM tutor
            WHERE id_tutor = ?
            FOR UPDATE
        `, [id]);

        if (!tutores.length) {
            await conexion.rollback();

            return res.status(404).json({
                mensaje: 'Tutor no encontrado.'
            });
        }

        // Se actualizan los datos de la cuenta.
        await conexion.execute(`
            UPDATE usuario
            SET nombre = ?, correo_electronico = ?
            WHERE id_usuario = ?
        `, [nombre, correo, tutores[0].id_usuario]);

        // Se actualizan los datos personales del tutor.
        await conexion.execute(`
            UPDATE tutor
            SET nombre = ?, rut = ?, telefono = ?,
                correo_electronico = ?
            WHERE id_tutor = ?
        `, [nombre, rut, telefono, correo, id]);

        // Se confirman las modificaciones.
        await conexion.commit();

        res.json({
            mensaje: 'Tutor actualizado correctamente.'
        });

    } catch (error) {
        // Se revierten los cambios ante un error.
        if (conexion) {
            await conexion.rollback().catch(() => {});
        }

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                mensaje: 'El RUT o correo ya se encuentra registrado.'
            });
        }

        console.error('Error al actualizar tutor:', error.code);

        res.status(500).json({
            mensaje: 'No se pudo actualizar el tutor.'
        });

    } finally {
        // Se libera la conexión utilizada.
        if (conexion) conexion.release();
    }
});

// Se consultan las mascotas y sus respectivos tutores.
router.get('/mascotas', async (req, res) => {
    try {
        const [mascotas] = await db.query(`
            SELECT m.id_mascota, m.id_tutor, m.nombre,
                   m.especie, m.raza, m.color, m.sexo,
                   DATE_FORMAT(m.fecha_nacimiento, '%Y-%m-%d')
                       AS fecha_nacimiento,
                   t.nombre AS tutor
            FROM mascota m
            INNER JOIN tutor t ON m.id_tutor = t.id_tutor
            ORDER BY m.nombre
        `);

        res.json(mascotas);

    } catch (error) {
        console.error('Error al consultar mascotas:', error.code);

        res.status(500).json({
            mensaje: 'No se pudieron consultar las mascotas.'
        });
    }
});

// Se registran o actualizan los datos de una mascota.
async function guardarMascota(req, res) {
    const campos = req.body || {};
    const editar = req.method === 'PUT';
    const id = Number(req.params.id);
    const idTutor = Number(campos.id_tutor);

    const nombre = String(campos.nombre || '').trim();
    const especie = String(campos.especie || '').trim();
    const raza = String(campos.raza || '').trim();
    const color = String(campos.color || '').trim();
    const sexo = campos.sexo;
    const fecha = campos.fecha_nacimiento || null;

    // Se valida la fecha de nacimiento.
    const fechaValida = fecha === null || (
        typeof fecha === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(fecha) &&
        !Number.isNaN(Date.parse(fecha)) &&
        new Date(fecha).toISOString().slice(0, 10) === fecha &&
        fecha <= new Date().toLocaleDateString('sv-SE')
    );

    // Se validan los datos recibidos.
    if (!Number.isSafeInteger(idTutor) || idTutor <= 0 ||
        (editar && (!Number.isSafeInteger(id) || id <= 0)) ||
        !nombre || nombre.length > 100 ||
        !especie || especie.length > 50 ||
        raza.length > 100 || color.length > 50 ||
        !['macho', 'hembra'].includes(sexo) ||
        !fechaValida) {

        return res.status(400).json({
            mensaje: 'Revise los datos ingresados.'
        });
    }

    try {
        const datos = [
            idTutor, nombre, especie,
            raza || null, color || null, sexo, fecha
        ];

        if (editar) {
            // Se actualiza la mascota registrada.
            const [resultado] = await db.execute(`
                UPDATE mascota
                SET id_tutor = ?, nombre = ?, especie = ?,
                    raza = ?, color = ?, sexo = ?,
                    fecha_nacimiento = ?
                WHERE id_mascota = ?
            `, [...datos, id]);

            if (!resultado.affectedRows) {
                return res.status(404).json({
                    mensaje: 'Mascota no encontrada.'
                });
            }

        } else {
            // Se registra una nueva mascota.
            await db.execute(`
                INSERT INTO mascota
                (id_tutor, nombre, especie, raza,
                 color, sexo, fecha_nacimiento)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `, datos);
        }

        res.status(editar ? 200 : 201).json({
            mensaje: editar
                ? 'Mascota actualizada correctamente.'
                : 'Mascota registrada correctamente.'
        });

    } catch (error) {
        // Se comprueba la existencia del tutor asociado.
        if (error.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({
                mensaje: 'El tutor seleccionado no existe.'
            });
        }

        console.error('Error al guardar mascota:', error.code);

        res.status(500).json({
            mensaje: 'No se pudo guardar la mascota.'
        });
    }
}

// Se consultan las mascotas y sus respectivos tutores.
router.get('/mascotas', async (req, res) => {
    try {
        const [mascotas] = await db.query(`
            SELECT m.id_mascota, m.id_tutor, m.nombre,
                   m.especie, m.raza, m.color, m.sexo,
                   DATE_FORMAT(m.fecha_nacimiento, '%Y-%m-%d')
                       AS fecha_nacimiento,
                   t.nombre AS tutor
            FROM mascota m
            INNER JOIN tutor t ON m.id_tutor = t.id_tutor
            ORDER BY m.nombre
        `);

        res.json(mascotas);

    } catch (error) {
        console.error('Error al consultar mascotas:', error.code);

        res.status(500).json({
            mensaje: 'No se pudieron consultar las mascotas.'
        });
    }
});

// Se registran o actualizan los datos de una mascota.
async function guardarMascota(req, res) {
    const campos = req.body || {};
    const editar = req.method === 'PUT';
    const id = Number(req.params.id);
    const idTutor = Number(campos.id_tutor);

    const nombre = String(campos.nombre || '').trim();
    const especie = String(campos.especie || '').trim();
    const raza = String(campos.raza || '').trim();
    const color = String(campos.color || '').trim();
    const sexo = campos.sexo;
    const fecha = campos.fecha_nacimiento || null;

    // Se valida la fecha de nacimiento.
    const fechaValida = fecha === null || (
        typeof fecha === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(fecha) &&
        !Number.isNaN(Date.parse(fecha)) &&
        new Date(fecha).toISOString().slice(0, 10) === fecha &&
        fecha <= new Date().toLocaleDateString('sv-SE')
    );

    // Se validan los datos recibidos.
    if (!Number.isSafeInteger(idTutor) || idTutor <= 0 ||
        (editar && (!Number.isSafeInteger(id) || id <= 0)) ||
        !nombre || nombre.length > 100 ||
        !especie || especie.length > 50 ||
        raza.length > 100 || color.length > 50 ||
        !['macho', 'hembra'].includes(sexo) ||
        !fechaValida) {

        return res.status(400).json({
            mensaje: 'Revise los datos ingresados.'
        });
    }

    try {
        const datos = [
            idTutor, nombre, especie,
            raza || null, color || null, sexo, fecha
        ];

        if (editar) {
            // Se actualiza la mascota registrada.
            const [resultado] = await db.execute(`
                UPDATE mascota
                SET id_tutor = ?, nombre = ?, especie = ?,
                    raza = ?, color = ?, sexo = ?,
                    fecha_nacimiento = ?
                WHERE id_mascota = ?
            `, [...datos, id]);

            if (!resultado.affectedRows) {
                return res.status(404).json({
                    mensaje: 'Mascota no encontrada.'
                });
            }

        } else {
            // Se registra una nueva mascota.
            await db.execute(`
                INSERT INTO mascota
                (id_tutor, nombre, especie, raza,
                 color, sexo, fecha_nacimiento)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `, datos);
        }

        res.status(editar ? 200 : 201).json({
            mensaje: editar
                ? 'Mascota actualizada correctamente.'
                : 'Mascota registrada correctamente.'
        });

    } catch (error) {
        // Se comprueba la existencia del tutor asociado.
        if (error.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({
                mensaje: 'El tutor seleccionado no existe.'
            });
        }

        console.error('Error al guardar mascota:', error.code);

        res.status(500).json({
            mensaje: 'No se pudo guardar la mascota.'
        });
    }
}

// Se establecen las rutas de registro y edición.
router.post('/mascotas', guardarMascota);
router.put('/mascotas/:id', guardarMascota);

// Se exportan las rutas del módulo veterinario.
module.exports = router;