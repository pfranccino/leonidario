// What to do at each stop of a guide, in each language. Written by us from the notes of the points, which the page
// credits; a stop without its text fails the build.
import type { Locale } from '../i18n/locale';

export interface GuideTexts {
  title: string;
  description: string;
  heading: string;
  /** One paragraph each. */
  introduction: readonly string[];
  /** What to do at each stop, by point id. */
  steps: Readonly<Record<string, string>>;
  ending: string;
}

export const GUIDE_TEXTS: Readonly<Record<string, Record<Locale, GuideTexts>>> = {
  'vice-city-portal': {
    es: {
      title: 'Portal a la Vice City de 2002 en GTA 6: los 14 pasos',
      description:
        'Cómo abrir el portal al Malibu Club de 2002 en GTA 6: la torre de radio, las 12 subestaciones en orden con el botón de cada una, y el reactor.',
      heading: 'Portal a la Vice City de 2002',
      introduction: [
        'En GTA 6 hay un portal que te lleva al Malibu Club como se veía en Vice City. Se abre desde una torre de radio, 12 subestaciones eléctricas y un reactor.',
        'Sigue este orden. Las letras de las subestaciones forman la frase “Life is passing me by”. Si te equivocas de botón, puede que tengas que partir de nuevo desde la primera.',
      ],
      steps: {
        'vice-city-portal-001':
          'En Key Lento. Sube por la torre de radio hasta la sala cerca de la cima, la de los carteles de LPL y JoySystem. Enciende la caja de energía y presiona el botón junto a la TV hasta que se prenda el letrero de neón de Malibu.',
        'vice-city-portal-002': 'En el centro de Vice City, debajo del cruce del viaducto. Presiona el botón D.',
        'vice-city-portal-003':
          'En Balsero, junto a la gasolinera Ron, cerca del límite con el condado South Kelly. Presiona el botón D.',
        'vice-city-portal-004':
          'En Key Lento, justo al norte de la tienda de buceo. Hay que forzar la entrada y suena una alarma, así que apúrate. Presiona el botón que tiene un punto.',
        'vice-city-portal-005': 'En el lado norte de Penmarch Isle, en un edificio pequeño. Presiona el botón A.',
        'vice-city-portal-006':
          'En Crosstown, al noreste de Tyrone. Usa las palancas de la pared de afuera, no el panel de adentro. Jala la que tiene un punto. Aquí también suena una alarma.',
        'vice-city-portal-007':
          'En Port Gellhorn, dos cuadras al norte del taller de Moses. Jala la palanca A, afuera.',
        'vice-city-portal-008':
          'En el borde este de Hamlet, detrás de la tienda de armas Big Shots. El tablero está en el edificio pequeño al este de la subestación. Presiona A.',
        'vice-city-portal-009':
          'En la planta de tratamiento de agua de Gloriana Key, en el edificio eléctrico pequeño del lado sureste. Puedes atravesar la valla en auto. Presiona A y vete antes de que llegue la policía.',
        'vice-city-portal-010':
          'Al oeste de Hamlet, al norte de Boone Speedway. Las palancas están en la parte de atrás. Jala la que tiene un punto.',
        'vice-city-portal-011': 'Afuera de Gellhorn Raceway, al noroeste de Whisler Motorsport. Jala la palanca W.',
        'vice-city-portal-012':
          'En el borde sur de Hamlet, al oeste de la tienda de segunda mano y la casa de empeño. Jala la palanca D, afuera.',
        'vice-city-portal-013':
          'En el norte del condado de Mariana, al sur de Breakwater Quarry. Jala la palanca W, debajo de la Y. Después te escribe un número desconocido: “U-235 REACTOR2 19-06”. Si el mensaje no llega, te saltaste un paso.',
        'vice-city-portal-014':
          'En la central eléctrica al este de Hamlet, con Jason y entre las 19:00 y las 06:00. Entra por el helipuerto o por encima de la valla de atrás. Busca las chispas y jala la palanca a la izquierda de la puerta grande.',
      },
      ending: 'Vuelves del Malibu Club con la camisa de Tommy Vercetti y su moto.',
    },
    en: {
      title: 'Portal to 2002 Vice City in GTA 6: all 14 steps',
      description:
        'How to open the portal to the 2002 Malibu Club in GTA 6: the radio tower, the 12 substations in order with the button for each one, and the reactor.',
      heading: 'Portal to 2002 Vice City',
      introduction: [
        'GTA 6 has a portal that takes you to the Malibu Club as it looked in Vice City. You open it from a radio tower, 12 electrical substations and a reactor.',
        'Follow this order. The letters on the substations spell “Life is passing me by”. If you press the wrong button, you may have to start again from the first one.',
      ],
      steps: {
        'vice-city-portal-001':
          'In Key Lento. Climb the radio tower to the room near the top, the one with the LPL and JoySystem posters. Switch the power box on, then press the button next to the TV until the neon Malibu sign lights up.',
        'vice-city-portal-002': 'In Downtown Vice City, under the overpass junction. Press button D.',
        'vice-city-portal-003': 'In Balsero, by the Ron gas station near the South Kelly County line. Press button D.',
        'vice-city-portal-004':
          'In Key Lento, just north of the scuba shop. You have to break in and it sets off an alarm, so be quick. Press the button with a dot.',
        'vice-city-portal-005': 'On the north side of Penmarch Isle, in a small building. Press button A.',
        'vice-city-portal-006':
          'In Crosstown, northeast of Tyrone. Use the levers on the outside wall, not the panel inside. Pull the one with a dot. This one sets off an alarm too.',
        'vice-city-portal-007': 'In Port Gellhorn, two blocks north of Moses’ workshop. Pull lever A, outside.',
        'vice-city-portal-008':
          'On the east edge of Hamlet, behind the Big Shots gun store. The switchboard is in the small building east of the substation. Press A.',
        'vice-city-portal-009':
          'At the Gloriana Key water treatment plant, in the small electrical building on the southeast side. You can drive through the fence. Press A and leave before the police arrive.',
        'vice-city-portal-010':
          'West of Hamlet, north of Boone Speedway. The levers are at the back. Pull the one with a dot.',
        'vice-city-portal-011': 'Outside Gellhorn Raceway, northwest of Whisler Motorsport. Pull lever W.',
        'vice-city-portal-012':
          'On the south edge of Hamlet, west of the thrift store and the pawn shop. Pull lever D, outside.',
        'vice-city-portal-013':
          'In north Mariana County, south of Breakwater Quarry. Pull lever W, under the Y. An unknown number then texts you: “U-235 REACTOR2 19-06”. If the text does not arrive, you missed a step.',
        'vice-city-portal-014':
          'At the power station east of Hamlet, as Jason and between 19:00 and 06:00. Get in by the helipad or over the fence at the back. Look for the sparks and pull the lever left of the big door.',
      },
      ending: 'You come back from the Malibu Club with Tommy Vercetti’s shirt and his motorcycle.',
    },
  },
};
