import type { ForumPost } from "stoat-api";

import { File } from "../classes/File.js";
import type { Client } from "../Client.js";
import type { Merge } from "../lib/merge.js";

import type { Hydrate } from "./index.js";

export type HydratedForumPost = {
  id: string;
  channelId: string;
  serverId: string;
  authorId: string;
  title: string;
  content?: string;
  attachments?: File[];
  tags: string[];
  upvoterIds: string[];
  score: number;
  commentCount: number;
  views: number;
  subscriberIds: string[];
  lastCommentAt?: Date;
  pinned: boolean;
  locked: boolean;
  editedAt?: Date;
  deletedById?: string;
};

export const forumPostHydration: Hydrate<
  Merge<ForumPost>,
  HydratedForumPost
> = {
  keyMapping: {
    _id: "id",
    channel: "channelId",
    server: "serverId",
    author: "authorId",
    upvoters: "upvoterIds",
    comment_count: "commentCount",
    subscribers: "subscriberIds",
    last_comment_at: "lastCommentAt",
    edited: "editedAt",
    deleted_by: "deletedById",
  },
  functions: {
    id: (post) => post._id,
    channelId: (post) => post.channel,
    serverId: (post) => post.server,
    authorId: (post) => post.author,
    title: (post) => post.title,
    content: (post) => post.content!,
    attachments: (post, ctx) =>
      post.attachments!.map((file) => new File(ctx as Client, file)),
    tags: (post) => post.tags ?? [],
    upvoterIds: (post) => post.upvoters ?? [],
    score: (post) => post.score ?? 0,
    commentCount: (post) => post.comment_count ?? 0,
    views: (post) => post.views ?? 0,
    subscriberIds: (post) => post.subscribers ?? [],
    lastCommentAt: (post) => new Date(post.last_comment_at!),
    pinned: (post) => post.pinned ?? false,
    locked: (post) => post.locked ?? false,
    editedAt: (post) => new Date(post.edited!),
    deletedById: (post) => post.deleted_by!,
  },
  initialHydration: () => ({
    tags: [],
    upvoterIds: [],
    score: 0,
    commentCount: 0,
    views: 0,
    subscriberIds: [],
    pinned: false,
    locked: false,
  }),
};
