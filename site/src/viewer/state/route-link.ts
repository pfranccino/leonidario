// How a route travels in a link (?recorrido=). Used by the viewer and by the build, which links the guides.

/** Between the stops of ?recorrido=. No point id has a dot, and the address shows it as it is. */
export const ROUTE_ID_SEPARATOR = '.';

/** The most stops a link can bring, so that it stays short enough to send. A guide fits in it too. */
export const MAX_LINKED_STOPS = 25;
