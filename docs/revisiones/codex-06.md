antislop active: during (global preference).

# Revisión Codex 06

Revisado `git diff main...etapa1/base`, hasta `063e27e`. Recomiendo corregir los dos bloqueantes antes de integrar el PR.

No modifiqué archivos ni conecté con Firebase. Reproduje los problemas de serialización en memoria con las dependencias instaladas. No ejecuté la CI completa ni los emuladores; el entorno dispone de Node 22.14.0, inferior al mínimo declarado por el proyecto.

## Bloquea

### 1. [P1] El respaldo puede cambiar datos y el ensayo declarar que quedaron iguales

Ubicación: [respaldo.ts:8](/C:/Users/Paul%20Ayala/Desktop/gtamap/sitio/src/lib/respaldo.ts:8), [comun.ts:25](/C:/Users/Paul%20Ayala/Desktop/gtamap/sitio/scripts/comun.ts:25) y [ensayo-respaldo.ts:31](/C:/Users/Paul%20Ayala/Desktop/gtamap/sitio/scripts/ensayo-respaldo.ts:31).

Confirmé dos casos:

- `FieldValue.vector([1, 2])` pasa por la rama genérica de objetos. Al deserializar vuelve como `{ _values: [1, 2] }`, perdiendo el tipo vector.
- El cliente de respaldo no activa `useBigInt`. Un entero almacenado como `9007199254740993` se convierte en `9007199254740992` al decodificarlo, antes de que `serializar` pueda conservarlo.

La comparación del ensayo no descubre estas pérdidas. Compara dos exportaciones hechas con la misma conversión: confirmé que el vector convertido en mapa produce un JSON idéntico. El ensayo puede borrar la base, restaurar datos alterados y anunciar que quedó igual.

Firestore admite enteros de 64 bits y vectores. El SDK documenta `useBigInt` para conservar la precisión de los enteros. Fuentes: [tipos de Firestore](https://firebase.google.com/docs/firestore/manage-data/data-types), [configuración del SDK oficial](https://github.com/googleapis/nodejs-firestore/blob/main/types/firestore.d.ts).

Corrección propuesta: usar `useBigInt` en el cliente de respaldo y agregar una representación etiquetada para esos enteros. Conservar los vectores o rechazarlos explícitamente antes de cualquier borrado. La rama genérica debe aceptar únicamente mapas ordinarios y fallar ante clases desconocidas. El ensayo debe comprobar tipos y valores con un criterio independiente del serializador.

Pruebas necesarias: entero superior a `Number.MAX_SAFE_INTEGER`, vector y clase no admitida. Deben verificar el valor y el tipo recuperados, además del JSON.

### 2. [P1] Los lotes de restauración pueden superar el límite de petición

Ubicación: [respaldo.ts:94](/C:/Users/Paul%20Ayala/Desktop/gtamap/sitio/src/lib/respaldo.ts:94) y [ensayo-respaldo.ts:22](/C:/Users/Paul%20Ayala/Desktop/gtamap/sitio/scripts/ensayo-respaldo.ts:22).

Dividir por 400 documentos no limita los bytes de cada petición. Un lote de 400 documentos con 30 KiB de contenido cada uno suma aproximadamente 11,72 MiB, antes de añadir metadatos. Son documentos válidos individualmente, pero la petición supera los **10 MiB** admitidos por Firestore. Fuente: [límites oficiales](https://firebase.google.com/docs/firestore/quotas).

La prueba actual utiliza 450 documentos diminutos: demuestra que hay varios lotes, pero no cubre este límite. El escenario más grave es el ensayo: primero borra la base y después descubre que no puede restaurar el respaldo.

Corrección propuesta: limitar los lotes también por tamaño serializado, con margen para el protocolo, o usar escrituras individuales con concurrencia acotada. Registrar cuántos documentos quedaron confirmados cuando ocurre un fallo. El ensayo debería comprobar primero la restauración en un destino desechable.

Prueba necesaria: un respaldo válido cuyo conjunto supere 10 MiB, sin que ningún documento alcance su límite individual.

## Puede esperar

### 3. [P2] La restauración valida demasiado tarde y no comprueba el proyecto de origen

Ubicación: [restaurar.ts:12](/C:/Users/Paul%20Ayala/Desktop/gtamap/sitio/scripts/restaurar.ts:12) y [respaldo.ts:95](/C:/Users/Paul%20Ayala/Desktop/gtamap/sitio/src/lib/respaldo.ts:95).

El cast `as Respaldo` no valida el archivo. Las rutas y los valores se comprueban mientras se preparan los lotes. Reproduje con un sustituto de Firestore un archivo cuyo documento 401 contiene una fecha inválida: la función falla después de confirmar los primeros 400 documentos.

Tampoco se compara `respaldo.proyecto` con el destino. Es posible seleccionar un respaldo de desarrollo, confirmar como destino `leonidario-prod` y cargar allí usuarios y roles de desarrollo. El origen aparece en el mensaje posterior a la escritura.

Corrección propuesta: validar el archivo completo antes de escribir, incluyendo estructura, etiquetas, rutas y duplicados. Rechazar diferencias de proyecto salvo una opción explícita para copiar entre proyectos. Ante errores de red, informar el avance confirmado; la validación previa no vuelve atómica una restauración de varios lotes.

Faltan pruebas del comando completo: archivo inválido, proyecto distinto, destino ocupado y autorización explícita para sobrescribir. Las pruebas actuales llaman directamente a la función de restauración.

### 4. [P2] El respaldo no representa un instante consistente si hay escrituras simultáneas

Ubicación: [respaldo.ts:64](/C:/Users/Paul%20Ayala/Desktop/gtamap/sitio/src/lib/respaldo.ts:64) y [ensayo-respaldo.ts:16](/C:/Users/Paul%20Ayala/Desktop/gtamap/sitio/scripts/ensayo-respaldo.ts:16).

Cada documento se lee por separado. Una publicación concurrente puede dejar en el archivo el punto anterior y el índice posterior, aunque la aplicación haya actualizado ambos mediante una transacción.

En el ensayo, una escritura que llegue después de exportar y antes del borrado también desaparece sin entrar en el respaldo. Del mismo modo, contar cero documentos antes de restaurar no impide que otro proceso escriba inmediatamente después.

Corrección propuesta: antes de abrir escrituras en la Etapa 3, definir una ventana de mantenimiento que cierre y drene escritores durante respaldo, restauración y ensayo, o implementar lecturas con un instante consistente. Para una persona sola, la ventana de mantenimiento parece suficiente. Debe cubrir también otros scripts administrativos.

El ensayo destructivo debería exigir una confirmación del proyecto y quedar limitado a una base desechable.

### 5. [P2] Una variable de emulador puede producir un falso respaldo de producción

Ubicación: [comun.ts:24](/C:/Users/Paul%20Ayala/Desktop/gtamap/sitio/scripts/comun.ts:24).

Si el proceso hereda `FIRESTORE_EMULATOR_HOST`, el Admin SDK se conecta al emulador. Los scripts siguen utilizando `llave.project_id` para nombrar y anunciar el respaldo: podrían generar un archivo llamado `leonidario-prod-…json` sin haber leído producción.

Firebase documenta que esa variable cambia automáticamente el destino del Admin SDK. Fuente: [conexión al emulador](https://firebase.google.com/docs/emulator-suite/connect_firestore#admin_sdks).

Corrección propuesta: rechazar variables de emulador en los comandos administrativos reales, especialmente con `--prod`. Si se necesita un modo de emulación, hacerlo explícito y reflejarlo en el archivo y en la salida. Comprobar también `FIREBASE_AUTH_EMULATOR_HOST` para evitar mezclar Auth emulado con Firestore real.

### 6. [P2] Faltan dos pruebas relevantes de permisos y primer moderador

Ubicación: [cerradas.test.ts:39](/C:/Users/Paul%20Ayala/Desktop/gtamap/sitio/pruebas/emulador/cerradas.test.ts:39) y [respaldo.test.ts:47](/C:/Users/Paul%20Ayala/Desktop/gtamap/sitio/pruebas/emulador/respaldo.test.ts:47).

La prueba de cliente moderador coloca el rol en un custom claim. D-09 lo guarda en `usuarios/{uid}`. Si alguien añadiera una excepción en las reglas basada en ese documento, la prueba podría seguir pasando porque nunca crea un moderador con la representación real.

La prueba del primer moderador ejecuta dos altas sucesivas. No cubre dos invocaciones simultáneas ni comprueba que el intento rechazado no deje auditorías adicionales.

Corrección propuesta:

- Sembrar `usuarios/mod` con el rol real y comprobar que ese cliente tampoco puede acceder.
- Ejecutar dos altas concurrentes para cuentas distintas y exigir exactamente un moderador y una auditoría.
- Comprobar que la fecha de auditoría existe y que el documento del usuario conserva sus campos anteriores.

No afirmo que exista una carrera en la implementación: la consulta y las dos escrituras están dentro de una transacción, y Firestore garantiza aislamiento serializable. Falta la prueba de regresión. Fuente: [aislamiento de transacciones](https://firebase.google.com/docs/firestore/transaction-data-contention).

### 7. [P2] La versión de Node queda abierta en Vercel

Ubicación: [package.json:6](/C:/Users/Paul%20Ayala/Desktop/gtamap/sitio/package.json:6).

La CI utiliza Node 24 mediante `.nvmrc`, pero `engines.node: ">=22.23.4"` admite otros mayores. Vercel utiliza `engines` para seleccionar la versión; un rango abierto puede cambiar el mayor sin modificar el repositorio. Fuente: [selección de Node en Vercel](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).

Corrección propuesta: declarar `24.x` en `engines` y mantener `.nvmrc` y Vercel en ese mismo mayor. No hace falta fijar el parche de producción: Vercel aplica esas actualizaciones automáticamente.

### 8. D-10 sigue pendiente y bloquea cerrar la Etapa 1

Ubicación: [credencial.ts:20](/C:/Users/Paul%20Ayala/Desktop/gtamap/sitio/src/lib/credencial.ts:20) y [PLAN.md:82](/C:/Users/Paul%20Ayala/Desktop/gtamap/PLAN.md:82).

La guarda rechaza un `project_id` incompatible con el entorno. Eso está bien, pero no demuestra la prueba completa acordada: permisos efectivos, lectura y escritura, verificación de tokens, revocación y renovación de credenciales.

Además, ninguna página del sitio importa todavía esa guarda ni inicializa el Admin SDK. La preview actual no ejercita esa integración. Tampoco pude comprobar desde el diff el alcance de las variables de Vercel ni los permisos IAM.

Corrección propuesta: mantener D-10 pendiente hasta ejecutar su prueba en un despliegue, comprobar que las credenciales de desarrollo carecen de acceso a producción y registrar la elección entre OIDC y llave JSON. Esto permite integrar una base intermedia una vez corregidos los bloqueantes, pero no declarar terminada la Etapa 1.

## Bien

- [firestore.rules:7](/C:/Users/Paul%20Ayala/Desktop/gtamap/sitio/firestore.rules:7): la regla recursiva niega todo acceso del cliente; no encontré una excepción que permita leer o escribir.
- [moderador.ts:11](/C:/Users/Paul%20Ayala/Desktop/gtamap/sitio/src/lib/moderador.ts:11): comprobar moderadores, asignar el rol y crear la auditoría forman una sola transacción; se conserva el resto del usuario mediante `merge`.
- [respaldo.ts:68](/C:/Users/Paul%20Ayala/Desktop/gtamap/sitio/src/lib/respaldo.ts:68): el recorrido contempla subcolecciones bajo documentos inexistentes y tiene una prueba específica.
- [restaurar.ts:14](/C:/Users/Paul%20Ayala/Desktop/gtamap/sitio/scripts/restaurar.ts:14): restaurar sobre una base ocupada exige una opción explícita y el comportamiento queda documentado.
- [ci.yml:12](/C:/Users/Paul%20Ayala/Desktop/gtamap/.github/workflows/ci.yml:12): permisos de lectura, instalación con lockfile y comprobaciones de formato, lint, tipos, pruebas, reglas y build; no necesita credenciales reales.
- [astro.config.mjs:12](/C:/Users/Paul%20Ayala/Desktop/gtamap/sitio/astro.config.mjs:12): ISR tiene expiración explícita y excluye `/api/`, coherente con la prueba de publicación anterior.
- Las dependencias directas están fijadas. No encontré llaves ni respaldos versionados en el diff; `.env` y `respaldos/` están ignorados.