import { TimelineFeed } from "./timeline-feed";
import type { Article } from "@/lib/types";

type LiveFeedProps = {
  articles: Article[];
};

export function LiveFeed({ articles }: LiveFeedProps) {
  return <TimelineFeed articles={articles} />;
}
