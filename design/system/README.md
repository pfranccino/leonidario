# Sistema de diseño de Leonidario

Un álbum de láminas en CSS: huecos por llenar, láminas pegadas y un color por sección. Sirve para cualquier cosa que se coleccione o se complete. No tiene dependencias ni necesita compilarse.

Para verlo, descarga esta carpeta y abre [`example.html`](example.html) en el navegador.

## Usarlo en tu proyecto

1. Copia `fonts/`, `fonts.css`, `tokens.css` y `components.css`.
2. Enlázalos en ese orden:

   ```html
   <link rel="stylesheet" href="fonts.css" />
   <link rel="stylesheet" href="tokens.css" />
   <link rel="stylesheet" href="components.css" />
   ```

3. Pon la tipografía y el fondo en tu página, porque los componentes no tocan `body`:

   ```css
   body {
     margin: 0;
     background: var(--papel);
     color: var(--tinta);
     font: 400 16px/1.5 var(--f-texto);
   }
   ```

`components.css` sí aplica cuatro reglas a toda la página: `box-sizing: border-box`, botones que heredan tipografía y color, un contorno de foco visible y el corte de animaciones cuando la persona pide movimiento reducido. Si solo quieres los colores y las medidas, basta con `tokens.css`.

## Una lámina

```html
<div class="casillero" data-zona="ambrosia">
  <div class="lamina es-pegada" style="--giro: 1.6deg">
    <span class="lamina-num">07</span>
    <svg class="glifo" viewBox="0 0 512 512" aria-hidden="true">…</svg>
    <span class="lamina-nombre">Tesoros</span>
  </div>
</div>
```

| Clase | Significa |
|---|---|
| `lamina` | Te falta: hueco gris con borde discontinuo |
| `lamina es-pegada` | La tienes: color de la zona, margen blanco y sombra. `--giro` la inclina |
| `lamina es-pegada pegando` | Agrega la animación de pegar. Ponla al marcar |
| `lamina es-lugar` | Ayuda a ubicarse, pero no se colecciona |
| `lamina es-tapada` | Boca abajo, para esconder un spoiler |
| `lamina lamina--mini` | La versión de 26 × 32 px para un mapa |

El resto de los componentes, con su HTML, está en `example.html`.

## Color y tema

El atributo `data-zona` en un contenedor cambia el color de todo lo que tiene dentro. Para usar tus propias secciones, agrega un color y su versión para texto:

```css
[data-zona='mi-seccion'] {
  --z: #8a3b12;
  --zt: #8a3b12;
}
:root[data-tema='oscuro'] [data-zona='mi-seccion'] {
  --zt: #f0a27c;
}
```

`--z` siempre lleva texto blanco encima, así que comprueba que el contraste llegue a 4,5. `--zt` es para escribir con ese color sobre el papel.

El tema oscuro se activa con `<html data-tema="oscuro">`. No sigue solo la preferencia del sistema: eso lo decide tu página.

## Reglas que lo sostienen

- Hay un solo acento a la vez, el de la sección abierta. En un mapa cada pin sí lleva el color de su zona.
- El borde discontinuo significa "aquí falta algo". Botones y avisos llevan borde sólido.
- La sombra de lámina se gana al pegar. Un hueco no la lleva.
- La condensada nombra y cuenta. Los párrafos van en Sofia Sans.
- Todo lo que se toca mide al menos 44 px.

El motivo de cada una está en [`DESIGN.md`](../../DESIGN.md), que además trae los tokens en su encabezado, en un formato que otras herramientas pueden leer.

## Licencia y créditos

| Qué | Licencia |
|---|---|
| CSS y `example.html` | [MIT](../../LICENSE) |
| Esta guía y `DESIGN.md` | [CC BY 4.0](../../LICENSE-DOCS.md) |
| Tipografías de `fonts/` | SIL Open Font License, con su texto en la misma carpeta |
| Glifos de `example.html` | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), de [game-icons.net](https://game-icons.net): Lorc y Delapouite |
| Íconos de interfaz de `example.html` | [MIT](../icons/ui/LICENSE), de Phosphor Icons |

Crédito sugerido: "Diseño basado en Leonidario, de pfranccino, https://github.com/pfranccino/leonidario".

El nombre Leonidario y su ícono, la "L" sobre una lámina, no son parte del sistema: usa los tuyos. Los nombres de las zonas vienen de GTA VI, marca de Take-Two Interactive; cámbialos por los de tu proyecto.

## Mantenerlo al día

Estos archivos son una copia parcial de `site/src/styles/viewer.css`. Si un valor cambia allá y no aquí, falla `site/tests/unit/design-system.test.ts` y dice qué línea hay que copiar.
