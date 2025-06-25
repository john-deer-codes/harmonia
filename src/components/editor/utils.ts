import { sha3_256 } from "js-sha3";
import { Content, ContentPost } from "@/types/drafts";

// Add this function above handleSubmitForReview
export const generateContentHash = (content: string): string => {
  if (!content) return "";

  // Normalize the content - trim whitespace, convert to lowercase
  return content.trim().toLowerCase();
};

export const hashContent = (content: Content): string | null => {
  if (!content || !content.posts || content.posts.length === 0) return null;

  // Hash individual posts first
  const postHashes = content.posts.map((post) => ({
    position: post.position,
    hash: hashPost(post),
  }));

  // Sort by position to ensure deterministic order
  postHashes.sort((a, b) => a.position - b.position);

  // Join the sorted hashes and hash again
  const combinedHash = postHashes.map((item) => item.hash).join("");
  return sha3_256(combinedHash);
};

export const hashPost = (post: ContentPost): string => {
  const hashInput = {
    content: post.content || "",
    media: post.media || {},
    position: post.position,
  };

  return sha3_256(JSON.stringify(hashInput));
};
