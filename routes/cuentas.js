// Se importan las dependencias.
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const router = express.Router();

// Se verifica la sesión y el permiso del veterinario.
router.use(async (req, res, next) => {
    const usuario = req.session.usuario;

    if (!usuario) {
        return res.status(401).json({
            mensaje: 'Debe iniciar sesión.'
        });
    }

    if (usuario.rol !== 'veterinario') {
        return res.status(403).json({
            mensaje: 'Acceso no autorizado.'
        });
    }

    try {
        const [filas] = await db.execute(`
            SELECT id_usuario FROM usuario
            WHERE id_usuario = ?
            AND rol = 'veterinario' AND estado = 1
        `, [usuario.id_usuario]);

        if (!filas.length) {
            return res.status(403).json({
                mensaje: 'Cuenta no autorizada.'
            });
        }

        next();

    } catch (error) {
        res.status(500).json({
            mensaje: 'No se pudieron verificar los permisos.'
        });
    }
});

// Se consultan las cuentas de los tutores.
router.get('/', async (req, res) => {
    try {
        const [filas] = await db.execute(`
            SELECT u.id_usuario, t.nombre, t.rut,
                   u.correo_electronico, u.estado
            FROM usuario u
            INNER JOIN tutor t
                ON u.id_usuario = t.id_usuario
            WHERE u.rol = 'tutor'
            ORDER BY t.nombre
        `);

        res.json(filas);

    } catch (error) {
        res.status(500).json({
            mensaje: 'No se pudieron obtener las cuentas.'
        });
    }
});

// Se modifica el correo y el estado de una cuenta.
router.put('/:id', async (req, res) => {
    const id = Number(req.params.id);
    const { correo_electronico, estado } = req.body || {};

    // Se validan los datos recibidos.
    if (!Number.isSafeInteger(id) || id <= 0 ||
        typeof correo_electronico !== 'string' ||
        correo_electronico.trim().length > 150 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
            correo_electronico.trim()
        ) ||
        ![0, 1].includes(estado)) {

        return res.status(400).json({
            mensaje: 'Revise los datos ingresados.'
        });
    }

    let conexion;

    try {
        conexion = await db.getConnection();
        await conexion.beginTransaction();

        // Se verifica que la cuenta pertenezca a un tutor.
        const [cuentas] = await conexion.execute(`
            SELECT u.id_usuario
            FROM usuario u
            INNER JOIN tutor t
                ON u.id_usuario = t.id_usuario
            WHERE u.id_usuario = ? AND u.rol = 'tutor'
            FOR UPDATE
        `, [id]);

        if (!cuentas.length) {
            await conexion.rollback();

            return res.status(404).json({
                mensaje: 'Cuenta no encontrada.'
            });
        }

        // Se actualizan las credenciales y el estado.
        await conexion.execute(`
            UPDATE usuario
            SET correo_electronico = ?, estado = ?
            WHERE id_usuario = ? AND rol = 'tutor'
        `, [correo_electronico.trim(), estado, id]);

        // Se mantiene actualizado el correo del tutor.
        await conexion.execute(`
            UPDATE tutor
            SET correo_electronico = ?
            WHERE id_usuario = ?
        `, [correo_electronico.trim(), id]);

        await conexion.commit();

        res.json({
            mensaje: 'Cuenta actualizada correctamente.'
        });

    } catch (error) {
        if (conexion) await conexion.rollback();

        const duplicado = error.code === 'ER_DUP_ENTRY';

        res.status(duplicado ? 409 : 500).json({
            mensaje: duplicado
                ? 'El correo ya se encuentra registrado.'
                : 'No se pudo actualizar la cuenta.'
        });

    } finally {
        if (conexion) conexion.release();
    }
});

// Se restablece la contraseña de un tutor.
router.put('/:id/contrasena', async (req, res) => {
    const id = Number(req.params.id);
    const { contrasena } = req.body || {};

    // Se valida la nueva contraseña.
    if (!Number.isSafeInteger(id) || id <= 0 ||
        typeof contrasena !== 'string' ||
        contrasena.length < 8 ||
        Buffer.byteLength(contrasena, 'utf8') > 72) {

        return res.status(400).json({
            mensaje: 'La contraseña debe tener al menos 8 caracteres y un máximo de 72 bytes.'
        });
    }

    try {
        // Se protege la contraseña mediante bcrypt.
        const hash = await bcrypt.hash(contrasena, 12);

        const [resultado] = await db.execute(`
            UPDATE usuario u
            INNER JOIN tutor t
                ON u.id_usuario = t.id_usuario
            SET u.hash_contrasena = ?
            WHERE u.id_usuario = ? AND u.rol = 'tutor'
        `, [hash, id]);

        if (!resultado.affectedRows) {
            return res.status(404).json({
                mensaje: 'Cuenta no encontrada.'
            });
        }

        res.json({
            mensaje: 'Contraseña restablecida correctamente.'
        });

    } catch (error) {
        res.status(500).json({
            mensaje: 'No se pudo restablecer la contraseña.'
        });
    }
});

// Se exportan las rutas de gestión de cuentas.
module.exports = router;