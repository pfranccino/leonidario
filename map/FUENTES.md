# Registro de fuentes del mapa

Qué archivos produjeron el mapa base y los datos del prototipo, con su huella SHA-256, para poder reconstruir exactamente lo aprobado. Si un archivo cambia, se agrega una fila nueva con fecha; las anteriores no se borran. Registrado el 5 dic 2026.

## Mapa base (D-02)

Decidido el 5 dic 2026: el póster oficial de Rockstar es el mapa base de la v1, con el riesgo conocido de tener que retirarlo (revisión Codex 02).

| Archivo | Origen | Tamaño | SHA-256 |
|---|---|---|---|
| `fuentes/imprimible/Leonida_Map_Poster_Printable.jpg` | descarga "Printable" del mapa de Leonida, rockstargames.com/VI/media | 5775 x 7900 px, CMYK, 46.690.654 bytes | `7ef9038e6e5ba00d7186dd96bf94d725e139d01d2f3469635ec2c2d8954ceaa2` |
| `fuentes/imprimible/Leonida_Map_Poster_Printable_sRGB.jpg` | El anterior pasado a sRGB con su perfil GRACoL 2013 (Pillow ImageCms) | 5775 x 7900 px, RGB, 17.249.410 bytes | `4c0479e459466cf080a2b425ebf5d7d087b5b20fbd9a99ed450b957b59b28435` |
| `fuentes/Leonida_Map_Poster.jpg` | Versión web del mismo póster; ya no se usa para las teselas | 2805 x 3840 px, RGB, 2.211.062 bytes | `689554e17d8ce324f8d7c1bf213355c668ed990dbca113864694af07f3b4cc2d` |

Teselas del prototipo (`diseno/prototipo/teselas/v1/`, 838 archivos JPEG, zoom 0 a 4): `design/tools/tile-poster.ps1` con `-Origen fuentes/imprimible/Leonida_Map_Poster_Printable_sRGB.jpg` y calidad 86. Publicadas el 5 dic 2026 en `https://leonidario-teselas.paul-ayala023.workers.dev/{z}/{x}/{y}.jpg` (Cloudflare, archivos estáticos de Workers).

- **Recorte del marco:** x 205 a 5570, y 204 a 7695, del original de 5775 x 7900.
- **Referencia del zoom 3:** 2611 x 3647 px. Cada zoom z mide eso por 2^(z-3).
- **Relleno de los bordes:** color del mar del póster.

### Teselas "day" de gtadb.org (8 dic 2026, D-23)

Desde el 8 dic 2026 el mapa base son las teselas "day" de gtadb.org: el mapa oficial de Rockstar cortado en teselas de 256 px, zoom 0 a 6 (2 px por metro en el 6). gtadb publica sus archivos con CC BY 4.0 (`LICENSE-DATA`, huella ``f57c3b2b463de67d2540b575a23c543719b11179ac332e2f78b7c3b2db0717ee``); el dibujo es de Rockstar. Copia con `git sparse-checkout` en `map/fuentes/gtadb/` (fuera del repositorio), commit `a361c4dc5552a7946f305715b2bea71b09895929` (8 dic 2026): 31.022 teselas, 162 MB. Las huellas SHA-256 de las 26.621 usadas quedan en `map/evaluacion/huellas-gtadb-day.txt`; huella de esa lista: `0c9ced4ee91bfcbfb1629496e1fb143e2eaf14c8de0fecda51dec262ae61107f`. Agrupadas con `design/tools/group_gtadb_tiles.py` en `map/teselas-gtadb/v4/` (1.674 imágenes, 44 MB) y publicadas en Cloudflare bajo `/v4/` (D-05). El 24 dic 2026 se agruparon de nuevo, de a 2 × 2, en `map/teselas-gtadb/v5/` (4.528 imágenes, 43 MB; 18.094 teselas de origen, sin las de mar liso; huellas en `map/evaluacion/huellas-gtadb-day-v5.txt`), y se publicaron bajo `/v5/`. Falta un respaldo de la copia fuera de esta PC (D-20).

### Teselas de Open GTA 6 Map (8 dic 2026)

Desde el 8 dic 2026 el prototipo local usa las teselas Day y Night de Open GTA 6 Map (CC BY 4.0), no el póster (D-02): `https://fbritoferreira.github.io/gta6/tiles/{day,night}/{z}/{z},{y},{x}.webp`, zoom 0 a 5, imágenes de 1024 px en huecos de 256, en unidades de Open GTA 6 Map (1024 por lado en el zoom 0). Copiadas el 8 dic 2026 con `design/tools/copy_ogm_tiles.py` a `map/teselas-ogm/` (fuera del repositorio): 12.412 archivos, 137,4 MB. Las huellas SHA-256 de cada una quedan en `map/evaluacion/huellas-teselas-ogm.txt`; la huella de esa lista es `f7305f94944862a144347479c5a5a9e5e64c07345d8c6e8e5a37f95c9fd628fb`. Publicadas en Cloudflare bajo `/v3/` (D-05) hasta el 24 dic 2026, cuando se retiraron para dar lugar a `/v5/`.

### Mapa propio (8 dic 2026, no publicado)

Prueba de un mapa dibujado por Leonidario con los vectores de Open GTA 6 Map (D-02), dejada para más adelante. Los tres primeros se bajaron ese día de `https://fbritoferreira.github.io/gta6/data/`. No se anotó el commit de origen: la huella identifica cada archivo.

| Archivo | Qué es | Tamaño | SHA-256 |
|---|---|---|---|
| `fuentes/abiertas/fbritoferreira__gta6/public__data__surface.json` | Aguas bajas, parques, zonas urbanas, pistas, edificios y arena | 1.456.800 bytes | `a714611448bd6ea802e64d3c1f6c594c2725dbc3d7329d51a5e6d4006d83d217` |
| `fuentes/abiertas/fbritoferreira__gta6/public__data__roads.json` | Calles, trazadas sobre el mapa del juego | 4.263.632 bytes | `40be19f585e52d21f1520d4df89474e2bbeed4449482d888c5c34512ef581fa2` |
| `fuentes/abiertas/fbritoferreira__gta6/public__data__rails.json` | Vías de tren, trazadas sobre el póster | 104.196 bytes | `b6581b5ecf900727b4947e54c9e707b7d530a1d7e7fd8b266d9ecb89e5070660` |
| `fuentes/abiertas/fbritoferreira__gta6/public__data__land.json` | Tierra, trazada sobre el póster (el mismo archivo de la calibración) | 497.469 bytes | `d3dd45d38e220b12b2e3047be3b4abd23e59a70e86ba706f854c0736cb8495c3` |

Teselas `v2` (`map/teselas-propias/v2/`, WebP, zoom 0 a 6): `python design/tools/draw_own_map.py map/fuentes/abiertas/fbritoferreira__gta6 map/calibracion_ogm.json map/teselas-propias/v2`. Cada tesela ocupa 256 px y se guarda a 512. Las que son solo mar no se escriben (8.166 de 12.523 posibles, 43 MB). Usan el mismo marco y la misma calibración que los puntos.

## Calibración

| Archivo | Qué es | SHA-256 |
|---|---|---|
| `calibracion_ogm.json` | Unidades de Open GTA 6 Map al póster: escala y desplazamiento por eje (IoU 0,7843), de `design/tools/calibrate_ogm.py` | `efded2055be5b0be087d91fcb9a3aad77c524692535a2eb8194c0e813f79f5ef` |

Falta la tabla de controles con tolerancia que pide D-07: la revisión 02 la dejó pendiente.

## Datos abiertos

Bajados el 5 dic 2026 desde la rama `main` de cada repositorio (la API de GitHub no se consultó por commit; queda como mejora para D-18). Huella SHA-256, primeros 16 caracteres:

| Archivo en `fuentes/abiertas/` | SHA-256 (16) |
|---|---|
| `fbritoferreira__gta6/LICENSE` | `f259cfe08815613d` |
| `fbritoferreira__gta6/public__data__locations.json` | `0a39464adccd09b4` |
| `fbritoferreira__gta6/public__data__places.json` | `aeb79b2fd5f89cda` |
| `fbritoferreira__gta6/public__data__removed.json` | `95af52549b816f9c` |
| `fbritoferreira__gta6/public__data__categories.json` | `edde77e27eb61a0f` |
| `fbritoferreira__gta6/public__data__land.json` | `d3dd45d38e220b12` |
| `fbritoferreira__gta6/public__data__routes.json` | `f3176b49ad5719d4` |
| `fbritoferreira__gta6/public__data__labels.json` | `9e2ee3295d7c901e` |
| `fbritoferreira__gta6/public__data__districts.json` | `087020dd1f64b2c4` |
| `rolux__gtadb.org/LICENSE-DATA` | `036e4cbc37369bdc` |
| `rolux__gtadb.org/map__data__6__landmarks.json` | `7c43597876c36ff6` |
| `ruchira-edirisinghe__leonida-secrets/DATA-LICENSE.md` | `bdb37d25bd9b7de3` |
| `ruchira-edirisinghe__leonida-secrets/public__data__pins.json` | `9b8caba1e70da856` |
| `ruchira-edirisinghe__leonida-secrets/data__secrets.json` | `c3259d6cb9d4b8f9` |
| `gta6map__gta6map.github.io/readme.md` | `dedfbad080feafd2` |
| `gta6map__gta6map.github.io/data__landmarks.json` | `8dc3eacdbbf61c57` |

Copias nuevas bajadas el 21 dic 2026 desde la rama `main` (no se anotó el commit: la huella identifica cada archivo). La copia del 12 dic no quedó registrada aquí; está en el historial de git. Los archivos que no aparecen siguen iguales.

| Archivo en `fuentes/abiertas/` | SHA-256 (16) |
|---|---|
| `fbritoferreira__gta6/public__data__locations.json` | `3b474b6badb89757` |
| `fbritoferreira__gta6/public__data__places.json` | `70e5565ec7c271d5` |
| `fbritoferreira__gta6/public__data__removed.json` | `76fe5e063fae797e` |
| `fbritoferreira__gta6/public__data__categories.json` | `c2d3615d17f98ce6` |
| `rolux__gtadb.org/map__data__6__landmarks.json` | `5765ad8f494b78b2` |
| `ruchira-edirisinghe__leonida-secrets/public__data__pins.json` | `51e1be2d60e2d97f` |

Descartadas pero guardadas como referencia: `duanhesen__gta6-leonida-map-data`, `MussadiqKhan10__gta6-map-data` y `crlsmartnruiz__gta6-data` (motivos en `docs/fuentes-de-datos.md`).

## Evaluaciones

- `evaluacion/comparacion-completo.png` y `evaluacion/comparacion-vice-city.png` comparan el póster con las teselas de día y de noche de Open GTA 6 Map.
- Esas teselas se descartaron. Su script `scripts/tiles/ingame.ts` las saca del mapa del juego recoloreado, así que tienen el mismo problema de arte que el póster.
