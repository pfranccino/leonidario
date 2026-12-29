// Texts of the interface in English (D-24). Same keys as es.ts, which is the reference: TypeScript fails the build if
// one is missing or has another shape.
import type { Messages } from './es';

const numberFormat = new Intl.NumberFormat('en');
const number = (value: number): string => numberFormat.format(value);
const decimalFormat = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });
const decimal = (value: number): string => decimalFormat.format(value);
const plural = (count: number, one: string, many: string): string => (count === 1 ? one : many);

export const en: Messages = {
  locale: 'en',
  number,

  pages: {
    homeTitle: 'Leonidario: GTA 6 map to track what you have found',
    homeDescription:
      'Interactive map of Leonida in GTA 6. Mark what you have found and see what is still missing in each area, made for your phone.',
    zoneTitle: (zoneName: string) => `${zoneName} map for GTA 6 | Leonidario`,
    zoneDescription: (zoneName: string, stickerCount: number) =>
      `Interactive map of ${zoneName} in GTA 6: ${number(stickerCount)} stickers to find. Mark what you have and see what is still missing nearby.`,
    shareImageAlt: 'Leonidario, a GTA 6 map, next to a view of the Vice City map',
    javascriptRequired: 'Requires JavaScript',
  },

  categoryPages: {
    title: (categoryName: string, count: number) =>
      `${categoryName} in GTA 6: map with ${number(count)} ${plural(count, 'location', 'locations')}`,
    description: (categoryName: string, count: number, collectible: boolean) =>
      `${categoryName} in GTA 6: ${number(count)} locations by area, each linked to the map. ${
        collectible ? 'Mark what you have found and see what is still missing.' : 'See which one is closest to you.'
      }`,
    heading: (categoryName: string) => `${categoryName} in GTA 6`,
    summary: (count: number, zoneCount: number) =>
      `The map has ${number(count)} locations, in ${zoneCount === 1 ? 'one area' : `${zoneCount} areas`}.`,
    howToMark: 'Tap a name to see it on the map, and mark it when you find it.',
    howToOpen: 'Tap a name to see it on the map.',
    openMap: 'Open the map',
    openZoneMap: (zoneName: string) => `See ${zoneName} on the map`,
    zonesLabel: 'Go to an area of the list',
    dataNote: (date: string) =>
      `Data from ${date}, from open community projects. There may be mistakes or missing points.`,
    translatedNotes: 'The notes are machine translated from English.',
    missionsLeftOut: 'Points that mention missions are not on this list.',
    ultimateEdition: 'Ultimate Edition only',
    unnamed: (count: number) =>
      `There ${plural(count, 'is one more point', `are ${number(count)} more points`)} without a name on the map.`,
    moreFromGroup: (groupName: string) => `More from ${groupName}`,
    allCategories: 'All categories',
    indexTitle: 'Categories',
    indexPageTitle: 'Everything on the GTA 6 map, by category',
    indexHeading: 'What is on the map',
    indexDescription:
      'Collectibles, activities, robberies and places of GTA 6 in lists by area, each linked to its spot on the map.',
    indexIntro: 'Each list has the points by area, with community notes and a link to their spot on the map.',
  },

  guidePages: {
    followOnMap: 'Follow the steps on the map',
    share: 'Share the guide',
    linkCopied: 'Link copied',
    linkCopyFailed: 'It could not be copied. Copy the address of this page.',
    howToMark: 'On the map, each stop carries the number of its step. Tap “Found it” and we show you the next one.',
    stepsHeading: (count: number) => `The ${count} steps`,
    indexHeading: 'Step-by-step guides',
    stepCount: (count: number) => `${count} steps`,
  },

  layout: {
    skipToAlbum: 'Skip to the album page',
    homeLink: 'Leonidario, home',
    openSearch: 'Search Leonida',
    switchToDark: 'Switch to dark mode',
    switchToLight: 'Switch to light mode',
    signIn: 'Sign in to your account',
    languageMenu: 'Language',
    mapLabel: 'Map of Leonida. Use the arrow keys to move and plus or minus to zoom.',
    mapRoleDescription: 'map',
    mapLoading: 'Unfolding the map',
    openFullPage: 'Open the full page',
    minimizePage: 'Minimize the page',
    showPage: 'Show the page',
    stuckLabel: 'stuck',
    counterTotal: (total: number) => `of ${number(total)}`,
    zoneStickerCount: (total: number, zoneName: string) => `There are ${number(total)} stickers in ${zoneName}.`,
    conflictsLabel: 'Stickers that changed on another device',
    missingNearbyTitle: 'Missing nearby',
    viewByCategory: 'View by category',
    zonesLabel: 'Areas of Leonida',
    groupsLabel: 'Visible groups',
    zoneCategoriesHeading: 'Categories in this area',
    categoryLists: 'Lists of every category',
    footerDisclaimer:
      'Leonidario, made by pfranccino, is an unofficial fan site, not affiliated with Rockstar Games or Take-Two Interactive. It uses points from open community projects and Rockstar Games’ official map of Leonida; full attributions are under "sources and credits", on the map.',
    searchTitle: 'Search Leonida',
    closeSearch: 'Close search',
    searchFieldLabel: 'Name, category or area',
    searchPlaceholder: 'For example: Downtown, flamingo, Fleeca',
    accountTitle: 'Your account',
    close: 'Close',
    aboutTitle: 'Sources and credits',
    eraseProgress: 'Erase my progress',
  },

  about: {
    progressStorage: 'Your progress is saved in this browser and, if you sign in with Google, in your account too.',
    createdByHtml:
      'Made by <a href="https://github.com/pfranccino">pfranccino</a>. The code, the plan and the decisions are on <a href="https://github.com/pfranccino/leonidario">GitHub</a>.',
    pointsOriginHtml:
      'The <span id="acerca-cuantos">0</span> points come from open community projects. We fitted their positions to the map, sorted them into our categories and merged the duplicates. Names and notes are as their authors wrote them.',
    sourcesHeading: 'Sources of the points',
    missionsHeading: 'Mission content',
    missionsHtml:
      '<span id="acerca-misiones">0</span> points mention missions, chapters or the story in their name or in their source’s note. So nothing gets spoiled, they start hidden: show them with the "Missions" switch on the page. We flag them by looking for words like mission, chapter or story in the sources, so a few may slip through.',
    zonesNote: 'The six areas are approximate: we drew them by hand over the counties on the poster.',
    mapCreditHtml:
      'Map: Rockstar Games’ official map of Leonida, from the tiles published by <a href="https://map.gtadb.org">gtadb.org</a> (GTA VI Map Tiles, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> for their work). Changes: we join their tiles 4 at a time into bigger images, without changing the drawing, and add the names of districts and neighborhoods from <a href="https://github.com/fbritoferreira/gta6">Open GTA 6 Map</a> data (CC BY 4.0). The drawing belongs to Rockstar and is used here non-commercially.',
    glyphCreditHtml: (licensesPath: string) =>
      `Category glyphs: <a href="https://game-icons.net">game-icons.net</a>, by Lorc, Delapouite, John Colburn, Skoll and Andy Meneely, under <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>. Changes: we use only the silhouette, without the square background, painted in the site’s colors. Interface icons: Phosphor Icons, MIT license. Interactive map: <a href="https://leafletjs.com">Leaflet</a> (BSD 2-clause license) and Leaflet.markercluster (MIT license). Typefaces: Sofia Sans and Sofia Sans Extra Condensed, by Lettersoup, under the SIL Open Font License. The full licenses are at <a href="${licensesPath}">${licensesPath}</a>.`,
    glyphListSummary: 'Glyph of each category',
    fanSite: 'Unofficial fan site, not affiliated with Rockstar Games or Take-Two Interactive.',
    termsLink: 'Terms of use',
    privacyLink: 'Privacy policy',
    sourceCredit: (sourceLinkHtml: string, author: string, licenseHtml: string, usage: string, notice: string) =>
      `${sourceLinkHtml}, by ${author}. License ${licenseHtml}. ${usage}${notice ? ` Source notice: “${notice}”.` : ''}`,
    glyphCredit: (name: string, linkHtml: string, author: string) => `${name}: ${linkHtml}, by ${author}`,
    eraseConfirm: 'Tap again to erase everything',
    eraseAccountFailed: 'We could not erase the progress in your account. Check your connection and try again.',
    erasedUnsaved: 'Blank album on this page, but we could not save it.',
    erased: 'Progress erased. Blank album again.',
  },

  stickers: {
    progressEmpty: 'Blank page: no stickers here with these filters.',
    progressComplete: 'Page complete. Not even the cops can keep up with you.',
    progressNoneStuck: (total: number) => `Blank page. There are ${number(total)} stickers to find.`,
    progressOneLeft: '1 to go. Don’t blow it now.',
    progressFewLeft: (missing: number) => `${missing} to go. Almost there, don’t blow it.`,
    progressManyLeft: (missing: number) => `${number(missing)} to go. Settle in.`,
    progressLeft: (missing: number) => `${number(missing)} to go.`,
    unverifiedNote: ', unverified',
    pinPlace: (name: string, category: string, unverifiedNote: string) => `${name}. ${category}${unverifiedNote}.`,
    pinSticker: (category: string, numberText: string, name: string, stuck: boolean, unverifiedNote: string) =>
      `${category}, number ${numberText}: ${name}. ${stuck ? 'Stuck' : 'Missing'}${unverifiedNote}.`,
    stickDirectly: (numberText: string, name: string) => `Stick ${numberText}, ${name}, without opening it`,
    slotPlace: (visibleText: string, category: string, unverifiedNote: string) =>
      `${visibleText}. ${category}${unverifiedNote}.`,
    slotSticker: (visibleText: string, category: string, stuck: boolean, unverifiedNote: string) =>
      `${visibleText}. ${category}, ${stuck ? 'stuck' : 'missing'}${unverifiedNote}.`,
  },

  card: {
    backToZone: (zoneName: string) => `${zoneName} page`,
    faceDownTitle: 'Sticker with mission content',
    faceDownText: 'Its name or note talks about missions or the story. If you are not there yet, better not look.',
    category: 'Category',
    zone: 'Area',
    revealAnyway: 'Show this sticker anyway',
    backToPage: 'Back to the page',
    nextMissingNearby: 'Next one missing nearby',
    stuck: 'Stuck',
    unstick: 'Peel off',
    type: 'Type',
    area: 'Neighborhood',
    inspiredBy: 'Inspired by',
    inYourAlbum: 'In your album',
    unverified: 'Unverified',
    unverifiedDetail: 'nobody has confirmed it yet',
    missions: 'Missions',
    missionsDetail: 'its note mentions missions or the story',
    edition: 'Edition',
    ultimateEditionDetail: 'only in the game’s Ultimate Edition',
    source: 'Source',
    hiddenNumber: (numberText: string) => `Number ${numberText}: `,
    foundIt: 'Found it',
    placeNotSticker: 'This is a place on the map, not a sticker: it does not count for your album.',
    noteCredit: (sourceLinkHtml: string) => `Note from ${sourceLinkHtml}`,
    translatedNoteCredit: (sourceLinkHtml: string) => `Note from ${sourceLinkHtml}, machine-translated from English`,
    noteLoading: 'Loading the note…',
    noteFailed: 'The note could not be loaded. Open the point again to retry.',
    showOriginal: 'Show the English original',
    sharePoint: 'Share this point',
    share: 'Share',
    zoneComplete: (zoneName: string) => `${zoneName} page complete. Not even the cops can keep up with you.`,
    categoryComplete: (categoryName: string, zoneName: string) => `${categoryName} in ${zoneName}: done. Next.`,
    stuckToast: 'Stuck. One down.',
    undo: 'Undo',
    undoneToast: 'Done, we peeled it off.',
    unstuckToast: 'Peeled off. Happens to the best of us.',
    shareSticker: (categoryName: string, numberText: string, zoneName: string, pointName: string) =>
      `${categoryName} ${numberText} in ${zoneName}: ${pointName}`,
    sharePlace: (pointName: string, zoneName: string) => `${pointName}, ${zoneName}`,
    linkCopied: 'Link copied. Send it to whoever you want.',
    linkCopyFailed: 'We could not copy the link. Copy it from the address bar.',
  },

  shareProgress: {
    button: 'Share my progress',
    shortButton: 'Share',
    dialogTitle: 'Share your progress',
    share: 'Share image',
    save: 'Save image',
    copyLink: 'Copy link',
    drawing: 'Preparing the image…',
    drawFailed: 'We could not make the image. You can still copy the link.',
    shareFailed: 'It could not be shared. Save the image and send it from your gallery.',
    fileName: 'my-leonidario-progress.png',
    soFar: 'So far',
    complete: 'Complete',
    inAllLeonida: 'across all of Leonida',
    albumStickers: 'stickers in the album',
    siteLine: 'GTA 6 map made by fans',
    message: (stuck: number, total: number, title: string) =>
      `${title}: I have ${number(stuck)} of ${number(total)} in GTA 6.`,
  },

  index: {
    noneInZone: (categoryName: string, zoneName: string) =>
      `No ${categoryName.toLowerCase()} in ${zoneName}. The map still shows only this category across Leonida.`,
    viewAllCategories: 'View all categories',
    showMore: (shown: number, remaining: number) => `Show ${number(shown)} more of ${number(remaining)}`,
    mapShowsCategory: 'The map shows only this category.',
    stuckOfTotal: (stuck: number, total: number) => `${stuck} of ${total} stuck`,
    placesCount: (all: number) => `${all} ${plural(all, 'place', 'places')}`,
    allGroupsHidden: 'You hid every group. No stickers left in sight on this page.',
    showAllGroups: 'Show all five groups',
    blankPage: (zoneName: string) => `This page is blank: no stickers in ${zoneName} with these groups.`,
    notCounted: '(they don’t count for the album)',
  },

  controls: {
    zoneTabDescription: (zoneName: string, stuck: number, total: number) =>
      `${zoneName}: ${number(stuck)} of ${number(total)} stickers stuck.`,
    missionsVisible: (count: number) => `Visible, ${count} in this area`,
    missionsHidden: 'Hidden so the story is not spoiled',
    missions: 'Missions',
    missionsDescription: (state: string) => `Mission content: ${state}.`,
    groupStuckInZone: (stuck: number, total: number) => `${stuck} of ${total} stuck in this area`,
    groupPlacesInZone: (all: number) => `${all} in this area, they don’t count for the album`,
    groupVisible: 'Shown on the map and the page.',
    groupHidden: 'Hidden on the map and the page.',
    onlyMissing: 'Only what I’m missing',
    onlyMissingDescription: 'Hides the stickers you already stuck from the map. They stay in the album.',
    onlyMissingOnToast: 'The map shows only what you are missing.',
    onlyMissingOffToast: 'The map shows stuck stickers again too.',
    missionsShownToast: 'Missions in sight. At your own risk.',
    missionsHiddenToast: 'Missions hidden. The story stays intact.',
  },

  nearby: {
    nothingInView: 'Nothing missing in sight',
    missingInZone: (zoneName: string) => `Missing in ${zoneName}`,
    missingNearby: 'Missing nearby',
    missingHere: (count: number) => `${number(count)} missing here`,
  },

  route: {
    startWithNearest: (count: number) => `Route through the nearest ${number(count)}`,
    startWithAll: (count: number) => `Route through the ${number(count)} missing`,
    title: (stuck: number, total: number) => `Route: ${stuck} of ${total}`,
    completeTitle: 'Route complete',
    completeToast: (total: number) => `You stuck all ${total} on the route.`,
    distanceNote: (meters: number) => `About ${decimal(meters / 1000)} km in a straight line.`,
    end: 'End route',
    stop: (stopNumber: number) => `Stop ${stopNumber}`,
    goToStop: (stopNumber: number) => `Go to stop ${stopNumber}`,
    share: 'Share route',
    shareRoute: (stopCount: number) => `A route with ${stopCount} stops on the GTA 6 map`,
    shareGuide: (guideName: string, stepCount: number) => `${guideName}: the ${stepCount} steps in order`,
    guideSteps: (guideName: string) => `Steps: ${guideName}`,
  },

  search: {
    noResults: 'Nothing by that name. Try another word.',
    noResultsMissionsHidden:
      'Nothing by that name. If you are looking for something from a mission, turn them on with the "Missions" switch on the page.',
    missionsHiddenNote: ' Missions are hidden.',
    tooMany: (count: number, shown: number) =>
      `${number(count)} results. Showing the first ${shown}: type more to narrow it down.`,
    results: (count: number) => `${number(count)} ${plural(count, 'result', 'results')}.`,
    prompt: (count: number) => `Type a neighborhood or the name of something among Leonida’s ${number(count)} points.`,
    notLoaded: 'The points have not loaded yet.',
    goOnMap: 'Go on the map',
    guide: (stepCount: number) => `Guide · ${stepCount} steps in order · Follow on the map`,
    wholeCategory: (count: number) => `Category · ${number(count)} in Leonida · See all`,
    stuck: 'stuck',
    placeKinds: {
      district: 'Map area',
      neighbourhood: 'Neighborhood',
      town: 'Town',
      island: 'Island',
      county: 'County',
    },
  },

  account: {
    reloadForNewTerms: 'The terms of use changed while you had the page open. Reload it to see the new version.',
    buttonSignedIn: (description: string) => `Your account: ${description}`,
    signedInFallback: 'signed in',
    mustAcceptTerms: 'To keep using your account you need to accept the terms of use.',
    review: 'Review',
    registrationFailed:
      'You signed in with Google, but we could not register your account. We will try again the next time you open the site.',
    termsAccepted: 'Done, you accepted the terms of use.',
    termsSaveFailed: 'We could not save your acceptance. Check your connection and try again.',
    popupBlocked: 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
    networkFailed: 'We could not reach Google. Check your connection.',
    unauthorizedDomain: 'This address is not allowed to sign in.',
    signInFailed: 'We could not sign you in. Try again.',
    signedIn: 'Done, you are signed in.',
    signedOut: 'You signed out. Your progress stays in this browser.',
    signOutFailed: 'We could not sign you out. Try again.',
    deleted: 'Your account and its progress were deleted. What you marked stays in this browser.',
    understood: 'Got it',
    deleteFailed: 'We could not delete your account. Check your connection and try again.',
    clientLoadFailed: 'We could not load sign-in. Check your connection and open this window again.',
    termsCheckboxHtml: (termsPath: string, privacyPath: string) =>
      `I accept the <a href="${termsPath}" target="_blank" rel="noopener">terms of use</a> and allow my data to be used as described in the <a href="${privacyPath}" target="_blank" rel="noopener">privacy policy</a>.`,
    allSaved: 'Your progress is saved in your account.',
    pendingChanges: (count: number) =>
      `${count} ${plural(count, 'change', 'changes')} still to save to your account. They upload on their own when you are online.`,
    signedInAsHtml: (emailHtml: string) => `Signed in as <strong>${emailHtml}</strong>.`,
    signedInWithGoogle: 'Signed in with Google.',
    termsRequired: 'To keep using your account you need to accept the terms of use and allow your data to be used.',
    accept: 'Accept',
    signOut: 'Sign out',
    deleteConfirm: 'Tap again to delete your account and its progress',
    deleteAccount: 'Delete my account',
    deleteLegalHtml: (privacyPath: string) =>
      `Deleting the account removes your email, your saved progress and your Google data from Leonidario. It cannot be undone. <a href="${privacyPath}">Privacy policy</a>.`,
    preparing: 'Getting ready…',
    waitingForGoogle: 'Waiting for Google…',
    continueWithGoogle: 'Continue with Google',
    signedOutIntro:
      'Without an account, your progress lives only in this browser: it is lost if you clear its data or switch phones. Sign in with Google and it is saved in your account too.',
    privacyPromise: 'We never show your name, email or photo to anyone.',
    badgeNotSaving: 'not saving to your account',
    badgeOneConflict: 'a sticker changed on another device',
    badgeConflicts: (count: number) => `${count} stickers changed on another device`,
    badgePending: (count: number) => `${count} ${plural(count, 'change', 'changes')} waiting`,
    badgeOffline: 'offline',
    badgeOfflinePending: (pendingText: string) => `offline, ${pendingText} in this browser`,
    badgeSaving: (pendingText: string) => `saving, ${pendingText}`,
    badgeAllSaved: 'all saved',
    googleLanguage: 'en',
  },

  sync: {
    conflictAlias: 'It ended up stuck under its old name and peeled off under the current one.',
    conflictStuckHere: 'You stuck it here and it was peeled off on another device.',
    conflictUnstuckHere: 'You peeled it off here and it is still stuck on another device.',
    conflictStuck: 'Stuck',
    conflictUnstuck: 'Peeled off',
    conflictOne: 'This sticker changed on another device. How should we leave it?',
    conflictMany: (count: number) => `These ${count} stickers changed on another device. How should we leave them?`,
    conflictKeepAccount: 'Leave them as they are in my account',
    stoppedAccount: 'Your account is not accepting progress. What you mark is saved only in this browser.',
    stoppedSession: 'Your session expired. Sign in again to save your progress to your account.',
  },

  saving: {
    retry: 'Try again',
    unreadableNoCopy:
      'We could not read your saved progress or make a copy, so we left it as it was. What you mark now will not be saved.',
    startOver: 'Start over',
    noAccess:
      'This browser does not let us read or save your progress. You can mark stickers, but they are lost when you reload or close the page.',
    saveFailed:
      'We could not save your progress in this browser. There are unsaved changes that may be lost if you reload or close this page.',
    unreadableCopied: 'We could not read your saved progress. We saved a copy of the original and started over.',
    understood: 'Got it',
    stillNoAccess: 'The browser still won’t let us save.',
    copyStillFailed: 'We still could not make the copy. Your saved progress is untouched.',
    saveStillFailed: 'We still could not save. Your changes are still on this page.',
    saved: 'Done. Your progress is saved.',
    replaceConfirm: 'Tap again to replace it',
    startedOver: 'We started over. What you mark is saved from now on.',
  },

  map: {
    attributionHtml: 'Map: gtadb.org · <a href="#acerca" data-abre="acerca">sources and credits</a>',
    tileHttp: (key: string, status: number) => `image ${key}: HTTP ${status}`,
    tileNoResponse: (key: string) => `image ${key}: no response`,
    retry: 'Retry',
    loading: 'Unfolding the map',
    notLoaded: 'The map did not load.',
    partMissing: 'Part of the map is missing.',
    goToZone: (zoneName: string) => `Go to ${zoneName}`,
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    clusterLabel: (stuck: number, collectible: number) =>
      ` points together${collectible ? `, ${stuck} of ${collectible} stickers stuck` : ''}. Zoom in`,
  },

  app: {
    newVersion: 'There is a new version of the map.',
    reload: 'Reload',
    offline: 'No connection: you are using the saved copy. What you stick stays in this browser.',
    legacyImportFailed: ' We could not bring your progress from the old address, but it is still there, untouched.',
    legacyImportedOne: ' We brought your stuck sticker.',
    legacyImportedMany: (count: number) => ` We brought your ${number(count)} stuck stickers.`,
    movedDomain: (detail: string) => `Leonidario now lives at leonidario.app.${detail} Save this address.`,
    understood: 'Got it',
    pointsLoadFailed: 'We could not load the points. Check your connection and try again.',
    retry: 'Retry',
    sortingStickers: 'Sorting Leonida’s stickers.',
  },
};
