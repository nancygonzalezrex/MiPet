// Se obtienen los elementos del formulario.
const formulario = document.getElementById('loginForm');
const correo = document.getElementById('correo');
const contrasena = document.getElementById('contrasena');
const mensaje = document.getElementById('mensaje');
const boton = formulario.querySelector('button');

// Se habilita el botón de ingreso.
boton.disabled = false;

// Se procesa el inicio de sesión.
formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    boton.disabled = true;
    mensaje.textContent = '';

    try {
        // Se envían las credenciales al servidor.
        const respuesta = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                correo_electronico: correo.value.trim(),
                contrasena: contrasena.value
            })
        });

        const datos = await respuesta.json();

        // Se informa el resultado de la autenticación.
        mensaje.className = respuesta.ok
            ? 'mt-3 text-success'
            : 'mt-3 text-danger';

        mensaje.textContent = datos.mensaje;

      // Se redirige al usuario según su rol.
    if (respuesta.ok) {
    formulario.reset();

   // Se redirige al usuario según su rol.
    if (datos.usuario.rol === 'veterinario') {
    window.location.replace('/veterinario');
    } else if (datos.usuario.rol === 'tutor') {
    window.location.replace('/tutor');
    }
}

    } catch (error) {
        // Se gestionan los errores de comunicación.
        mensaje.className = 'mt-3 text-danger';
        mensaje.textContent = 'No se pudo conectar con el servidor.';
    } finally {
        boton.disabled = false;
    }
});