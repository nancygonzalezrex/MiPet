// Se importan las dependencias necesarias.
const bcrypt = require('bcryptjs');
const db = require('../config/db');

// Se crea la cuenta inicial del veterinario.
async function crearVeterinario() {
    try {
        const nombre = 'Andrés Rojas';
        const correo = 'veterinario@mipet.cl';
        const contrasena = process.env.VET_PASSWORD;

        // Se verifica que exista una contraseña segura.
        if (!contrasena || contrasena.length < 12) {
            throw new Error('Se requiere una contraseña de al menos 12 caracteres.');
        }

        // Se protege la contraseña mediante bcrypt.
        const hash = await bcrypt.hash(contrasena, 12);

        // Se registra el veterinario mediante una consulta parametrizada.
        await db.execute(
            `INSERT INTO usuario
            (nombre, correo_electronico, hash_contrasena, rol, estado)
            VALUES (?, ?, ?, 'veterinario', TRUE)`,
            [nombre, correo, hash]
        );

        console.log('Usuario veterinario creado correctamente.');
    } catch (error) {
        console.error('Error al crear el veterinario:', error.code || error.message);
        process.exitCode = 1;
    } finally {
        // Se cierra la conexión con la base de datos.
        await db.end();
    }
}

crearVeterinario();