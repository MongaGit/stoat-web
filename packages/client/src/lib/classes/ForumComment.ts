import type {
  ForumComment as APIForumComment,
  DataCreateForumComment,
  DataEditForumComment,
} from "stoat-api";
import { decodeTime } from "ulid";

import type { ForumCommentCollection } from "../collections/ForumCommentCollection.js";
import { hydrate } from "../hydration/index.js";

import type { Channel } from "./Channel.js";
import type { File } from "./File.js";
import type { ForumPost } from "./ForumPost.js";
import type { ServerMember } from "./ServerMember.js";
import type { User } from "./User.js";

/**
 * Forum Comment Class
 */
export class ForumComment {
  readonly #collection: ForumCommentCollection;
  readonly id: string;

  /**
   * Construct Forum Comment
   * @param collection Collection
   * @param id Comment Id
   */
  constructor(collection: ForumCommentCollection, id: string) {
    this.#collection = collection;
    this.id = id;
  }

  /**
   * Whether this object exists
   */
  get $exists(): boolean {
    return !!this.#collection.getUnderlyingObject(this.id).id;
  }

  /**
   * Time when this comment was posted
   */
  get createdAt(): Date {
    return new Date(decodeTime(this.id));
  }

  /**
   * Id of the post this comment belongs to
   */
  get postId(): string {
    return this.#collection.getUnderlyingObject(this.id).postId;
  }

  /**
   * Post this comment belongs to
   */
  get post(): ForumPost | undefined {
    return this.#collection.client.forumPosts.get(this.postId);
  }

  /**
   * Id of the forum channel
   */
  get channelId(): string {
    return this.#collection.getUnderlyingObject(this.id).channelId;
  }

  /**
   * Forum channel this comment lives in
   */
  get channel(): Channel | undefined {
    return this.#collection.client.channels.get(this.channelId);
  }

  /**
   * Id of the author
   */
  get authorId(): string {
    return this.#collection.getUnderlyingObject(this.id).authorId;
  }

  /**
   * Author of this comment
   */
  get author(): User | undefined {
    return this.#collection.client.users.get(this.authorId);
  }

  /**
   * Server member who wrote this comment
   */
  get member(): ServerMember | undefined {
    const serverId = this.channel?.serverId;
    if (!serverId) return undefined;

    return this.#collection.client.serverMembers.getByKey({
      server: serverId,
      user: this.authorId,
    });
  }

  /**
   * Comment body, markdown
   */
  get content(): string {
    return this.#collection.getUnderlyingObject(this.id).content ?? "";
  }

  /**
   * Attached files
   */
  get attachments(): File[] | undefined {
    return this.#collection.getUnderlyingObject(this.id).attachments;
  }

  /**
   * Id of the comment this replies to, if any
   */
  get parentId(): string | undefined {
    return this.#collection.getUnderlyingObject(this.id).parentId;
  }

  /**
   * Ids from the root down to the parent
   */
  get ancestorIds(): string[] {
    return this.#collection.getUnderlyingObject(this.id).ancestorIds ?? [];
  }

  /**
   * How deep this comment sits; zero for a top level comment
   */
  get depth(): number {
    return this.ancestorIds.length;
  }

  /**
   * Ids of users who upvoted
   */
  get upvoterIds(): string[] {
    return this.#collection.getUnderlyingObject(this.id).upvoterIds ?? [];
  }

  /**
   * Number of upvotes
   */
  get score(): number {
    return this.#collection.getUnderlyingObject(this.id).score ?? 0;
  }

  /**
   * Whether the current user has upvoted this comment
   */
  get upvoted(): boolean {
    const self = this.#collection.client.user;
    return self ? this.upvoterIds.includes(self.id) : false;
  }

  /**
   * Time this comment was last edited
   */
  get editedAt(): Date | undefined {
    return this.#collection.getUnderlyingObject(this.id).editedAt;
  }

  /**
   * Whether this comment was deleted.
   *
   * A deleted comment with replies remains as a tombstone so the subtree
   * below it keeps a parent.
   */
  get deleted(): boolean {
    return !!this.#collection.getUnderlyingObject(this.id).deletedById;
  }

  /**
   * Whether the current user may moderate this forum
   */
  get canModerate(): boolean {
    return this.channel?.havePermission("ManageMessages") ?? false;
  }

  /**
   * Whether the current user may edit this comment.
   *
   * Only the author: a moderator can remove a comment but never rewrite it.
   */
  get canEdit(): boolean {
    const self = this.#collection.client.user;
    return !!self && self.id === this.authorId;
  }

  /**
   * Whether the current user may delete this comment
   */
  get canDelete(): boolean {
    const self = this.#collection.client.user;
    return (self && self.id === this.authorId) || this.canModerate;
  }

  /**
   * Edit this comment
   * @param data Changes
   */
  async edit(data: DataEditForumComment): Promise<ForumComment> {
    const comment = await this.#collection.client.api.patch(
      `/channels/${this.channelId as ""}/comments/${this.id as ""}`,
      data,
    );

    this.#collection.updateUnderlyingObject(
      this.id,
      hydrate("forumComment", comment, this.#collection.client, true),
    );

    return this;
  }

  /**
   * Delete this comment.
   *
   * A comment with replies is tombstoned server-side rather than removed, so
   * refetch the thread afterwards to pick the tombstone back up.
   */
  async delete(): Promise<void> {
    await this.#collection.client.api.delete(
      `/channels/${this.channelId as ""}/comments/${this.id as ""}`,
    );

    this.#collection.delete(this.id);
  }

  /**
   * Add or withdraw the current user's upvote
   * @param up Whether to vote
   */
  async setUpvoted(up: boolean): Promise<ForumComment> {
    const path = `/channels/${this.channelId as ""}/comments/${this.id as ""}/upvote`;
    const comment = up
      ? await this.#collection.client.api.put(path as never)
      : await this.#collection.client.api.delete(path as never);

    this.#collection.updateUnderlyingObject(
      this.id,
      hydrate("forumComment", comment as never, this.#collection.client, true),
    );

    return this;
  }

  /**
   * Toggle the current user's upvote
   */
  async toggleUpvote(): Promise<ForumComment> {
    return this.setUpvoted(!this.upvoted);
  }

  /**
   * Reply to this comment
   * @param content Body of the reply
   */
  async reply(content: string, attachments?: string[]): Promise<ForumComment> {
    const comment = await this.#collection.client.api.post(
      `/channels/${this.channelId as ""}/posts/${this.postId as ""}/comments`,
      { content, parent: this.id, attachments },
    );

    return this.#collection.getOrCreate(comment._id, comment, true);
  }
}

export type { APIForumComment, DataCreateForumComment, DataEditForumComment };
