// Se cargan las variables de entorno y el módulo de MySQL.
require('dotenv').config();
const mysql = require('mysql2/promise');

// Se configura un grupo de conexiones a la base de datos.
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    connectionLimit: 10
});

// Se exporta la conexión para utilizarla en otros módulos.
module.exports = pool;