import type { SoundParent } from "stoat-api";
import { decodeTime } from "ulid";

import type { SoundCollection } from "../collections/SoundCollection.js";

import type { User } from "./User.js";

/**
 * Soundboard Sound Class
 */
export class Sound {
  readonly #collection: SoundCollection;
  readonly id: string;

  /**
   * Construct Sound
   * @param collection Collection
   * @param id Sound Id
   */
  constructor(collection: SoundCollection, id: string) {
    this.#collection = collection;
    this.id = id;
  }

  /**
   * Convert to string
   * @returns String
   */
  toString(): string {
    return this.name;
  }

  /**
   * Whether this object exists
   */
  get $exists(): boolean {
    return !!this.#collection.getUnderlyingObject(this.id).id;
  }

  /**
   * Time when this sound was created
   */
  get createdAt(): Date {
    return new Date(decodeTime(this.id));
  }

  /**
   * Information about the parent of this sound
   */
  get parent(): SoundParent {
    return this.#collection.getUnderlyingObject(this.id).parent;
  }

  /**
   * Creator of the sound
   */
  get creator(): User | undefined {
    return this.#collection.client.users.get(
      this.#collection.getUnderlyingObject(this.id).creatorId,
    );
  }

  /**
   * Name
   */
  get name(): string {
    return this.#collection.getUnderlyingObject(this.id).name;
  }

  /**
   * Category this sound is filed under, if any
   */
  get category(): string | undefined {
    return this.#collection.getUnderlyingObject(this.id).category;
  }

  /**
   * Duration in milliseconds, if the uploader measured it
   */
  get duration(): number | undefined {
    return this.#collection.getUnderlyingObject(this.id).duration;
  }

  /**
   * URL to the audio file
   */
  get url(): string {
    return `${this.#collection.client.configuration?.features.autumn.url}/sounds/${
      this.id
    }`;
  }

  /**
   * Edit the sound
   * @param data Changes
   */
  async edit(data: { name?: string; category?: string }): Promise<void> {
    const updated = await this.#collection.client.api.patch(
      `/custom/sound/${this.id as ""}`,
      data,
    );

    // Re-hydrate rather than trusting the local guess: the server may reject
    // or normalise a field, and the panel reads straight from the store.
    this.#collection.getOrCreate(updated._id, updated);
  }

  /**
   * Delete the sound
   */
  async delete(): Promise<void> {
    await this.#collection.client.api.delete(`/custom/sound/${this.id as ""}`);

    const sound = this.#collection.getUnderlyingObject(this.id);
    if (sound) {
      this.#collection.client.emit("soundDelete", sound);
      this.#collection.delete(this.id);
    }
  }
}
