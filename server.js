// Se cargan las variables de entorno y las dependencias.
require('dotenv').config();
const express = require('express');
const session = require('express-session');
const path = require('path');
const authRoutes = require('./routes/auth');

// Se inicializa Express y se define el puerto.
const app = express();
const PORT = process.env.PORT || 3000;

// Se comprueba la configuración de seguridad.
if (!process.env.SESSION_SECRET) {
    throw new Error('Falta configurar SESSION_SECRET.');
}

// Se habilita la recepción de datos JSON.
app.use(express.json());

// Se configuran las sesiones de usuario.
app.use(session({
    name: 'mipet.sid',
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        maxAge: 30 * 60 * 1000
    }
}));

// Se incorporan las rutas de autenticación.
app.use('/api/auth', authRoutes);

// Se habilita el acceso a los archivos del frontend.
app.use(express.static(path.join(__dirname, 'public')));

// Se inicia el servidor de MiPet.
app.listen(PORT, '127.0.0.1', () => {
    console.log(`Servidor MiPet activo en http://127.0.0.1:${PORT}`);
});