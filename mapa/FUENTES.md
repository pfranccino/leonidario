# Registro de fuentes del mapa

Qué archivos produjeron el mapa base y los datos del prototipo, con su huella SHA-256, para poder reconstruir exactamente lo aprobado. Si un archivo cambia, se agrega una fila nueva con fecha; las anteriores no se borran. Registrado el 5 dic 2026.

## Mapa base (D-02)

Decidido el 5 dic 2026: el póster oficial de Rockstar es el mapa base de la v1, con el riesgo conocido de tener que retirarlo (revisión Codex 02).

| Archivo | Origen | Tamaño | SHA-256 |
|---|---|---|---|
| `fuentes/imprimible/Leonida_Map_Poster_Printable.jpg` | descarga "Printable" del mapa de Leonida, rockstargames.com/VI/media | 5775 x 7900 px, CMYK, 46.690.654 bytes | `7ef9038e6e5ba00d7186dd96bf94d725e139d01d2f3469635ec2c2d8954ceaa2` |
| `fuentes/imprimible/Leonida_Map_Poster_Printable_sRGB.jpg` | El anterior pasado a sRGB con su perfil GRACoL 2013 (Pillow ImageCms) | 5775 x 7900 px, RGB, 17.249.410 bytes | `4c0479e459466cf080a2b425ebf5d7d087b5b20fbd9a99ed450b957b59b28435` |
| `fuentes/Leonida_Map_Poster.jpg` | Versión web del mismo póster; ya no se usa para las teselas | 2805 x 3840 px, RGB, 2.211.062 bytes | `689554e17d8ce324f8d7c1bf213355c668ed990dbca113864694af07f3b4cc2d` |

Teselas del prototipo (`diseno/prototipo/teselas/v1/`, 838 archivos JPEG, zoom 0 a 4): `diseno/herramientas/teselar-poster.ps1` con `-Origen fuentes/imprimible/Leonida_Map_Poster_Printable_sRGB.jpg` y calidad 86. Publicadas el 5 dic 2026 en `https://leonidario-teselas.paul-ayala023.workers.dev/{z}/{x}/{y}.jpg` (Cloudflare, archivos estáticos de Workers).

- **Recorte del marco:** x 205 a 5570, y 204 a 7695, del original de 5775 x 7900.
- **Referencia del zoom 3:** 2611 x 3647 px. Cada zoom z mide eso por 2^(z-3).
- **Relleno de los bordes:** color del mar del póster.

## Calibración

| Archivo | Qué es | SHA-256 |
|---|---|---|
| `calibracion_ogm.json` | Unidades de Open GTA 6 Map al póster: escala y desplazamiento por eje (IoU 0,7843), de `diseno/herramientas/calibrar_ogm.py` | `efded2055be5b0be087d91fcb9a3aad77c524692535a2eb8194c0e813f79f5ef` |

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

Descartadas pero guardadas como referencia: `duanhesen__gta6-leonida-map-data`, `MussadiqKhan10__gta6-map-data` y `crlsmartnruiz__gta6-data` (motivos en `docs/fuentes-de-datos.md`).

## Evaluaciones

- `evaluacion/comparacion-completo.png` y `evaluacion/comparacion-vice-city.png` comparan el póster con las teselas de día y de noche de Open GTA 6 Map.
- Esas teselas se descartaron. Su script `scripts/tiles/ingame.ts` las saca del mapa del juego recoloreado, así que tienen el mismo problema de arte que el póster.
