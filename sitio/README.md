# Leonidario: sitio

Aplicación definitiva en Astro (D-01). Mientras se construye vive en el proyecto de Vercel `leonidario-sitio`; `leonidario.app` sigue sirviendo el prototipo hasta cerrar la Etapa 2.

Requisitos: Node 24 (`.nvmrc`; Astro pide 22.23.4 o más nuevo) y, para las pruebas con emulador, Java 21.

```
npm ci
cp .env.example .env.local      # y completar; .env.local no se sube
npm run dev
```

| Comando                                            | Qué hace                                                               |
| -------------------------------------------------- | ---------------------------------------------------------------------- |
| `npm run lint`, `npm run formato`, `npm run check` | ESLint, Prettier y tipos                                               |
| `npm test`                                         | Pruebas unitarias                                                      |
| `npm run test:reglas`                              | Reglas de Firestore, respaldo y primer moderador contra los emuladores |
| `npm run respaldar`                                | Exporta Firestore a `../respaldos/` (fuera de git)                     |
| `npm run restaurar -- --archivo <ruta>`            | Restaura un respaldo; se niega si la base tiene datos                  |
| `npm run ensayo-respaldo`                          | Respalda, vacía, restaura y compara, solo en `leonidario-dev`          |
| `npm run moderador -- --email <correo>`            | Crea el primer moderador; la cuenta tiene que haber iniciado sesión    |

Por defecto todo usa `leonidario-dev`, con la llave de `sitio-servidor` (D-10). Producción pide `--prod --confirmar leonidario-prod` y una llave temporal en `FIREBASE_SERVICE_ACCOUNT_PROD`, que se borra al terminar. Los scripts se niegan a correr si heredan variables del emulador. Con la aplicación abierta a escrituras, respaldar y restaurar se hace con las escrituras cerradas (D-20).
