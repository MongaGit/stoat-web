import type { ForumPost as APIForumPost } from "stoat-api";

import { ForumPost } from "../classes/ForumPost.js";
import type { HydratedForumPost } from "../hydration/forumPost.js";
import { hydrate } from "../hydration/index.js";

import { ClassCollection } from "./Collection.js";

/**
 * Collection of Forum Posts
 */
export class ForumPostCollection extends ClassCollection<
  ForumPost,
  HydratedForumPost
> {
  /**
   * Fetch post by Id
   * @param channelId Channel Id
   * @param postId Post Id
   * @returns Forum Post
   */
  async fetch(channelId: string, postId: string): Promise<ForumPost> {
    const post = this.get(postId);
    if (post && !this.isPartial(postId)) return post;

    const data = await this.client.api.get(
      `/channels/${channelId as ""}/posts/${postId as ""}`,
    );

    return this.getOrCreate(data._id, data, false);
  }

  /**
   * Get or create
   *
   * Unlike messages, a post mutates after creation (score, comment count,
   * pinned, locked), so an existing entry is refreshed from the payload
   * instead of being returned untouched. Without this a feed refetch never
   * updates anything already on screen.
   * @param id Id
   * @param data Data
   * @param isNew Whether this object is new
   */
  getOrCreate(id: string, data: APIForumPost, isNew = false): ForumPost {
    if (this.has(id) && !this.isPartial(id)) {
      this.updateUnderlyingObject(
        id,
        hydrate("forumPost", data, this.client, true),
      );
      return this.get(id)!;
    } else {
      const instance = new ForumPost(this, id);
      this.create(id, "forumPost", instance, this.client, data);
      if (isNew) this.client.emit("forumPostCreate", instance);
      return instance;
    }
  }

  /**
   * Get or return partial
   * @param id Id
   */
  getOrPartial(id: string): ForumPost | undefined {
    if (this.has(id)) {
      return this.get(id)!;
    } else if (this.client.options.partials) {
      const instance = new ForumPost(this, id);
      this.create(id, "forumPost", instance, this.client, {
        id,
        partial: true,
      });
      return instance;
    }
  }
}
