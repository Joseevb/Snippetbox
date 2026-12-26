import type { FileRouteTypes } from '#/routeTree.gen';

export type AppRoute = FileRouteTypes['to'];
export const authDestinations = [
  '/',
  '/account',
  '/snippets/new',
] as const satisfies ReadonlyArray<AppRoute>;
export type AuthDestination = (typeof authDestinations)[number];
