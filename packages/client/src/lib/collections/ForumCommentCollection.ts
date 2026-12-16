import type { ForumComment as APIForumComment } from "stoat-api";

import { ForumComment } from "../classes/ForumComment.js";
import type { HydratedForumComment } from "../hydration/forumComment.js";
import { hydrate } from "../hydration/index.js";

import { ClassCollection } from "./Collection.js";

/**
 * Collection of Forum Comments
 */
export class ForumCommentCollection extends ClassCollection<
  ForumComment,
  HydratedForumComment
> {
  /**
   * Get or create
   * @param id Id
   * @param data Data
   * @param isNew Whether this object is new
   */
  getOrCreate(id: string, data: APIForumComment, isNew = false): ForumComment {
    if (this.has(id) && !this.isPartial(id)) {
      // Comments mutate too (score, tombstone), so refresh rather than
      // returning the stale instance.
      this.updateUnderlyingObject(
        id,
        hydrate("forumComment", data, this.client, true),
      );
      return this.get(id)!;
    } else {
      const instance = new ForumComment(this, id);
      this.create(id, "forumComment", instance, this.client, data);
      if (isNew) this.client.emit("forumCommentCreate", instance);
      return instance;
    }
  }

  /**
   * Get or return partial
   * @param id Id
   */
  getOrPartial(id: string): ForumComment | undefined {
    if (this.has(id)) {
      return this.get(id)!;
    } else if (this.client.options.partials) {
      const instance = new ForumComment(this, id);
      this.create(id, "forumComment", instance, this.client, {
        id,
        partial: true,
      });
      return instance;
    }
  }
}
