export const MODES_AUTHENTIFICATION = [
  "connexion",
  "recuperation",
  "reinit",
] as const;

export type ModeAuth = (typeof MODES_AUTHENTIFICATION)[number];