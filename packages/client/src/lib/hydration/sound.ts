import type { Sound as APISound, SoundParent } from "stoat-api";

import type { Merge } from "../lib/merge.js";

import type { Hydrate } from "./index.js";

export type HydratedSound = {
  id: string;
  parent: SoundParent;
  creatorId: string;
  name: string;
  category?: string;
  duration?: number;
};

/**
 * O OpenAPI gera os campos opcionais como `T | null | undefined`, enquanto o
 * store usa `T | undefined`. Normalizar aqui evita `null` vazando para a UI,
 * onde `??` e `?.` se comportam diferente do esperado.
 */
const semNulo = <T>(valor: T | null | undefined): T | undefined =>
  valor ?? undefined;

export const soundHydration: Hydrate<Merge<APISound>, HydratedSound> = {
  keyMapping: {
    _id: "id",
    creator_id: "creatorId",
  },
  functions: {
    id: (sound) => sound._id,
    parent: (sound) => sound.parent,
    creatorId: (sound) => sound.creator_id,
    name: (sound) => sound.name,
    category: (sound) => semNulo(sound.category),
    duration: (sound) => semNulo(sound.duration),
  },
  initialHydration: () => ({}),
};
