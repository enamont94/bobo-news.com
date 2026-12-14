"use server";

import { CATEGORY_IDS } from "@bobo/categories";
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
  redirect("/admin/articles");
}

export async function archiveArticleAction(id: string) {
  await archiveAdminArticle(id);
  revalidateArticlePaths();
  redirect("/admin/articles");
}

export async function draftArticleAction(id: string) {
  await unpublishAdminArticle(id);
  revalidateArticlePaths();
  redirect("/admin/articles");
}

function revalidateArticlePaths(slug?: string) {
  revalidatePath("/");
  revalidatePath("/search");
  revalidatePath("/admin/articles");
  revalidatePath("/admin");

  // URL canonique des rubriques : /<slug officiel> (registre partagé).
  for (const category of CATEGORY_IDS) {
    revalidatePath(`/${category}`);
  }

  if (slug) {
    revalidatePath(`/articles/${slug}`);
  }
}
