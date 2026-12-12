# Movies API

API REST construida con NestJS para registrar usuarios, autenticar mediante JWT y consultar y administrar un catálogo de películas. El catálogo combina registros manuales con películas sincronizadas desde [SWAPI](https://www.swapi.tech/). 

## Contenido

- [Capacidades](#capacidades)
- [Arquitectura](#arquitectura)
- [Decisiones de diseño](#decisiones-de-diseño)
- [Requisitos](#requisitos)
- [Desarrollo local](#desarrollo-local)
- [Migraciones y administrador inicial](#migraciones-y-administrador-inicial)
- [API y permisos](#api-y-permisos)
- [Sincronización con SWAPI](#sincronización-con-swapi)
- [Configuración](#configuración)
- [Pruebas](#pruebas)
- [Despliegue en Render Free](#despliegue-en-render-free)

## Capacidades

- Registro público de usuarios `regular` e inicio de sesión con access tokens JWT.
- Listado paginado de películas, consulta de detalle y operaciones administrativas.
- Sincronización del catálogo con SWAPI al arrancar, cada 30 minutos mientras la instancia está activa y a pedido de un administrador.
- Validación de entradas, respuestas de error uniformes y límites de solicitudes.
- Documentación OpenAPI disponible en `/docs` y `/docs-json`.

## Arquitectura

La aplicación es un monolito modular NestJS. `src/main.ts` configura los componentes globales y escucha en `PORT`; `src/app.module.ts` registra configuración, autenticación, autorización, TypeORM, scheduler y módulos de funcionalidad.

| Módulo | Responsabilidad |
|---|---|
| `auth` | Registro y login, hash/verificación de contraseñas y emisión de JWT. |
| `users` | Persistencia de usuarios, roles, borrado lógico y seed del administrador. |
| `movies` | Endpoints y políticas de acceso, reglas del catálogo, cliente SWAPI y sincronización programada. |
| `rate-limit` | Límites globales y límites separados para registro y login; identificación de IP cliente. |
| `errors` | Conversión de errores de validación y excepciones a respuestas con códigos estables. |
| `database` | DataSource de TypeORM y migraciones PostgreSQL. |

Flujo de una solicitud protegida: el proveedor Bearer valida el JWT y vuelve a cargar el usuario para obtener su rol actual; la política de autorización evalúa la capacidad requerida; los esquemas Zod validan parámetros y cuerpos; el servicio aplica las reglas y consulta PostgreSQL. El filtro global convierte errores a la forma HTTP pública.

## Decisiones de diseño

- **Roles simples:** el registro público siempre asigna `regular`; se seedea un `admin` mediante el seed. No se acepta un rol enviado por el cliente.
- **Contraseñas y autenticación:** se almacena un hash, nunca la contraseña en claro. El login usa el mismo error para email inexistente y contraseña incorrecta. Los tokens duran 15 minutos por defecto y no hay refresh tokens.
- **Permisos explícitos:** ambos roles pueden listar películas; solo `regular` puede consultar detalles; solo `admin` puede crear, actualizar, borrar y sincronizar.
- **Origen de películas:** cada registro tiene origen `manual` o `swapi`. Los registros SWAPI se identifican por `externalId` y se insertan/actualizan de manera idempotente. El índice único evita duplicar IDs externos; la sincronización no elimina películas ausentes del proveedor.
- **Paginación por cursor:** el listado ordena por UUID ascendente, con límite predeterminado de 20 (máximo 100). `nextCursor` es el ID de la última película de la página cuando hay más resultados; es `null` al final. La paginación por cursor es la decesión correcta en este caso ya que puede cambiar el catalogo mientras se consultan datos. Con paginación por número, una película nueva al principio puede desplazar los resultados y hacer que algunas aparezcan repetidas o se salten. El cursor evita ese desplazamiento porque la consulta continúa desde el último elemento visto. 
El tradeoff es que no podemos saltar a una pagina específica.
- **Errores estables:** las respuestas de error incluyen `statusCode` y `errorCode`; los detalles inesperados del servidor se registran y no se exponen al cliente.
- **Rate limit en memoria:** se agregó rate limiting a la app para evitar el abuso con restricciones mayores en endpoints publicos. 
- **PostgreSQL y migraciones:** `synchronize` de typeorm está deshabilitado; los cambios de esquema se controlan con migraciones versionadas.

## Requisitos

- Node.js `>=22.22.3` y npm.
- PostgreSQL accesible desde la aplicación.
- Acceso saliente por HTTPS a SWAPI para poblar/sincronizar el catálogo.

## Desarrollo local

```sh
npm install
Copy-Item .env.example .env
```
Editar el .env con las credenciales de PostgresSQL, un JWT de 32 bytes mínimo y la url de SWAPI. También setear las credenciales del superadmin a seedear.


```sh
npm run start:dev
```

La aplicación escucha en `http://localhost:3000` por defecto. Swagger está en `http://localhost:3000/docs`.

## Migraciones y administrador inicial

Con `.env` configurado y la base de datos creada:

```sh
npm run migration:run
```

El comando compila y aplica las migraciones pendientes; no se ejecutan automáticamente al iniciar el servidor.


## API y permisos


| Ruta | Acceso | Resultado principal |
|---|---|---|
| `GET /` | Público | Health check básico (`Hello World!`). |
| `POST /auth/sign-up` | Público | Crea una cuenta `regular` (201). |
| `POST /auth/login` | Público | Devuelve access token Bearer (200). |
| `GET /movies?limit=20&cursor=<uuid>` | Regular, Admin | Página del catálogo. |
| `GET /movies/:id` | Regular | Detalle de una película. |
| `POST /movies` | Admin | Crea película manual (201). |
| `PATCH /movies/:id` | Admin | Actualiza una película (200). |
| `DELETE /movies/:id` | Admin | Elimina una película (204). |
| `POST /admin/movies/sync` | Admin | Ejecuta sincronización manual (200). |

Las rutas protegidas reciben `Authorization: Bearer <token>`. Errores comunes: 400 para entradas inválidas, 401 para autenticación/credenciales, 403 para permisos insuficientes, 404 para películas inexistentes, 409 para email duplicado y 429 al exceder límites. Los errores internos devuelven `internal_error` sin detalles sensibles.

## Sincronización con SWAPI

`MovieSyncScheduler` hace un intento al arrancar la aplicación. El hook espera que termine antes de completar el inicializado de Nest y empezar a aceptar solicitudes. Si SWAPI falla, registra el error y permite que el servicio arranque con las películas ya guardadas; con una base vacía el catálogo seguirá vacío hasta una sincronización exitosa.

Mientras la app esté corriendo, se sincroniza en los minutos 00 y 30 de cada hora UTC (`0 */30 * * * *`).

El cliente recorre todas las páginas de `/films`, valida la respuesta y limita cada petición a 10 segundos. Los datos SWAPI actualizan la película asociada por `externalId`, así que ediciones locales de una película importada pueden sobrescribirse. Los registros manuales no se modifican. `syncedCount` informa cuántos elementos se procesaron, no cuántos cambiaron.

Un Admin puede disparar el mismo proceso con `POST /admin/movies/sync`. Responde 502 (`swapi_invalid_response`) si la respuesta del proveedor es inválida y 503 (`swapi_unavailable`) ante fallos de red, timeout o estado HTTP no exitoso.

`waitForCompletion` evita solapar turnos del cron en una instancia. 

## Búsqueda y filtros de películas

`GET /movies` permite combinar `title`, `director` y `source` con `limit` y `cursor`.
Título y director buscan coincidencias parciales sin distinguir mayúsculas; se
recortan espacios exteriores y se requieren entre 1 y 255 caracteres. `%`, `_` y
`\` se interpretan literalmente, no como comodines. `source` acepta exactamente
`manual` o `swapi`. Todos los filtros se combinan mediante AND; un director nulo
no coincide con un filtro de director. No hay búsqueda por relevancia ni
normalización de acentos.

Ejemplo: `/movies?title=hope&director=lucas&source=swapi&limit=10`.
El orden sigue siendo UUID ascendente. Para continuar, enviar los mismos filtros
y el `nextCursor` recibido como `cursor`. Sin coincidencias, la respuesta es
`{"items":[],"nextCursor":null}`. Los valores vacíos, repetidos o inválidos reciben
HTTP 400 con `validation_failed`. Regular y Admin pueden usar estos filtros.

## Configuración

| Variable | Requerida | Descripción |
|---|---:|---|
| `PORT` | No | Puerto HTTP; por defecto `3000`. Render proporciona este valor al servicio. |
| `DB_HOST` | Sí | Host PostgreSQL. |
| `DB_PORT` | Sí | Puerto TCP PostgreSQL (1–65535). |
| `DB_USERNAME` | Sí | Usuario PostgreSQL. |
| `DB_PASSWORD` | Sí | Contraseña PostgreSQL. |
| `DB_NAME` | Sí | Base PostgreSQL. |
| `JWT_SECRET` | Sí | Secreto de firma con al menos 32 bytes. |
| `JWT_ACCESS_TOKEN_TTL` | No | Duración del token, como `15m`, `1h` o `1d`; por defecto `15m`. |
| `SWAPI_BASE_URL` | Sí | URL absoluta HTTP(S) sin query ni fragmento; por defecto recomendado: `https://www.swapi.tech/api/v2`. |
| `INITIAL_ADMIN_EMAIL` | Solo seed | Email del administrador inicial. |
| `INITIAL_ADMIN_PASSWORD` | Solo seed | Contraseña del administrador inicial (mínimo 12 caracteres). |

Parte de estas variables está validada al iniciar: faltantes o formatos inválidos hacen fallar el arranque con un mensaje de configuración.

## Pruebas

```sh
npm test             # suite unitaria e integración rápida
npm run test:e2e     # contratos HTTP mediante Supertest
npm run test:cov     # cobertura V8
npm run build        # compilación de producción
npm run lint         # análisis estático
```

La suite HTTP configura autenticación, autorización, validación y filtro de errores, pero usa usuarios en memoria y simula el servicio de películas: no necesita PostgreSQL ni llama a SWAPI. Las pruebas unitarias cubren reglas de servicios, políticas, schemas, cliente SWAPI, errores, límites de solicitudes y scheduler. El e2e del rate limit prueba además las respuestas HTTP de esos límites.
