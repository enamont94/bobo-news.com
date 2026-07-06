"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  archiveAdminArticle,
  buildArticlePayload,
  createAdminArticle,
  publishAdminArticle,
  unpublishAdminArticle,
  updateAdminArticle,
} from "@/lib/admin-articles-api";
import type { ArticleStatus } from "@/lib/types";

type WorkerArticleResponse = {
  id?: string;
  slug?: string;
};

export async function createArticleAction(formData: FormData) {
  const payload = buildArticlePayload(formData);
  const result = await createAdminArticle(payload);

  revalidateArticlePaths(result.slug ?? payload.slug);
  redirect(result.id ? `/admin/articles/${result.id}/edit` : "/admin/articles");
}

export async function updateArticleAction(id: string, formData: FormData) {
  const payload = buildArticlePayload(formData);
  const result = await updateAdminArticle(id, payload);

  revalidateArticlePaths(result.slug ?? payload.slug);
}

export async function publishArticleAction(id: string) {
  await publishAdminArticle(id);
  revalidateArticlePaths();
}

export async function archiveArticleAction(id: string) {
  await archiveAdminArticle(id);
  revalidateArticlePaths();
}

export async function draftArticleAction(id: string) {
  await unpublishAdminArticle(id);
  revalidateArticlePaths();
}

function revalidateArticlePaths(slug?: string) {
  revalidatePath("/");
  revalidatePath("/search");
  revalidatePath("/admin/articles");
  revalidatePath("/admin");

  for (const category of ["france", "international", "tech", "sport", "politique", "science", "culture"]) {
    revalidatePath(`/categories/${category}`);
  }

  if (slug) {
    revalidatePath(`/articles/${slug}`);
  }
}
