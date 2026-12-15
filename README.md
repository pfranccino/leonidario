# Leonidario

Mapa interactivo de Leonida, el estado de GTA VI, en español neutro. Funciona como un álbum de láminas: cada zona es una página y vas pegando lo que encuentras. Está pensado para tenerlo en el celular mientras juegas en la consola. Sin publicidad.

**Creado por [pfranccino](https://github.com/pfranccino).** Pruébalo en **[leonidario.app](https://leonidario.app)**.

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
| [`site/`](site/) | El sitio en Astro (TypeScript), publicado en leonidario.app; cómo correrlo está en [`site/README.md`](site/README.md) |
| [`design/icons/`](design/icons/) | Los SVG originales de los íconos (Phosphor y game-icons.net) |
| [`design/tools/`](design/tools/) | Scripts para importar los datos, calibrar coordenadas, generar íconos y cortar el póster en teselas |
| [`map/`](map/) | Registro de fuentes con sus huellas, la calibración y las copias de los datos abiertos |

## Cómo se trabajó

Una persona decide y modera. Claude (Anthropic) escribió los documentos, el prototipo y las herramientas a partir de esas decisiones. Codex (OpenAI) revisó cada ronda buscando dónde fallaban. Cada objeción quedó anotada en la decisión que tocaba, junto a lo que se cambió o por qué se mantuvo.

## Ver el sitio en tu computador

El prototipo en HTML sin compilar se borró el 14 dic 2026: el sitio en Astro lo reemplazó. Para correr el sitio, sigue [`site/README.md`](site/README.md).

El mapa base es arte de Rockstar y **no está en este repositorio** (D-02, D-05). Sus teselas están publicadas aparte, en Cloudflare, y el sitio las carga desde ahí, así que no necesitas hacer nada más.

Si quieres generar tus propias teselas:

1. Baja la versión "Printable" del "Leonida Map & Cover Art Poster" desde [rockstargames.com/VI](https://www.rockstargames.com/VI/downloads) y guarda el JPG en `map/fuentes/imprimible/Leonida_Map_Poster_Printable.jpg`.
2. Pásalo a sRGB (requiere Pillow):
   ```sh
   python design/tools/poster_to_srgb.py map/fuentes/imprimible/Leonida_Map_Poster_Printable.jpg map/fuentes/imprimible/Leonida_Map_Poster_Printable_sRGB.jpg
   ```
3. Córtalo en teselas (PowerShell 7 en Windows):
   ```sh
   pwsh design/tools/tile-poster.ps1 -SourcePath map/fuentes/imprimible/Leonida_Map_Poster_Printable_sRGB.jpg
   ```
   Quedan en `map/teselas-poster/v1/`, que Git ignora. Las huellas del póster usado están en [`map/FUENTES.md`](map/FUENTES.md).

## Datos y créditos

Los 9.471 puntos vienen de proyectos abiertos de la comunidad. Ajustamos sus posiciones al mapa, tradujimos las categorías, unimos los repetidos y marcamos lo que menciona misiones para ocultarlo por defecto.

| Fuente | Autor | Licencia |
|---|---|---|
| [Open GTA 6 Map](https://github.com/fbritoferreira/gta6) | fbritoferreira y colaboradores | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [GTA VI Landmarks Data](https://map.gtadb.org) | gtadb.org y colaboradores | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Leonida Secrets](https://github.com/ruchira-edirisinghe/leonida-secrets) | Ruchira Edirisinghe | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [gta6map](https://github.com/gta6map/gta6map.github.io) | colaboradores de gta6map.github.io | Dominio público |

Qué se tomó de cada una y qué se cambió está en [`docs/fuentes-de-datos.md`](docs/fuentes-de-datos.md). Las copias de esas fuentes, con sus licencias, están en [`map/fuentes/abiertas/`](map/fuentes/abiertas/), y el archivo combinado es [`site/src/data/leonida.json`](site/src/data/leonida.json). Esos datos mantienen la licencia de su fuente.

Además:

- **Glifos de categorías:** [game-icons.net](https://game-icons.net), de Lorc, Delapouite, John Colburn, Skoll y Andy Meneely, con licencia [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). El registro de cada glifo está en [`design/icons/game-icons/CREDITOS.md`](design/icons/game-icons/CREDITOS.md).
- **Íconos de la interfaz:** [Phosphor Icons](https://phosphoricons.com), con licencia MIT ([`design/icons/ui/LICENSE`](design/icons/ui/LICENSE)).
- **Librerías:** [Leaflet](https://leafletjs.com) (BSD 2-Clause) y [Leaflet.markercluster](https://github.com/Leaflet/Leaflet.markercluster) (MIT), cargadas desde unpkg.
- **Tipografías:** Sofia Sans y Sofia Sans Extra Condensed, con licencia SIL Open Font License, cargadas desde Google Fonts.

## Licencia

- **Código:** [MIT](LICENSE).
- **Documentación y diseño:** [CC BY 4.0](LICENSE-DOCS.md). Puedes reutilizarlos dando crédito a pfranccino.
- **Datos, íconos y librerías de terceros:** su propia licencia, indicada arriba.

## Aviso

Leonidario es un sitio de fans no oficial, sin relación con Rockstar Games ni Take-Two Interactive. Grand Theft Auto, Leonida y los nombres relacionados son marcas de Take-Two Interactive. El arte del mapa y las capturas del juego pertenecen a sus dueños y no forman parte de este repositorio.
