import type { ForumComment } from "stoat-api";

import { File } from "../classes/File.js";
import type { Client } from "../Client.js";
import type { Merge } from "../lib/merge.js";

import type { Hydrate } from "./index.js";

export type HydratedForumComment = {
  id: string;
  postId: string;
  channelId: string;
  authorId: string;
  content: string;
  attachments?: File[];
  parentId?: string;
  ancestorIds: string[];
  upvoterIds: string[];
  score: number;
  editedAt?: Date;
  deletedById?: string;
};

export const forumCommentHydration: Hydrate<
  Merge<ForumComment>,
  HydratedForumComment
> = {
  keyMapping: {
    _id: "id",
    post: "postId",
    channel: "channelId",
    author: "authorId",
    parent: "parentId",
    ancestors: "ancestorIds",
    upvoters: "upvoterIds",
    edited: "editedAt",
    deleted_by: "deletedById",
  },
  functions: {
    id: (comment) => comment._id,
    postId: (comment) => comment.post,
    channelId: (comment) => comment.channel,
    authorId: (comment) => comment.author,
    content: (comment) => comment.content,
    attachments: (comment, ctx) =>
      comment.attachments!.map((file) => new File(ctx as Client, file)),
    parentId: (comment) => comment.parent!,
    ancestorIds: (comment) => comment.ancestors ?? [],
    upvoterIds: (comment) => comment.upvoters ?? [],
    score: (comment) => comment.score ?? 0,
    editedAt: (comment) => new Date(comment.edited!),
    deletedById: (comment) => comment.deleted_by!,
  },
  initialHydration: () => ({
    ancestorIds: [],
    upvoterIds: [],
    score: 0,
  }),
};
