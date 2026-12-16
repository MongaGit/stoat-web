import { batch } from "solid-js";

import type {
  ForumComment as APIForumComment,
  ForumPost as APIForumPost,
  Member as APIMember,
  User as APIUser,
  DataCreateForumPost,
  DataEditForumPost,
} from "stoat-api";
import { decodeTime } from "ulid";

import type { ForumPostCollection } from "../collections/ForumPostCollection.js";
import { hydrate } from "../hydration/index.js";

import type { Channel } from "./Channel.js";
import type { File } from "./File.js";
import type { ForumComment } from "./ForumComment.js";
import type { Server } from "./Server.js";
import type { ServerMember } from "./ServerMember.js";
import type { User } from "./User.js";

/**
 * Forum Post Class
 */
export class ForumPost {
  readonly #collection: ForumPostCollection;
  readonly id: string;

  /**
   * Construct Forum Post
   * @param collection Collection
   * @param id Forum Post Id
   */
  constructor(collection: ForumPostCollection, id: string) {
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
   * Time when this post was created
   */
  get createdAt(): Date {
    return new Date(decodeTime(this.id));
  }

  /**
   * Absolute pathname to this post in the client
   */
  get path(): string {
    return `${this.channel?.path}/posts/${this.id}`;
  }

  /**
   * URL to this post
   */
  get url(): string | undefined {
    return this.#collection.client.configuration?.app + this.path;
  }

  /**
   * Id of the forum channel this post belongs to
   */
  get channelId(): string {
    return this.#collection.getUnderlyingObject(this.id).channelId;
  }

  /**
   * Forum channel this post belongs to
   */
  get channel(): Channel | undefined {
    return this.#collection.client.channels.get(this.channelId);
  }

  /**
   * Id of the server this post belongs to
   */
  get serverId(): string {
    return this.#collection.getUnderlyingObject(this.id).serverId;
  }

  /**
   * Server this post belongs to
   */
  get server(): Server | undefined {
    return this.#collection.client.servers.get(this.serverId);
  }

  /**
   * Id of the user who created this post
   */
  get authorId(): string {
    return this.#collection.getUnderlyingObject(this.id).authorId;
  }

  /**
   * User who created this post
   */
  get author(): User | undefined {
    return this.#collection.client.users.get(this.authorId);
  }

  /**
   * Server member who created this post
   */
  get member(): ServerMember | undefined {
    return this.#collection.client.serverMembers.getByKey({
      server: this.serverId,
      user: this.authorId,
    });
  }

  /**
   * Post title
   */
  get title(): string {
    return this.#collection.getUnderlyingObject(this.id).title;
  }

  /**
   * Post body, markdown
   */
  get content(): string | undefined {
    return this.#collection.getUnderlyingObject(this.id).content;
  }

  /**
   * Attached files
   */
  get attachments(): File[] | undefined {
    return this.#collection.getUnderlyingObject(this.id).attachments;
  }

  /**
   * Ids of tags applied to this post
   */
  get tags(): string[] {
    return this.#collection.getUnderlyingObject(this.id).tags ?? [];
  }

  /**
   * Ids of users who upvoted this post
   */
  get upvoterIds(): string[] {
    return this.#collection.getUnderlyingObject(this.id).upvoterIds ?? [];
  }

  /**
   * Number of upvotes. There is no downvote, so this never goes below zero.
   */
  get score(): number {
    return this.#collection.getUnderlyingObject(this.id).score ?? 0;
  }

  /**
   * Whether the current user has upvoted this post
   */
  get upvoted(): boolean {
    const self = this.#collection.client.user;
    return self ? this.upvoterIds.includes(self.id) : false;
  }

  /**
   * Number of comments on this post
   */
  get commentCount(): number {
    return this.#collection.getUnderlyingObject(this.id).commentCount ?? 0;
  }

  /**
   * How many distinct people opened this post
   */
  get views(): number {
    return this.#collection.getUnderlyingObject(this.id).views ?? 0;
  }

  /**
   * Ids of users following this post
   */
  get subscriberIds(): string[] {
    return this.#collection.getUnderlyingObject(this.id).subscriberIds ?? [];
  }

  /**
   * Whether the current user follows this post
   */
  get subscribed(): boolean {
    const self = this.#collection.client.user;
    return self ? this.subscriberIds.includes(self.id) : false;
  }

  /**
   * Follow or unfollow this post
   * @param subscribed Desired state
   */
  async setSubscribed(subscribed: boolean): Promise<ForumPost> {
    const path = `/channels/${this.channelId as ""}/posts/${this.id as ""}/subscribe`;
    const post = subscribed
      ? await this.#collection.client.api.put(path as never)
      : await this.#collection.client.api.delete(path as never);

    this.#collection.updateUnderlyingObject(
      this.id,
      hydrate("forumPost", post as never, this.#collection.client, true),
    );

    return this;
  }

  /**
   * Time of the most recent comment
   */
  get lastCommentAt(): Date | undefined {
    return this.#collection.getUnderlyingObject(this.id).lastCommentAt;
  }

  /**
   * Whether this post is pinned to the top of the forum
   */
  get pinned(): boolean {
    return this.#collection.getUnderlyingObject(this.id).pinned ?? false;
  }

  /**
   * Whether this post is locked to new comments
   */
  get locked(): boolean {
    return this.#collection.getUnderlyingObject(this.id).locked ?? false;
  }

  /**
   * Time this post was last edited
   */
  get editedAt(): Date | undefined {
    return this.#collection.getUnderlyingObject(this.id).editedAt;
  }

  /**
   * Whether this post was deleted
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
   * Whether the current user may edit this post.
   *
   * Only the author: a moderator can remove a post but never rewrite it.
   */
  get canEdit(): boolean {
    const self = this.#collection.client.user;
    return !!self && self.id === this.authorId;
  }

  /**
   * Whether the current user may delete this post.
   * Authors may remove their own; moderators may remove anyone's.
   */
  get canDelete(): boolean {
    const self = this.#collection.client.user;
    return (self && self.id === this.authorId) || this.canModerate;
  }

  /**
   * Apply a partial edit to this post
   * @param data Changes
   */
  async edit(data: DataEditForumPost): Promise<ForumPost> {
    const post = await this.#collection.client.api.patch(
      `/channels/${this.channelId as ""}/posts/${this.id as ""}`,
      data,
    );

    this.#collection.updateUnderlyingObject(
      this.id,
      hydrate("forumPost", post, this.#collection.client, true),
    );

    return this;
  }

  /**
   * Delete this post
   */
  async delete(): Promise<void> {
    await this.#collection.client.api.delete(
      `/channels/${this.channelId as ""}/posts/${this.id as ""}`,
    );

    this.#collection.delete(this.id);
  }

  /**
   * Pin or unpin this post
   * @param pinned Desired state
   * @requires `ManageMessages`
   */
  async setPinned(pinned: boolean): Promise<ForumPost> {
    return this.edit({ pinned });
  }

  /**
   * Lock or unlock this post
   * @param locked Desired state
   * @requires `ManageMessages`
   */
  async setLocked(locked: boolean): Promise<ForumPost> {
    return this.edit({ locked });
  }

  /**
   * Add or withdraw the current user's upvote.
   * Idempotent on the server, so double clicks are harmless.
   * @param up Whether to vote
   */
  async setUpvoted(up: boolean): Promise<ForumPost> {
    const path = `/channels/${this.channelId as ""}/posts/${this.id as ""}/upvote`;
    const post = up
      ? await this.#collection.client.api.put(path as never)
      : await this.#collection.client.api.delete(path as never);

    this.#collection.updateUnderlyingObject(
      this.id,
      hydrate("forumPost", post as never, this.#collection.client, true),
    );

    return this;
  }

  /**
   * Toggle the current user's upvote
   */
  async toggleUpvote(): Promise<ForumPost> {
    return this.setUpvoted(!this.upvoted);
  }

  /**
   * Fetch every comment on this post, flat.
   *
   * The thread is small by design, so there is no paging: one query, and the
   * caller assembles the tree from `ancestorIds`.
   * @param sort Ordering
   * @returns Comments plus their authors
   */
  async fetchComments(sort?: "Top" | "Old" | "New"): Promise<{
    comments: ForumComment[];
    users: User[];
    members: ServerMember[] | undefined;
  }> {
    const data = (await this.#collection.client.api.get(
      `/channels/${this.channelId as ""}/posts/${this.id as ""}/comments` as never,
      (sort ? { sort } : {}) as never,
    )) as {
      comments: APIForumComment[];
      users: APIUser[];
      members?: APIMember[];
    };

    return batch(() => ({
      comments: data.comments.map((comment) =>
        this.#collection.client.forumComments.getOrCreate(comment._id, comment),
      ),
      users: data.users.map((user) =>
        this.#collection.client.users.getOrCreate(user._id, user),
      ),
      members: data.members?.map((member) =>
        this.#collection.client.serverMembers.getOrCreate(member._id, member),
      ),
    }));
  }

  /**
   * Add a top level comment to this post
   * @param content Body of the comment
   */
  async comment(
    content: string,
    attachments?: string[],
  ): Promise<ForumComment> {
    const comment = await this.#collection.client.api.post(
      `/channels/${this.channelId as ""}/posts/${this.id as ""}/comments`,
      { content, attachments },
    );

    return this.#collection.client.forumComments.getOrCreate(
      comment._id,
      comment,
      true,
    );
  }
}

export type { APIForumPost, DataCreateForumPost, DataEditForumPost };
