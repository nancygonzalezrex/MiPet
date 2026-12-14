// Se importan las dependencias y la conexión con MySQL.
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../config/db');

const router = express.Router();

// Se validan las credenciales del usuario.
router.post('/login', async (req, res) => {
    const { correo_electronico, contrasena } = req.body || {};

    // Se comprueba que ambos campos estén completos.
    if (typeof correo_electronico !== 'string' ||
        typeof contrasena !== 'string' ||
        !correo_electronico.trim() || !contrasena) {
        return res.status(400).json({
            mensaje: 'Debes ingresar el correo y la contraseña.'
        });
    }

    try {
        // Se busca una cuenta activa mediante su correo.
        const [usuarios] = await db.execute(
            `SELECT id_usuario, nombre, hash_contrasena, rol
             FROM usuario
             WHERE correo_electronico = ? AND estado = TRUE`,
            [correo_electronico.trim()]
        );

        const usuario = usuarios[0];

        // Se compara la contraseña con el hash almacenado.
        if (!usuario || !await bcrypt.compare(
            contrasena, usuario.hash_contrasena
        )) {
            return res.status(401).json({
                mensaje: 'Correo o contraseña incorrectos.'
            });
        }

        // Se regenera la sesión para proteger el acceso.
        req.session.regenerate(error => {
            if (error) {
                return res.status(500).json({
                    mensaje: 'No se pudo iniciar la sesión.'
                });
            }

            // Se almacenan los datos necesarios del usuario en la sesión.
            req.session.usuario = {
                id_usuario: usuario.id_usuario,
                nombre: usuario.nombre,
                rol: usuario.rol
            };

            res.json({
                mensaje: 'Inicio de sesión exitoso.',
                usuario: req.session.usuario
            });
        });

    } catch (error) {
        // Se gestionan los errores de autenticación.
        console.error('Error de autenticación:', error.code);

        res.status(500).json({
            mensaje: 'Error interno del servidor.'
        });
    }
});

// Se cierra la sesión del usuario.
router.post('/logout', (req, res) => {
    req.session.destroy(error => {
        if (error) {
            return res.status(500).json({
                mensaje: 'No se pudo cerrar la sesión.'
            });
        }

        // Se elimina la cookie asociada a la sesión.
        res.clearCookie('mipet.sid');
        res.json({ mensaje: 'Sesión cerrada correctamente.' });
    });
});

// Se exportan las rutas de autenticación.
module.exports = router;