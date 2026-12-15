// Se cargan las variables de entorno y las dependencias.
require('dotenv').config();
const express = require('express');
const session = require('express-session');
const path = require('path');
const authRoutes = require('./routes/auth');
const veterinarioRoutes = require('./routes/veterinario');
// Se importan las rutas de antecedentes clínicos.
const clinicaRoutes = require('./routes/clinica');
// Se importan las rutas de gestión de cuentas.
const cuentasRoutes = require('./routes/cuentas');
// Se importan las rutas del portal de tutores.
const tutorRoutes = require('./routes/tutor');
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
// Se incorporan las rutas del módulo veterinario.
app.use('/api/veterinario', veterinarioRoutes);
// Se incorporan las rutas de antecedentes clínicos.
app.use('/api/clinica', clinicaRoutes);
// Se incorporan las rutas de gestión de cuentas.
app.use('/api/cuentas', cuentasRoutes);
// Se incorporan las rutas del portal de tutores.
app.use('/api/tutor', tutorRoutes);

// Se habilita el acceso a los archivos del frontend.
app.use(express.static(path.join(__dirname, 'public')));

// Se protege el acceso al panel veterinario.
app.get('/veterinario', (req, res) => {
    if (!req.session.usuario) {
        return res.redirect('/');
    }

    if (req.session.usuario.rol !== 'veterinario') {
        return res.sendStatus(403);
    }

    res.set('Cache-Control', 'no-store');

    res.sendFile(
        path.join(__dirname, 'views', 'veterinario.html')
    );
});

// Se protege el acceso al portal de tutores.
app.get('/tutor', (req, res) => {

    const usuario = req.session.usuario;

    if (!usuario || usuario.rol !== 'tutor') {
        return res.redirect('/');
    }

    res.set('Cache-Control', 'no-store');

    res.sendFile(
        path.join(__dirname, 'views', 'tutor.html')
    );
});

// Se inicia el servidor de MiPet.
app.listen(PORT, '127.0.0.1', () => {
    console.log(`Servidor MiPet activo en http://127.0.0.1:${PORT}`);
});