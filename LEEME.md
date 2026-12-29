# Guardia Reclamos

## Subir a GitHub
1. Creá un repositorio y subí todos estos archivos sueltos (no el .zip).
2. Settings > Pages > Deploy from a branch > main > Save.

## Conectar para que todos vean lo mismo (Firebase, plan gratis)
1. En console.firebase.google.com creá un proyecto.
2. Agregá una app web y copiá el objeto firebaseConfig en firebase-config.js:
   `window.FIREBASE_CONFIG = { apiKey: "...", authDomain: "...", projectId: "...", appId: "..." };`
3. Authentication > Sign-in method: activá Correo/contraseña.
4. Authentication > Users > Add user: creá estos usuarios, cada uno con una clave de 6 o más caracteres:
   - telechea@guardia.local
   - mario@guardia.local
   - blancor@guardia.local
   - milan@guardia.local
   - porchlile@guardia.local
   - alberto@guardia.local
   - caroj@guardia.local
   - najurieta@guardia.local
   - gorosito@guardia.local
   - garciaf@guardia.local
   - noya@guardia.local
   - cagnip@guardia.local
   - blancojl@guardia.local
   - mazah@guardia.local
   - cardosoj@guardia.local
   - lucianoj@guardia.local
   - vivase@guardia.local
   - marconep@guardia.local
   - cardosol@guardia.local
   - eizaguirrec@guardia.local
   - pereyrae@guardia.local
   En la web se ingresa solo con la parte anterior a la arroba.
5. Authentication > Settings > User actions: desactivá "Enable create (sign-up)".
6. Firestore Database > Create database. En Rules pegá el contenido de firestore.rules y publicá.
7. Authentication > Settings > Authorized domains: agregá tuusuario.github.io

## Importante
- Sin Firebase, la clave inicial es 1234 y los datos quedan en cada celular.
- Si el repositorio es público, los nombres del equipo quedan a la vista.

\n## Cambios de esta versión (24)
- El cálculo anual queda plegado y se abre desde "Ver cálculo anual".
- En "Mi mes", debajo del botón de WhatsApp, se pueden editar y guardar las fechas Desde/Hasta del período de horas.
- Los totales, registros compartidos por WhatsApp y PDF de Mi mes respetan el período personalizado.
- Los períodos se guardan por usuario y mes. Si usás Firebase, publicá también las nuevas reglas de `firestore.rules` para habilitar la colección `periodos`.


### Versión 25 – actualización automática
- El botón «Actualizar» solicita una actualización del Service Worker, espera su activación y recarga la aplicación.
- Al activarse, se eliminan las cachés antiguas `guardia-*`.
- `version.json` publica la versión 25; una vez instalada, el aviso deja de mostrarse.
- Publicar también `version.json` en la raíz del sitio junto con el resto de los archivos.
