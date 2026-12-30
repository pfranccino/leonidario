<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/imagenes/portada-oscuro.png">
  <img alt="Leonidario: el mapa de GTA VI como un álbum de láminas" src="docs/imagenes/portada-claro.png">
</picture>

Leonidario es un mapa interactivo de Leonida, el estado de GTA VI, en español y en inglés. Cada zona es una página del álbum y vas pegando lo que encuentras. Está pensado para tenerlo en el celular mientras juegas en la consola, y no tiene publicidad.

**[Abrir el mapa](https://leonidario.app)** · [Sistema de diseño](#sistema-de-diseño) · [Correrlo en tu computador](#correrlo-en-tu-computador) · [Cómo está ordenado](#cómo-está-ordenado) · [Créditos](#datos-y-créditos)

| Índice de una zona | Categoría abierta | Tema oscuro |
|---|---|---|
| <img alt="Página de Vice City con sus categorías y el avance de cada una" src="docs/imagenes/indice-de-zona.png" width="260"> | <img alt="Flamencos de cocaína en Vice City: láminas pegadas en color y huecos con borde discontinuo" src="docs/imagenes/categoria-abierta.png" width="260"> | <img alt="Cartas coleccionables de Ambrosia en tema oscuro" src="docs/imagenes/tema-oscuro.png" width="260"> |

El avance de las capturas es de ejemplo. El mapa no aparece porque su dibujo es de Rockstar y no se guarda en este repositorio.

## Qué puedes hacer

- Ver más de 13.000 puntos en seis zonas y buscarlos por nombre, categoría o barrio.
- Marcar lo que encontraste y ver qué te falta cerca. El avance se guarda en tu navegador y, si entras con Google, también en tu cuenta.
- Armar un recorrido con las láminas que te faltan y compartirlo con un enlace.
- Seguir guías paso a paso, como la del [portal a la Vice City de 2002](https://leonidario.app/portal).
- Jugar a [¿Dónde es?](https://leonidario.app/adivina): ves una foto y marcas el lugar en el mapa.
- Abrir el álbum sin conexión, con las partes del mapa que ya viste.

Lo que menciona misiones viene oculto. Tú decides si lo quieres ver.

## Sistema de diseño

El diseño del álbum se puede reutilizar. Está en [`design/system/`](design/system/), en CSS sin dependencias:

| Archivo | Qué trae |
|---|---|
| [`tokens.css`](design/system/tokens.css) | Colores, sombras, radios, tipografía y movimiento, en claro y en oscuro |
| [`components.css`](design/system/components.css) | Láminas, botones, pestañas, banda de zona, índice, campo, pines y pilas |
| [`fonts.css`](design/system/fonts.css) | Sofia Sans y Sofia Sans Extra Condensed, con sus archivos |
| [`example.html`](design/system/example.html) | Todo lo anterior en una página: descarga la carpeta y ábrela en el navegador |

La [guía de uso](design/system/README.md) explica cómo llevarlo a tu proyecto y qué crédito dar. El motivo de cada decisión visual está en [`DESIGN.md`](DESIGN.md).

## Correrlo en tu computador

Necesitas Node 24.

```sh
git clone https://github.com/pfranccino/leonidario.git
cd leonidario/site
npm ci
npm run dev
```

Con eso ves el mapa y el álbum. Las cuentas y el ranking del juego necesitan un proyecto de Firebase y las variables de `site/.env.example`. Las pruebas, los ambientes y el resto de los comandos están en [`site/README.md`](site/README.md).

Las imágenes del mapa se cargan desde Cloudflare, así que no hay que descargarlas.

## Cómo está ordenado

| Carpeta | Qué hay |
|---|---|
| [`site/`](site/) | El sitio, en Astro y TypeScript |
| [`design/system/`](design/system/) | El sistema de diseño para reutilizar |
| [`design/icons/`](design/icons/) | Los SVG originales de los íconos |
| [`design/tools/`](design/tools/) | Los scripts que importan los datos y preparan los íconos y el mapa |
| [`map/`](map/) | Las copias de los datos abiertos, su calibración y las correcciones propias |
| [`docs/`](docs/) | Las decisiones, las revisiones y las guías de trabajo |

Para entender por qué el proyecto es como es:

- [`PRODUCT.md`](PRODUCT.md): para quién es y qué resuelve.
- [`PLAN.md`](PLAN.md): las etapas y los riesgos.
- [`docs/decisiones.md`](docs/decisiones.md): cada decisión con su estado, su motivo y su historial.
- [`docs/fuentes-de-datos.md`](docs/fuentes-de-datos.md): de dónde salen los puntos y cómo repetir la importación.
- [`docs/mapa-base.md`](docs/mapa-base.md): cómo se prepara el mapa base.

### Cómo se trabajó

Una persona decide y modera. Claude (Anthropic) escribe los documentos, el código y las herramientas a partir de esas decisiones. Codex (OpenAI) revisa buscando dónde fallan. Sus objeciones están en [`docs/revisiones/`](docs/revisiones/), y cada decisión anota qué se cambió o por qué se mantuvo.

## Datos y créditos

Los puntos vienen de proyectos abiertos de la comunidad. Ajustamos sus posiciones al mapa, tradujimos las categorías, unimos los repetidos y marcamos lo que menciona misiones.

| Fuente | Autor | Licencia |
|---|---|---|
| [Open GTA 6 Map](https://github.com/fbritoferreira/gta6) | fbritoferreira y colaboradores | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [GTA VI Landmarks Data](https://map.gtadb.org) | gtadb.org y colaboradores | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Leonida Secrets](https://github.com/ruchira-edirisinghe/leonida-secrets) | Ruchira Edirisinghe | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [gta6map](https://github.com/gta6map/gta6map.github.io) | colaboradores de gta6map.github.io | Dominio público |

Las copias de esas fuentes, con sus licencias, están en [`map/fuentes/abiertas/`](map/fuentes/abiertas/), y el archivo combinado es [`site/src/data/leonida.json`](site/src/data/leonida.json).

- **Imágenes del mapa:** teselas de [gtadb.org](https://map.gtadb.org) (CC BY 4.0). El dibujo es el mapa oficial de Rockstar.
- **Glifos de categorías:** [game-icons.net](https://game-icons.net), de Lorc, Delapouite, John Colburn, Skoll y Andy Meneely ([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)). El registro de cada uno está en [`CREDITOS.md`](design/icons/game-icons/CREDITOS.md).
- **Íconos de la interfaz:** [Phosphor Icons](https://phosphoricons.com) ([MIT](design/icons/ui/LICENSE)).
- **Librerías del mapa:** [Leaflet](https://leafletjs.com) (BSD 2-Clause) y [Leaflet.markercluster](https://github.com/Leaflet/Leaflet.markercluster) (MIT).
- **Tipografías:** Sofia Sans y Sofia Sans Extra Condensed (SIL Open Font License).

## Licencia

| Qué | Licencia |
|---|---|
| Código, incluido el CSS del sistema de diseño | [MIT](LICENSE) |
| Documentación y diseño | [CC BY 4.0](LICENSE-DOCS.md), con crédito a pfranccino |
| Datos, íconos, tipografías y librerías de terceros | La de cada uno, indicada arriba |

## Aviso

Leonidario es un sitio de fans no oficial, sin relación con Rockstar Games ni Take-Two Interactive. Grand Theft Auto, Leonida y los nombres relacionados son marcas de Take-Two Interactive. El arte del mapa y las capturas del juego pertenecen a sus dueños y no forman parte de este repositorio.
