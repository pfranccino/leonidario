// Texts of the interface in Spanish, the main language (D-24). en.ts has the same keys: TypeScript fails the build if
// one is missing. Entries that carry numbers or names are functions; entries ending in Html are trusted markup written
// here, never data.
const numberFormat = new Intl.NumberFormat('es');
const number = (value: number): string => numberFormat.format(value);
const decimalFormat = new Intl.NumberFormat('es', { maximumFractionDigits: 1 });
const decimal = (value: number): string => decimalFormat.format(value);

export const es = {
  locale: 'es',
  number,

  pages: {
    homeTitle: 'Leonidario: mapa de GTA 6 en español para seguir tu avance',
    homeDescription:
      'Mapa interactivo de Leonida en GTA 6, en español. Marca lo que ya encontraste y mira lo que te falta en cada zona, pensado para el celular.',
    zoneTitle: (zoneName: string) => `Mapa de ${zoneName} en GTA 6, en español | Leonidario`,
    zoneDescription: (zoneName: string, stickerCount: number) =>
      `Mapa interactivo de ${zoneName} en GTA 6: ${number(stickerCount)} láminas por encontrar. Marca lo que ya tienes y mira lo que te falta cerca, en español.`,
    shareImageAlt: 'Leonidario, mapa de GTA 6 en español, junto a una vista del mapa de Vice City',
    javascriptRequired: 'Requiere JavaScript',
  },

  categoryPages: {
    title: (categoryName: string, count: number) =>
      `${categoryName} en GTA 6: mapa con ${number(count)} ${count === 1 ? 'ubicación' : 'ubicaciones'}`,
    description: (categoryName: string, count: number, collectible: boolean) =>
      `${categoryName} en GTA 6: ${number(count)} ubicaciones por zona, con enlace al mapa. ${
        collectible ? 'Marca lo que ya encontraste y mira lo que te falta.' : 'Mira cuál te queda más cerca.'
      }`,
    heading: (categoryName: string) => `${categoryName} en GTA 6`,
    summary: (count: number, zoneCount: number) =>
      `El mapa tiene ${number(count)} ubicaciones, en ${zoneCount === 1 ? 'una zona' : `${zoneCount} zonas`}.`,
    howToMark: 'Toca un nombre para verlo en el mapa y márcalo cuando lo encuentres.',
    howToOpen: 'Toca un nombre para verlo en el mapa.',
    openMap: 'Abrir el mapa',
    openZoneMap: (zoneName: string) => `Ver ${zoneName} en el mapa`,
    zonesLabel: 'Ir a una zona de la lista',
    dataNote: (date: string) =>
      `Datos del ${date}, de proyectos abiertos de la comunidad. Puede haber errores o faltar puntos.`,
    translatedNotes: 'Las notas están traducidas automáticamente del inglés.',
    missionsLeftOut: 'Los puntos que mencionan misiones no están en esta lista.',
    ultimateEdition: 'solo en la Ultimate Edition',
    unnamed: (count: number) =>
      count === 1
        ? 'Hay un punto más sin nombre en el mapa.'
        : `Hay ${number(count)} puntos más sin nombre en el mapa.`,
    moreFromGroup: (groupName: string) => `Más de ${groupName}`,
    allCategories: 'Todas las categorías',
    indexTitle: 'Categorías',
    indexPageTitle: 'Todo lo que hay en el mapa de GTA 6, por categoría',
    indexHeading: 'Qué hay en el mapa',
    indexDescription:
      'Coleccionables, actividades, robos y lugares de GTA 6 en listas por zona, con enlace a su ubicación en el mapa.',
    indexIntro: 'Cada lista tiene los puntos por zona, con notas de la comunidad y un enlace a su lugar en el mapa.',
  },

  guidePages: {
    followOnMap: 'Seguir los pasos en el mapa',
    share: 'Compartir la guía',
    linkCopied: 'Enlace copiado',
    linkCopyFailed: 'No se pudo copiar. Copia la dirección de esta página.',
    howToMark: 'En el mapa, cada parada lleva el número de su paso. Toca “La encontré” y te mostramos la siguiente.',
    stepsHeading: (count: number) => `Los ${count} pasos`,
    indexHeading: 'Guías paso a paso',
    stepCount: (count: number) => `${count} pasos`,
  },

  layout: {
    skipToAlbum: 'Ir a la página del álbum',
    homeLink: 'Leonidario, inicio',
    openSearch: 'Buscar en Leonida',
    switchToDark: 'Cambiar a modo oscuro',
    switchToLight: 'Cambiar a modo claro',
    signIn: 'Entrar con tu cuenta',
    languageMenu: 'Idioma',
    mapLabel: 'Mapa de Leonida. Usa las flechas para moverte y más o menos para acercar.',
    mapRoleDescription: 'mapa',
    mapLoading: 'Desplegando el mapa',
    openFullPage: 'Abrir la página completa',
    minimizePage: 'Minimizar la página',
    showPage: 'Mostrar la página',
    stuckLabel: 'pegadas',
    counterTotal: (total: number) => `de ${number(total)}`,
    zoneStickerCount: (total: number, zoneName: string) => `Hay ${number(total)} láminas en ${zoneName}.`,
    conflictsLabel: 'Láminas que cambiaron en otro dispositivo',
    missingNearbyTitle: 'Te faltan cerca',
    viewByCategory: 'Ver por categoría',
    zonesLabel: 'Zonas de Leonida',
    groupsLabel: 'Grupos visibles',
    zoneCategoriesHeading: 'Categorías de la zona',
    categoryLists: 'Listas de todas las categorías',
    footerDisclaimer:
      'Leonidario, creado por pfranccino, es un sitio de fans no oficial, sin relación con Rockstar Games ni Take-Two Interactive. Usa puntos de proyectos abiertos de la comunidad y el mapa oficial de Leonida de Rockstar Games; las atribuciones completas están en "fuentes y créditos", sobre el mapa.',
    searchTitle: 'Buscar en Leonida',
    closeSearch: 'Cerrar la búsqueda',
    searchFieldLabel: 'Nombre, categoría o zona',
    searchPlaceholder: 'Por ejemplo: Downtown, flamenco, Fleeca',
    accountTitle: 'Tu cuenta',
    close: 'Cerrar',
    aboutTitle: 'Fuentes y créditos',
    eraseProgress: 'Borrar mi progreso',
  },

  about: {
    progressStorage: 'Tu progreso se guarda en este navegador y, si entras con tu cuenta de Google, también en ella.',
    createdByHtml:
      'Creado por <a href="https://github.com/pfranccino">pfranccino</a>. El código, el plan y las decisiones están en <a href="https://github.com/pfranccino/leonidario">GitHub</a>.',
    pointsOriginHtml:
      'Los <span id="acerca-cuantos">0</span> puntos vienen de proyectos abiertos de la comunidad. Ajustamos sus posiciones al mapa, tradujimos las categorías y unimos los repetidos. Los nombres siguen como los escribieron sus autores. Sus notas vienen en inglés: las que ya tienen traducción automática muestran también el original.',
    sourcesHeading: 'Fuentes de los puntos',
    missionsHeading: 'Contenido de misiones',
    missionsHtml:
      '<span id="acerca-misiones">0</span> puntos mencionan misiones, capítulos o la historia en su nombre o en la nota de su fuente. Para no arruinarte nada, empiezan ocultos: los muestras con el interruptor "Misiones" de la página. Los marcamos buscando palabras como mission, chapter o story en los textos de las fuentes, así que alguno se nos puede escapar.',
    zonesNote: 'Las seis zonas son aproximadas: las trazamos a mano sobre los condados del póster.',
    mapCreditHtml:
      'Mapa: el mapa oficial de Leonida de Rockstar Games, en las teselas que publica <a href="https://map.gtadb.org">gtadb.org</a> (GTA VI Map Tiles, licencia <a href="https://creativecommons.org/licenses/by/4.0/deed.es">CC BY 4.0</a> para su trabajo). Cambios: juntamos sus teselas de a 4 en imágenes más grandes, sin cambiar el dibujo, y encima ponemos los nombres de distritos y barrios, sacados de los datos de <a href="https://github.com/fbritoferreira/gta6">Open GTA 6 Map</a> (CC BY 4.0). El dibujo es de Rockstar y aquí se usa sin fines comerciales.',
    glyphCreditHtml: (licensesPath: string) =>
      `Glifos de categorías: <a href="https://game-icons.net">game-icons.net</a>, de Lorc, Delapouite, John Colburn, Skoll y Andy Meneely, con licencia <a href="https://creativecommons.org/licenses/by/3.0/deed.es">CC BY 3.0</a>. Cambios: usamos solo la silueta, sin el fondo cuadrado, pintada con los colores del sitio. Íconos de la interfaz: Phosphor Icons, con licencia MIT. Mapa interactivo: <a href="https://leafletjs.com">Leaflet</a> (licencia BSD de 2 cláusulas) y Leaflet.markercluster (licencia MIT). Tipografía: Sofia Sans y Sofia Sans Extra Condensed, de Lettersoup, con licencia SIL Open Font License. Las licencias completas están en <a href="${licensesPath}">/licencias</a>.`,
    glyphListSummary: 'Glifo de cada categoría',
    fanSite: 'Sitio de fans no oficial, sin relación con Rockstar Games ni Take-Two Interactive.',
    termsLink: 'Términos de uso',
    privacyLink: 'Política de privacidad',
    sourceCredit: (sourceLinkHtml: string, author: string, licenseHtml: string, usage: string, notice: string) =>
      `${sourceLinkHtml}, de ${author}. Licencia ${licenseHtml}. ${usage}${notice ? ` Aviso de la fuente: “${notice}”.` : ''}`,
    glyphCredit: (name: string, linkHtml: string, author: string) => `${name}: ${linkHtml}, de ${author}`,
    eraseConfirm: 'Toca otra vez para borrar todo',
    eraseAccountFailed: 'No pudimos borrar el progreso de tu cuenta. Revisa tu conexión y vuelve a intentar.',
    erasedUnsaved: 'Álbum en blanco en esta página, pero no pudimos guardarlo.',
    erased: 'Progreso borrado. Álbum en blanco otra vez.',
  },

  stickers: {
    progressEmpty: 'Página en blanco: no hay láminas aquí con estos filtros.',
    progressComplete: 'Página completa. Ni la policía te sigue el ritmo.',
    progressNoneStuck: (total: number) => `Página en blanco. Hay ${number(total)} láminas por encontrar.`,
    progressOneLeft: 'Te falta 1. No lo arruines ahora.',
    progressFewLeft: (missing: number) => `Te faltan ${missing}. Ya casi, no lo arruines.`,
    progressManyLeft: (missing: number) => `Te faltan ${number(missing)}. Hay para rato.`,
    progressLeft: (missing: number) => `Te faltan ${number(missing)}.`,
    unverifiedNote: ', sin verificar',
    pinPlace: (name: string, category: string, unverifiedNote: string) => `${name}. ${category}${unverifiedNote}.`,
    pinSticker: (category: string, numberText: string, name: string, stuck: boolean, unverifiedNote: string) =>
      `${category}, número ${numberText}: ${name}. ${stuck ? 'Pegada' : 'Te falta'}${unverifiedNote}.`,
    stickDirectly: (numberText: string, name: string) => `Pegar ${numberText}, ${name}, sin abrirla`,
    slotPlace: (visibleText: string, category: string, unverifiedNote: string) =>
      `${visibleText}. ${category}${unverifiedNote}.`,
    slotSticker: (visibleText: string, category: string, stuck: boolean, unverifiedNote: string) =>
      `${visibleText}. ${category}, ${stuck ? 'pegada' : 'te falta'}${unverifiedNote}.`,
  },

  card: {
    backToZone: (zoneName: string) => `Página de ${zoneName}`,
    faceDownTitle: 'Lámina con contenido de misiones',
    faceDownText: 'Su nombre o su nota hablan de misiones o de la historia. Si todavía no llegas ahí, mejor no mirar.',
    category: 'Categoría',
    zone: 'Zona',
    revealAnyway: 'Ver esta lámina igual',
    backToPage: 'Volver a la página',
    nextMissingNearby: 'Siguiente que te falta cerca',
    stuck: 'Pegada',
    unstick: 'Despegar',
    type: 'Tipo',
    area: 'Sector',
    inspiredBy: 'Inspirado en',
    inYourAlbum: 'En tu álbum',
    unverified: 'Sin verificar',
    unverifiedDetail: 'nadie lo ha confirmado todavía',
    missions: 'Misiones',
    missionsDetail: 'su nota menciona misiones o la historia',
    edition: 'Edición',
    ultimateEditionDetail: 'solo está en la Ultimate Edition del juego',
    source: 'Fuente',
    hiddenNumber: (numberText: string) => `Número ${numberText}: `,
    foundIt: 'La encontré',
    placeNotSticker: 'Es un lugar del mapa, no una lámina: no cuenta para tu álbum.',
    noteCredit: (sourceLinkHtml: string) => `Nota de ${sourceLinkHtml}, en inglés`,
    translatedNoteCredit: (sourceLinkHtml: string) => `Nota de ${sourceLinkHtml}, traducida automáticamente del inglés`,
    noteLoading: 'Cargando la nota…',
    noteFailed: 'No se pudo cargar la nota. Vuelve a abrir el punto para intentarlo otra vez.',
    showOriginal: 'Ver el original en inglés',
    sharePoint: 'Compartir este punto',
    share: 'Compartir',
    zoneComplete: (zoneName: string) => `Página de ${zoneName} completa. Ni la policía te sigue el ritmo.`,
    categoryComplete: (categoryName: string, zoneName: string) =>
      `${categoryName} de ${zoneName}: completo. Siguiente.`,
    stuckToast: 'Pegada. Una menos.',
    undo: 'Deshacer',
    undoneToast: 'Listo, la despegamos.',
    unstuckToast: 'Despegada. Pasa en las mejores familias.',
    shareSticker: (categoryName: string, numberText: string, zoneName: string, pointName: string) =>
      `${categoryName} ${numberText} de ${zoneName}: ${pointName}`,
    sharePlace: (pointName: string, zoneName: string) => `${pointName}, ${zoneName}`,
    linkCopied: 'Enlace copiado. Pásaselo a quien quieras.',
    linkCopyFailed: 'No pudimos copiar el enlace. Cópialo desde la barra de direcciones.',
  },

  shareProgress: {
    button: 'Compartir mi avance',
    shortButton: 'Compartir',
    dialogTitle: 'Comparte tu avance',
    share: 'Compartir imagen',
    save: 'Guardar imagen',
    copyLink: 'Copiar enlace',
    drawing: 'Preparando la imagen…',
    drawFailed: 'No pudimos crear la imagen. Puedes copiar el enlace igual.',
    shareFailed: 'No se pudo compartir. Guarda la imagen y envíala desde tu galería.',
    fileName: 'mi-avance-leonidario.png',
    soFar: 'Llevo',
    complete: 'Completo',
    inAllLeonida: 'en toda Leonida',
    albumStickers: 'láminas del álbum',
    siteLine: 'Mapa de GTA 6 hecho por fans',
    message: (stuck: number, total: number, title: string) =>
      `${title}: llevo ${number(stuck)} de ${number(total)} en GTA 6.`,
  },

  index: {
    noneInZone: (categoryName: string, zoneName: string) =>
      `No hay ${categoryName.toLowerCase()} en ${zoneName}. El mapa sigue mostrando solo esta categoría en toda Leonida.`,
    viewAllCategories: 'Ver todas las categorías',
    showMore: (shown: number, remaining: number) => `Ver ${number(shown)} más de ${number(remaining)}`,
    mapShowsCategory: 'El mapa muestra solo esta categoría.',
    stuckOfTotal: (stuck: number, total: number) => `${stuck} de ${total} pegadas`,
    placesCount: (all: number) => `${all} lugares`,
    allGroupsHidden: 'Ocultaste todos los grupos. No queda ninguna lámina a la vista en esta página.',
    showAllGroups: 'Mostrar los cinco grupos',
    blankPage: (zoneName: string) => `Esta página está en blanco: no hay láminas en ${zoneName} con estos grupos.`,
    notCounted: '(no cuentan para el álbum)',
  },

  controls: {
    zoneTabDescription: (zoneName: string, stuck: number, total: number) =>
      `${zoneName}: ${number(stuck)} de ${number(total)} láminas pegadas.`,
    missionsVisible: (count: number) => `Visibles, ${count} en esta zona`,
    missionsHidden: 'Ocultas para no arruinarte la historia',
    missions: 'Misiones',
    missionsDescription: (state: string) => `Contenido de misiones: ${state}.`,
    groupStuckInZone: (stuck: number, total: number) => `${stuck} de ${total} pegadas en esta zona`,
    groupPlacesInZone: (all: number) => `${all} en esta zona, no cuentan para el álbum`,
    groupVisible: 'Se ven en el mapa y en la página.',
    groupHidden: 'Ocultos en el mapa y en la página.',
    onlyMissing: 'Solo lo que me falta',
    onlyMissingDescription: 'Oculta en el mapa las láminas que ya pegaste. En el álbum siguen.',
    onlyMissingOnToast: 'El mapa muestra solo lo que te falta.',
    onlyMissingOffToast: 'El mapa vuelve a mostrar también lo pegado.',
    missionsShownToast: 'Misiones a la vista. Bajo tu responsabilidad.',
    missionsHiddenToast: 'Misiones ocultas. La historia queda intacta.',
  },

  nearby: {
    nothingInView: 'No te falta nada a la vista',
    missingInZone: (zoneName: string) => `Te faltan en ${zoneName}`,
    missingNearby: 'Te faltan cerca',
    missingHere: (count: number) => `Te ${count === 1 ? 'falta' : 'faltan'} ${number(count)} aquí`,
  },

  route: {
    startWithNearest: (count: number) => `Recorrer las ${number(count)} más cercanas`,
    startWithAll: (count: number) => `Recorrer las ${number(count)} que faltan`,
    title: (stuck: number, total: number) => `Recorrido: ${stuck} de ${total}`,
    completeTitle: 'Recorrido completo',
    completeToast: (total: number) => `Pegaste las ${total} del recorrido.`,
    distanceNote: (meters: number) => `Cerca de ${decimal(meters / 1000)} km en línea recta.`,
    end: 'Terminar recorrido',
    stop: (stopNumber: number) => `Parada ${stopNumber}`,
    goToStop: (stopNumber: number) => `Ir a la parada ${stopNumber}`,
    share: 'Compartir recorrido',
    shareRoute: (stopCount: number) => `Recorrido de ${stopCount} paradas en el mapa de GTA 6`,
    shareGuide: (guideName: string, stepCount: number) => `${guideName}: los ${stepCount} pasos en orden`,
    guideSteps: (guideName: string) => `Pasos: ${guideName}`,
  },

  search: {
    noResults: 'Nada con ese nombre. Prueba con otra palabra.',
    noResultsMissionsHidden:
      'Nada con ese nombre. Si buscas algo de una misión, actívalas con el interruptor "Misiones" de la página.',
    missionsHiddenNote: ' Las misiones están ocultas.',
    tooMany: (count: number, shown: number) =>
      `${number(count)} resultados. Te muestro los primeros ${shown}: escribe más para afinar.`,
    results: (count: number) => `${number(count)} ${count === 1 ? 'resultado' : 'resultados'}.`,
    prompt: (count: number) => `Escribe un barrio o el nombre de algo entre los ${number(count)} puntos de Leonida.`,
    notLoaded: 'Los puntos todavía no cargan.',
    goOnMap: 'Ir en el mapa',
    guide: (stepCount: number) => `Guía · ${stepCount} pasos en orden · Seguir en el mapa`,
    wholeCategory: (count: number) => `Categoría · ${number(count)} en Leonida · Ver todo`,
    stuck: 'pegada',
    placeKinds: {
      district: 'Zona del mapa',
      neighbourhood: 'Barrio',
      town: 'Localidad',
      island: 'Isla',
      county: 'Condado',
    },
  },

  account: {
    reloadForNewTerms:
      'Los términos de uso cambiaron mientras tenías la página abierta. Recárgala para ver la versión nueva.',
    buttonSignedIn: (description: string) => `Tu cuenta: ${description}`,
    signedInFallback: 'sesión iniciada',
    mustAcceptTerms: 'Para seguir usando tu cuenta tienes que aceptar los términos de uso.',
    review: 'Revisar',
    registrationFailed:
      'Entraste con Google, pero no pudimos registrar tu cuenta. Se vuelve a intentar la próxima vez que abras el sitio.',
    termsAccepted: 'Listo, aceptaste los términos de uso.',
    termsSaveFailed: 'No pudimos guardar tu aceptación. Revisa tu conexión y vuelve a intentar.',
    popupBlocked:
      'Tu navegador bloqueó la ventana de Google. Permite las ventanas emergentes para este sitio y vuelve a intentar.',
    networkFailed: 'No pudimos conectar con Google. Revisa tu conexión.',
    unauthorizedDomain: 'Esta dirección no está autorizada para iniciar sesión.',
    signInFailed: 'No pudimos iniciar sesión. Vuelve a intentar.',
    signedIn: 'Listo, entraste a tu cuenta.',
    signedOut: 'Cerraste sesión. Tu progreso sigue en este navegador.',
    signOutFailed: 'No pudimos cerrar la sesión. Vuelve a intentar.',
    deleted: 'Tu cuenta y su progreso se borraron. Lo marcado sigue en este navegador.',
    understood: 'Entendido',
    deleteFailed: 'No pudimos borrar tu cuenta. Revisa tu conexión y vuelve a intentar.',
    clientLoadFailed: 'No pudimos cargar el inicio de sesión. Revisa tu conexión y vuelve a abrir esta ventana.',
    termsCheckboxHtml: (termsPath: string, privacyPath: string) =>
      `Acepto los <a href="${termsPath}" target="_blank" rel="noopener">términos de uso</a> y autorizo el uso de mis datos según la <a href="${privacyPath}" target="_blank" rel="noopener">política de privacidad</a>.`,
    allSaved: 'Tu progreso está guardado en tu cuenta.',
    pendingChanges: (count: number) =>
      `${count === 1 ? 'Falta 1 cambio' : `Faltan ${count} cambios`} por guardar en tu cuenta. Se suben solos cuando hay conexión.`,
    signedInAsHtml: (emailHtml: string) => `Entraste como <strong>${emailHtml}</strong>.`,
    signedInWithGoogle: 'Entraste con Google.',
    termsRequired:
      'Para seguir usando tu cuenta tienes que aceptar los términos de uso y autorizar el uso de tus datos.',
    accept: 'Aceptar',
    signOut: 'Cerrar sesión',
    deleteConfirm: 'Toca otra vez para borrar tu cuenta y su progreso',
    deleteAccount: 'Borrar mi cuenta',
    deleteLegalHtml: (privacyPath: string) =>
      `Borrar la cuenta elimina tu correo, tu progreso guardado y tus datos de Google en Leonidario. No se puede deshacer. <a href="${privacyPath}">Política de privacidad</a>.`,
    preparing: 'Preparando…',
    waitingForGoogle: 'Esperando a Google…',
    continueWithGoogle: 'Continuar con Google',
    signedOutIntro:
      'Sin cuenta, tu progreso vive solo en este navegador: se pierde si borras sus datos o cambias de teléfono. Entra con Google y se guarda también en tu cuenta.',
    privacyPromise: 'No mostramos tu nombre, tu correo ni tu foto a nadie.',
    badgeNotSaving: 'no se está guardando en tu cuenta',
    badgeOneConflict: 'una lámina cambió en otro dispositivo',
    badgeConflicts: (count: number) => `${count} láminas cambiaron en otro dispositivo`,
    badgePending: (count: number) => (count === 1 ? '1 cambio espera' : `${count} cambios esperan`),
    badgeOffline: 'sin conexión',
    badgeOfflinePending: (pendingText: string) => `sin conexión, ${pendingText} en este navegador`,
    badgeSaving: (pendingText: string) => `guardando, ${pendingText}`,
    badgeAllSaved: 'todo guardado',
    googleLanguage: 'es',
  },

  sync: {
    conflictAlias: 'Quedó pegada con su nombre anterior y despegada con el actual.',
    conflictStuckHere: 'La pegaste aquí y se despegó en otro dispositivo.',
    conflictUnstuckHere: 'La despegaste aquí y sigue pegada en otro dispositivo.',
    conflictStuck: 'Pegada',
    conflictUnstuck: 'Despegada',
    conflictOne: 'Esta lámina cambió en otro dispositivo. ¿Cómo la dejamos?',
    conflictMany: (count: number) => `Estas ${count} láminas cambiaron en otro dispositivo. ¿Cómo las dejamos?`,
    conflictKeepAccount: 'Dejarlas como están en mi cuenta',
    stoppedAccount: 'Tu cuenta no está aceptando progreso. Lo que marques se guarda solo en este navegador.',
    stoppedSession: 'Tu sesión venció. Vuelve a entrar para guardar tu progreso en la cuenta.',
  },

  saving: {
    retry: 'Volver a intentar',
    unreadableNoCopy:
      'No pudimos leer tu progreso guardado ni hacer una copia, así que lo dejamos como estaba. Lo que marques ahora no se va a guardar.',
    startOver: 'Empezar de cero',
    noAccess:
      'Este navegador no nos deja leer ni guardar tu progreso. Puedes marcar láminas, pero se pierden al recargar o cerrar la página.',
    saveFailed:
      'No pudimos guardar tu progreso en este navegador. Hay cambios sin guardar que pueden perderse al recargar o cerrar esta página.',
    unreadableCopied: 'No pudimos leer tu progreso guardado. Guardamos una copia del original y empezamos de cero.',
    understood: 'Entendido',
    stillNoAccess: 'El navegador sigue sin dejarnos guardar.',
    copyStillFailed: 'Todavía no pudimos hacer la copia. Tu progreso guardado sigue intacto.',
    saveStillFailed: 'Todavía no pudimos guardar. Tus cambios siguen en esta página.',
    saved: 'Listo. Tu progreso quedó guardado.',
    replaceConfirm: 'Toca otra vez para reemplazarlo',
    startedOver: 'Empezamos de cero. Lo que marques se guarda desde ahora.',
  },

  map: {
    attributionHtml: 'Mapa: gtadb.org · <a href="#acerca" data-abre="acerca">fuentes y créditos</a>',
    tileHttp: (key: string, status: number) => `imagen ${key}: HTTP ${status}`,
    tileNoResponse: (key: string) => `imagen ${key}: sin respuesta`,
    retry: 'Reintentar',
    loading: 'Desplegando el mapa',
    notLoaded: 'No cargó el mapa.',
    partMissing: 'Falta una parte del mapa.',
    goToZone: (zoneName: string) => `Ir a ${zoneName}`,
    zoomIn: 'Acercar',
    zoomOut: 'Alejar',
    clusterLabel: (stuck: number, collectible: number) =>
      ` puntos juntos${collectible ? `, ${stuck} de ${collectible} láminas pegadas` : ''}. Acercar`,
  },

  app: {
    newVersion: 'Hay una versión nueva del mapa.',
    reload: 'Recargar',
    offline: 'Sin conexión: usas la copia guardada. Lo que pegues queda en este navegador.',
    legacyImportFailed: ' No pudimos traer tu progreso de la dirección anterior, pero allá sigue intacto.',
    legacyImportedOne: ' Trajimos tu lámina pegada.',
    legacyImportedMany: (count: number) => ` Trajimos tus ${number(count)} láminas pegadas.`,
    movedDomain: (detail: string) => `Leonidario ahora está en leonidario.app.${detail} Guarda esta dirección.`,
    understood: 'Entendido',
    pointsLoadFailed: 'No pudimos cargar los puntos. Revisa tu conexión y vuelve a intentar.',
    retry: 'Reintentar',
    sortingStickers: 'Ordenando las láminas de Leonida.',
  },

  // The guessing game (/adivina, D-30) and the tabs that lead to it.
  game: {
    tabs: {
      label: 'Secciones',
      map: 'Mapa',
      game: 'Juego',
      isNew: 'nuevo',
      progress: (total: number) => `de ${total}`,
    },

    page: {
      title: '¿Dónde es? Adivina el lugar de GTA 6 | Leonidario',
      description: 'Tandas de cinco fotos de GTA 6: marca en el mapa de Leonida dónde está cada lugar.',
      /** The opening mark, the name and the closing mark of the title. */
      heading: ['¿', 'Dónde es', '?'],
      intro: 'Cada tanda son cinco fotos de GTA 6. Marca en el mapa dónde está cada una.',
      chooseRound: 'Elige una tanda',
      creditsSource: 'Fotos, posiciones y mapa:',
      creditsNotice:
        '(CC BY 4.0). Las imágenes del juego son de Rockstar Games. Leonidario es un sitio de fans, sin relación con Rockstar ni Take-Two.',
      mapLabel: 'Mapa de Leonida. Muévelo con las flechas y deja el pin en el centro con Enter.',
      gameLabel: 'Juego',
      distanceLabel: 'Quedaste a',
      points: 'puntos',
      totalPoints: (total: string) => `de ${total}`,
      enlargePhoto: 'Ampliar la foto',
      photoFailed: 'La foto no cargó.',
      retry: 'Volver a intentar',
      realPlace: 'En la vida real',
      nearby: 'Cerca de ahí',
      photosLabel: 'Fotos de la tanda',
      hint: { mouse: 'Haz clic en el mapa donde crees que está', touch: 'Toca el mapa donde crees que está' },
      controls: {
        title: 'Cómo usar el mapa',
        // The action and what it does, for each way of pointing.
        mouse: [
          ['Arrastra', 'para mover el mapa'],
          ['Gira la rueda', 'o usa + y − para acercar'],
          ['Haz clic', 'para poner el pin o cambiarlo'],
        ],
        touch: [
          ['Arrastra', 'para mover el mapa'],
          ['Pellizca', 'o usa + y − para acercar'],
          ['Toca', 'para poner el pin o cambiarlo'],
        ],
        close: 'Entendido',
      },
      confirm: 'Es aquí',
      resultLabel: 'Resultado de la tanda',
      stickersTab: 'Mis láminas',
      rankingTab: 'Ranking',
      share: 'Compartir resultado',
      nickname: 'Tu apodo',
      enter: 'Entrar',
      nicknameNote: 'Lo verá todo el mundo junto a tu puntaje. No uses tu nombre completo.',
      privacy: 'Política de privacidad',
      allRounds: 'Ver todas las tandas',
      repeat: 'Repetir esta sin puntaje',
      enlargedLabel: 'Foto ampliada',
      close: 'Cerrar',
    },

    play: {
      playRound: (round: number) => `Jugar la tanda ${round}`,
      continueRound: (round: number) => `Seguir la tanda ${round}`,
      rankingOf: (round: number) => `Ranking de la tanda ${round}`,
      seeResult: 'Ver mi resultado',
      nextPhoto: 'Siguiente foto',
      roundName: (round: number) => `Tanda ${round}`,
      rankingTitle: (round: number) => `Ranking ${round}`,
      practice: 'Práctica',
      photosPlayed: (played: number, total: number) => `${played} de ${total}`,
      tileWithPoints: (round: number, points: string) => `Tanda ${round}, ${points} puntos`,
      tileHalfPlayed: (round: number, played: string) => `Tanda ${round}, ${played} fotos`,
      photoAlt: (number: number, total: number) => `Foto ${number} de ${total}: un lugar de Leonida`,
      stuckPhoto: (number: number) => `Foto ${number}, pegada`,
      nearbyPlace: (type: string, distance: string) => `${type}, a ${distance}`,
      shareText: (points: string, total: string, round: number, distances: string) =>
        `Hice ${points} de ${total} puntos adivinando lugares de GTA 6, tanda ${round}.\nQuedé a ${distances}.`,
      copied: 'Resultado copiado',
      copyFailed: 'No se pudo copiar el resultado',
      roundFailed: 'No se pudo cargar la tanda. Vuelve a intentarlo.',
      answerFailed: 'No se pudo revisar tu respuesta. Vuelve a intentarlo.',
    },

    map: { source: 'Mapa y fotos:', you: 'Tú' },

    ranking: {
      loading: 'Cargando el ranking…',
      empty: 'Todavía no hay nadie. El primer lugar está libre.',
      loadFailed: 'No se pudo cargar el ranking.',
      place: (place: string) => `Entraste en el puesto ${place}.`,
      nicknameRejected: 'Ese apodo no se puede usar. Prueba con otro, de 2 a 16 letras o números.',
      botRejected: 'No pudimos comprobar que eres una persona. Recarga la página y vuelve a intentarlo.',
      closed: 'El ranking está cerrado por ahora. Tu resultado sigue guardado aquí.',
      saveFailed: 'No se pudo guardar. Vuelve a intentarlo.',
      connectionFailed: 'No se pudo guardar. Revisa tu conexión y vuelve a intentarlo.',
    },
  },
};

export type Messages = typeof es;
