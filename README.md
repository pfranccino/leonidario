# Leonidario

Mapa interactivo de Leonida, el estado de GTA VI, en español neutro. Funciona como un álbum de láminas: cada zona es una página y vas pegando lo que encuentras. Está pensado para tenerlo en el celular mientras juegas en la consola. Sin publicidad.

**Creado por [pfranccino](https://github.com/pfranccino).** Pruébalo en **[leonidario.vercel.app](https://leonidario.vercel.app)**.

> Estado: prototipo (Etapa 0), publicado para probarlo. Este repositorio muestra el plan, cada decisión que se tomó con su motivo, las revisiones que intentaron refutarlas y el prototipo que salió de ellas.

## Qué hay aquí

| Archivo o carpeta | Qué es |
|---|---|
| [`PLAN.md`](PLAN.md) | El plan por etapas, de la definición al lanzamiento, con quién hace qué y los riesgos |
| [`docs/decisiones.md`](docs/decisiones.md) | El registro de decisiones (D-01 a D-21): cada una con su estado, su motivo y su historial |
| [`docs/revisiones/`](docs/revisiones/) | Las revisiones de Codex, que actuó como revisor escéptico de las decisiones |
| [`docs/revision-codex.md`](docs/revision-codex.md) | Las instrucciones que recibió Codex en cada ronda |
| [`docs/tareas.md`](docs/tareas.md) | Las tareas de cada etapa y quién las hace |
| [`docs/fuentes-de-datos.md`](docs/fuentes-de-datos.md) | De dónde salen los puntos del mapa, cómo se convierten y cómo repetir la importación |
| [`docs/mapa-base.md`](docs/mapa-base.md) | Cómo se eligió y se prepara el mapa base |
| [`PRODUCT.md`](PRODUCT.md) y [`DESIGN.md`](DESIGN.md) | El producto (para quién, qué resuelve) y el sistema de diseño, con el motivo de cada decisión visual |
| [`diseno/prototipo/`](diseno/prototipo/) | El prototipo: HTML, CSS y JavaScript sin compilar, con Leaflet |
| [`diseno/herramientas/`](diseno/herramientas/) | Scripts para importar los datos, calibrar coordenadas, generar íconos y cortar el póster en teselas |
| [`mapa/`](mapa/) | Registro de fuentes con sus huellas, la calibración y las copias de los datos abiertos |

## Cómo se trabajó

Una persona decide y modera. Claude (Anthropic) escribió los documentos, el prototipo y las herramientas a partir de esas decisiones. Codex (OpenAI) revisó cada ronda buscando dónde fallaban. Cada objeción quedó anotada en la decisión que tocaba, junto a lo que se cambió o por qué se mantuvo.

## Ver el prototipo en tu computador

Necesitas Python 3.

```sh
cd diseno/prototipo
python -m http.server 5179
```

Abre http://127.0.0.1:5179/.

El mapa base es el póster oficial de Leonida, arte de Rockstar, y **no está en este repositorio** (D-02, D-05). Sus teselas están publicadas aparte, en Cloudflare, y el prototipo las carga desde ahí, así que no necesitas hacer nada más.

Si quieres generar tus propias teselas:

1. Baja la versión "Printable" del "Leonida Map & Cover Art Poster" desde [rockstargames.com/VI](https://www.rockstargames.com/VI/downloads) y guarda el JPG en `mapa/fuentes/imprimible/Leonida_Map_Poster_Printable.jpg`.
2. Pásalo a sRGB (requiere Pillow):
   ```sh
   python diseno/herramientas/poster_a_srgb.py mapa/fuentes/imprimible/Leonida_Map_Poster_Printable.jpg mapa/fuentes/imprimible/Leonida_Map_Poster_Printable_sRGB.jpg
   ```
3. Córtalo en teselas (PowerShell 7 en Windows):
   ```sh
   pwsh diseno/herramientas/teselar-poster.ps1 -Origen mapa/fuentes/imprimible/Leonida_Map_Poster_Printable_sRGB.jpg
   ```
   Quedan en `diseno/prototipo/teselas/v1/`, que Git ignora. Las huellas del póster usado están en [`mapa/FUENTES.md`](mapa/FUENTES.md).

Para que el prototipo use esas teselas en vez de las de Cloudflare, cambia `URL_TESELAS` en `diseno/prototipo/app.js` por `teselas/v1/{z}/{x}/{y}.jpg`.

## Datos y créditos

Los 9.471 puntos vienen de proyectos abiertos de la comunidad. Ajustamos sus posiciones al mapa, tradujimos las categorías, unimos los repetidos y marcamos lo que menciona misiones para ocultarlo por defecto.

| Fuente | Autor | Licencia |
|---|---|---|
| [Open GTA 6 Map](https://github.com/fbritoferreira/gta6) | fbritoferreira y colaboradores | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [GTA VI Landmarks Data](https://map.gtadb.org) | gtadb.org y colaboradores | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Leonida Secrets](https://github.com/ruchira-edirisinghe/leonida-secrets) | Ruchira Edirisinghe | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [gta6map](https://github.com/gta6map/gta6map.github.io) | colaboradores de gta6map.github.io | Dominio público |

Qué se tomó de cada una y qué se cambió está en [`docs/fuentes-de-datos.md`](docs/fuentes-de-datos.md). Las copias de esas fuentes, con sus licencias, están en [`mapa/fuentes/abiertas/`](mapa/fuentes/abiertas/), y el archivo combinado es [`diseno/prototipo/datos/leonida.json`](diseno/prototipo/datos/leonida.json). Esos datos mantienen la licencia de su fuente.

Además:

- **Glifos de categorías:** [game-icons.net](https://game-icons.net), de Lorc, Delapouite, John Colburn, Skoll y Andy Meneely, con licencia [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). El registro de cada glifo está en [`diseno/prototipo/iconos/game-icons/CREDITOS.md`](diseno/prototipo/iconos/game-icons/CREDITOS.md).
- **Íconos de la interfaz:** [Phosphor Icons](https://phosphoricons.com), con licencia MIT ([`diseno/prototipo/iconos/ui/LICENSE`](diseno/prototipo/iconos/ui/LICENSE)).
- **Librerías:** [Leaflet](https://leafletjs.com) (BSD 2-Clause) y [Leaflet.markercluster](https://github.com/Leaflet/Leaflet.markercluster) (MIT), cargadas desde unpkg.
- **Tipografías:** Sofia Sans y Sofia Sans Extra Condensed, con licencia SIL Open Font License, cargadas desde Google Fonts.

## Licencia

- **Código:** [MIT](LICENSE).
- **Documentación y diseño:** [CC BY 4.0](LICENSE-DOCS.md). Puedes reutilizarlos dando crédito a pfranccino.
- **Datos, íconos y librerías de terceros:** su propia licencia, indicada arriba.

## Aviso

Leonidario es un sitio de fans no oficial, sin relación con Rockstar Games ni Take-Two Interactive. Grand Theft Auto, Leonida y los nombres relacionados son marcas de Take-Two Interactive. El arte del mapa y las capturas del juego pertenecen a sus dueños y no forman parte de este repositorio.
