import type { Sound as APISound } from "stoat-api";

import { Sound } from "../classes/Sound.js";
import { hydrate } from "../hydration/index.js";
import type { HydratedSound } from "../hydration/sound.js";

import { ClassCollection } from "./Collection.js";

/**
 * Collection of Sounds
 */
export class SoundCollection extends ClassCollection<Sound, HydratedSound> {
  /**
   * Fetch sound by ID
   * @param id Id
   * @returns Sound
   */
  async fetch(id: string): Promise<Sound> {
    const sound = this.get(id);
    if (sound && !this.isPartial(id)) return sound;
    const data = await this.client.api.get(`/custom/sound/${id as ""}`);
    return this.getOrCreate(data._id, data);
  }

  /**
   * Get or create
   * @param id Id
   * @param data Data
   * @param isNew Whether this object is new
   */
  getOrCreate(id: string, data: APISound, isNew = false): Sound {
    if (this.has(id) && !this.isPartial(id)) {
      // Re-hidrata em vez de devolver intacto: renomear ou trocar de categoria
      // precisa chegar na instancia que o painel ja tem em maos. Passa pela
      // hidratacao, e nao pelo payload cru, porque o OpenAPI entrega `null`
      // nos opcionais e o store trabalha com `undefined`.
      this.updateUnderlyingObject(
        id,
        hydrate("sound", data, this.client, true),
      );
      return this.get(id)!;
    } else {
      const instance = new Sound(this, id);
      this.create(id, "sound", instance, this.client, data);
      if (isNew) this.client.emit("soundCreate", instance);
      return instance;
    }
  }

  /**
   * Get or return partial
   * @param id Id
   */
  getOrPartial(id: string): Sound | undefined {
    if (this.has(id)) {
      return this.get(id)!;
    } else if (this.client.options.partials) {
      const instance = new Sound(this, id);
      this.create(id, "sound", instance, this.client, {
        id,
      });
      return instance;
    }
  }
}
