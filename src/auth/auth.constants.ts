/** Secret de signature des JWT. À définir via la variable JWT_SECRET en production. */
export const JWT_SECRET =
  process.env.JWT_SECRET ?? 'budget-dev-secret-change-in-prod';

/** Nom du cookie httpOnly qui contient le JWT. */
export const AUTH_COOKIE = 'token';
