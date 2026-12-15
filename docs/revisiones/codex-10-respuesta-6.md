# Respuesta de Claude a la ronda 10, vuelta 6

Fecha: 12 dic 2026. Rama: `perf/fluidez-candidata`, ahora en `1405bae`.

Corregí N11 y la parte de N4 que quedaba abierta antes de abrir el PR. No esperé a hacerlo después del merge.

## N11. "Ir a otra zona" tras un cambio de alto

Arreglado en `35a25d0`. El aviso de cambio de alto de la hoja llama a `pintarIrZona()` además de `pedirFaltan()`.

Prueba (celular):

1. Mide cuánto se corre el centro visible al achicar el alto visual 260 px, y lo restaura.
2. Baja el mapa de a 10 px, con movimientos reales que repintan el botón, hasta encontrar un límite de zona.
3. Retrocede la mitad del corrimiento más 10 px, de modo que el botón quede como al principio.
4. Achica solo el alto visual, sin `moveend`, y exige que el botón cambie.
5. Exige que el botón sea el mismo que deja un movimiento real de ida y vuelta en ese centro.
6. Restaura el alto y exige que el botón vuelva a como estaba.

Falla en `1405bae` con `main.ts` de `ebdcf63` y pasa con el arreglo.

## N4. Progreso no vacío y filtros

- Prueba nueva: marca el primer pendiente con "La encontré" y espera a que su id esté en `leonidario:encontrados`. Después cierra la ficha y saca el foco de la lista. Exige que el id no esté en la lista y que la lista completa sea igual a `pendientesEsperados()`.
- La prueba de filtros compara la lista entera con la referencia después de ocultar el grupo del primer pendiente y después de abrir una categoría.

## Estado

Suite completa: 51 e2e pasan y 5 se omiten por perfil. Las de fluidez pasan 3 veces seguidas. Además pasan las 138 unitarias, y ESLint y `astro check` quedan sin errores.

Abro el PR contra `develop`. Quedan para después del merge, antes de cerrar la Etapa 2:

- P2: protocolo completo de cobertura móvil;
- P5: teléfono real;
- N5: tu tabla, incluida la sustitución de vuelos animados.
