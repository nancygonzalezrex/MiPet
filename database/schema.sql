-- Proyecto MiPet - Sistema Web de Gestión Veterinaria.
-- Creo la base de datos si todavía no existe.
CREATE DATABASE IF NOT EXISTS mipet
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

-- Selecciono la base de datos para trabajar con sus tablas.
USE mipet;

-- Creo la tabla usuario para gestionar las cuentas de acceso.
CREATE TABLE IF NOT EXISTS usuario (
    id_usuario INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    correo_electronico VARCHAR(150) NOT NULL UNIQUE,
    hash_contrasena VARCHAR(255) NOT NULL,
    rol ENUM('veterinario', 'tutor') NOT NULL,
    estado BOOLEAN NOT NULL DEFAULT TRUE
);

-- Creo la tabla tutor para almacenar los datos de los responsables de mascotas.
CREATE TABLE IF NOT EXISTS tutor (
    id_tutor INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL UNIQUE,
    nombre VARCHAR(100) NOT NULL,
    rut VARCHAR(12) NOT NULL UNIQUE,
    telefono VARCHAR(20) NOT NULL,
    correo_electronico VARCHAR(150) NOT NULL,
    FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
);

-- Creo la tabla mascota para registrar los animales asociados a cada tutor.
CREATE TABLE IF NOT EXISTS mascota (
    id_mascota INT AUTO_INCREMENT PRIMARY KEY,
    id_tutor INT NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    especie VARCHAR(50) NOT NULL,
    raza VARCHAR(100),
    color VARCHAR(50),
    sexo ENUM('macho', 'hembra') NOT NULL,
    fecha_nacimiento DATE,
    FOREIGN KEY (id_tutor) REFERENCES tutor(id_tutor)
);

-- Creo la tabla consulta_veterinaria para registrar las atenciones clínicas.
CREATE TABLE IF NOT EXISTS consulta_veterinaria (
    id_consulta INT AUTO_INCREMENT PRIMARY KEY,
    id_mascota INT NOT NULL,
    id_usuario INT NOT NULL,
    fecha DATE NOT NULL,
    motivo VARCHAR(255) NOT NULL,
    diagnostico TEXT,
    tratamiento TEXT,
    observaciones TEXT,
    FOREIGN KEY (id_mascota) REFERENCES mascota(id_mascota),
    FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
);

-- Creo la tabla vacuna_aplicada para registrar las vacunas de cada mascota.
CREATE TABLE IF NOT EXISTS vacuna_aplicada (
    id_vacuna INT AUTO_INCREMENT PRIMARY KEY,
    id_mascota INT NOT NULL,
    id_usuario INT NOT NULL,
    nombre_vacuna VARCHAR(100) NOT NULL,
    fecha_aplicacion DATE NOT NULL,
    fecha_proxima_dosis DATE,
    FOREIGN KEY (id_mascota) REFERENCES mascota(id_mascota),
    FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
);

-- Creo la tabla medicamento_indicado para registrar los medicamentos de cada consulta.
CREATE TABLE IF NOT EXISTS medicamento_indicado (
    id_medicamento INT AUTO_INCREMENT PRIMARY KEY,
    id_consulta INT NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    dosis VARCHAR(100) NOT NULL,
    frecuencia VARCHAR(100) NOT NULL,
    duracion VARCHAR(100) NOT NULL,
    FOREIGN KEY (id_consulta) REFERENCES consulta_veterinaria(id_consulta)
);

-- Creo la tabla control_veterinario para registrar los próximos controles de cada mascota.
CREATE TABLE IF NOT EXISTS control_veterinario (
    id_control INT AUTO_INCREMENT PRIMARY KEY,
    id_mascota INT NOT NULL,
    fecha_programada DATE NOT NULL,
    motivo VARCHAR(255) NOT NULL,
    FOREIGN KEY (id_mascota) REFERENCES mascota(id_mascota)
);

-- Creo la tabla patologia para registrar las enfermedades de cada mascota.
CREATE TABLE IF NOT EXISTS patologia (
    id_patologia INT AUTO_INCREMENT PRIMARY KEY,
    id_mascota INT NOT NULL,
    nombre VARCHAR(150) NOT NULL,
    fecha_registro DATE NOT NULL,
    observaciones TEXT,
    FOREIGN KEY (id_mascota) REFERENCES mascota(id_mascota)
);

-- Creo la tabla registro_actividad_clinica para mantener la trazabilidad de los registros.
CREATE TABLE IF NOT EXISTS registro_actividad_clinica (
    id_actividad INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL,
    tipo_antecedente VARCHAR(50) NOT NULL,
    id_antecedente INT NOT NULL,
    fecha_creacion DATE NOT NULL DEFAULT (CURRENT_DATE),
    hora_creacion TIME NOT NULL DEFAULT (CURRENT_TIME),
    FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
);
