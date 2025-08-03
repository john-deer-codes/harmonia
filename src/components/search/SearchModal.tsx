import React, { useState, useEffect, useCallback } from "react";
import { Search, X, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { Content, ContentProvider, ContentPost, PlatformKey } from "@/types/drafts";
import { useDraftStorage } from "@/hooks/useDraftStorage";
import { useEditor } from "@/components/editor/context/Editor";
import { useDebounce } from "@/hooks/useDebounce";

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SearchResult {
  content: Content;
  score: number;
  matchType: "post" | "checklist" | "tag";
  matchedText?: string;
  platform: PlatformKey;
  postId?: string; // For future use if needed
}

const SearchModal: React.FC<SearchModalProps> = ({ isOpen, onClose }) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);

  const { contents } = useDraftStorage();
  const editor = useEditor();
  const showEditor = editor.showEditor as (
    draftId?: string,
    platform?: PlatformKey
  ) => void;
  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  // Clear search when modal is closed
  useEffect(() => {
    if (!isOpen) {
      setSearchQuery("");
      setResults([]);
    }
  }, [isOpen]);

  const calculateSearchScore = useCallback(
    (content: Content, query: string): SearchResult[] => {
      const normalizedQuery = query.toLowerCase();
      let results: SearchResult[] = [];

      // Search all platforms
      (Object.entries(content.posts) as [PlatformKey, ContentPost[]][]).forEach(
        ([platform, posts]) => {
          if (!Array.isArray(posts)) return;
          let totalScore = 0;
          let matchType: "post" | "checklist" | "tag" = "post";
          let matchedText = "";
          let matchedPostId: string | undefined = undefined;

          // Score for post content matches (highest priority)
          const postMatches = posts.filter((post) =>
            post.content.toLowerCase().includes(normalizedQuery)
          );
          if (postMatches.length > 0) {
            totalScore += 100 * postMatches.length;
            postMatches.forEach((post) => {
              const words = normalizedQuery
                .split(" ")
                .filter((w) => w.length > 0);
              words.forEach((word) => {
                if (
                  post.content.toLowerCase().includes(` ${word} `) ||
                  post.content.toLowerCase().startsWith(`${word} `) ||
                  post.content.toLowerCase().endsWith(` ${word}`)
                ) {
                  totalScore += 20;
                }
              });
            });
            matchType = "post";
            matchedText = postMatches[0].content;
            matchedPostId = postMatches[0].id;
          }

          // Score for checklist matches (medium priority)
          if (content.checklist && content.checklist.length > 0) {
            const checklistMatches = content.checklist.filter((item) =>
              item.text.toLowerCase().includes(normalizedQuery)
            );
            if (checklistMatches.length > 0) {
              const checklistScore = 50 * checklistMatches.length;
              totalScore += checklistScore;
              if (matchType !== "post") {
                matchType = "checklist";
                matchedText = checklistMatches[0].text;
              }
            }
          }

          // Score for tag matches (lowest priority)
          if (content.tags && content.tags.length > 0) {
            const tagMatches = content.tags.filter((tag) =>
              tag.toLowerCase().includes(normalizedQuery)
            );
            if (tagMatches.length > 0) {
              const tagScore = 25 * tagMatches.length;
              totalScore += tagScore;
              const exactTagMatches = content.tags.filter(
                (tag) => tag.toLowerCase() === normalizedQuery
              );
              totalScore += exactTagMatches.length * 15;
              if (matchType !== "post" && matchType !== "checklist") {
                matchType = "tag";
                matchedText = tagMatches[0];
              }
            }
          }

          if (totalScore === 0) return;
          const daysSinceUpdate =
            (Date.now() - new Date(content.updatedAt).getTime()) /
            (1000 * 60 * 60 * 24);
          const recencyBonus = Math.max(0, 10 - daysSinceUpdate);
          totalScore += recencyBonus;

          results.push({
            content,
            score: totalScore,
            matchType,
            matchedText,
            platform,
            postId: matchedPostId,
          });
        }
      );
      return results;
    },
    []
  );

  const handleSearch = useCallback(
    async (query: string) => {
      if (!query.trim()) {
        setResults([]);
        return;
      }
      setIsLoading(true);
      try {
        // Calculate scores for all contents and all platforms
        const searchResults: SearchResult[] = contents
          .flatMap((content) => calculateSearchScore(content, query))
          .filter(
            (result): result is SearchResult => result && result.score > 0
          )
          .sort((a, b) => b.score - a.score);
        setResults(searchResults);
      } catch (error) {
        console.error("Error searching:", error);
        setResults([]);
      } finally {
        setIsLoading(false);
      }
    },
    [contents, calculateSearchScore]
  );

  // Effect to trigger search when debounced query changes
  useEffect(() => {
    if (debouncedSearchQuery) {
      handleSearch(debouncedSearchQuery);
    } else {
      setResults([]);
    }
  }, [debouncedSearchQuery, handleSearch]);

  const handleResultClick = (searchResult: SearchResult) => {
    showEditor(searchResult.content.id, searchResult.platform);
    onClose();
  };

  const getMatchTypeColor = (matchType: "post" | "checklist" | "tag") => {
    switch (matchType) {
      case "post":
        return "text-green-400";
      case "checklist":
        return "text-yellow-400";
      case "tag":
        return "text-purple-400";
      default:
        return "text-muted-foreground";
    }
  };

  const getMatchTypeIcon = (matchType: "post" | "checklist" | "tag") => {
    switch (matchType) {
      case "post":
        return "📝";
      case "checklist":
        return "✅";
      case "tag":
        return "🏷️";
      default:
        return "📝";
    }
  };

  const getMatchTypeLabel = (matchType: "post" | "checklist" | "tag") => {
    switch (matchType) {
      case "post":
        return "Content";
      case "checklist":
        return "Checklist";
      case "tag":
        return "Tag";
      default:
        return "Content";
    }
  };

  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-start justify-center pt-20"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="w-full max-w-2xl bg-card rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="p-4 border-b border-border">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-5 w-5 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search content, checklists, and tags..."
              className="w-full bg-muted text-foreground pl-10 pr-4 py-2 rounded-lg border border-border focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-colors"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoFocus
            />
            {isLoading && (
              <div className="absolute right-3 top-2.5">
                <Loader2 className="h-5 w-5 text-muted-foreground animate-spin" />
              </div>
            )}
          </div>
          {searchQuery.trim() && (
            <div className="mt-2 text-xs text-muted-foreground">
              Results ranked by relevance: Content &gt; Checklist &gt; Tags
            </div>
          )}
        </div>

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto">
          {searchQuery.trim() && (
            <div className="p-4 space-y-4">
              {results.length > 0 ? (
                <div className="space-y-2">
                  {results.map((searchResult, index) => {
                    const { content, matchType, matchedText } = searchResult;
                    const platformPosts = content.posts[
                      searchResult.platform
                    ] as ContentPost[] | undefined;
                    const isSinglePost =
                      Array.isArray(platformPosts) &&
                      platformPosts.length === 1;
                    const lastEdited = new Date(content.updatedAt);

                    // Get status indicator
                    const getStatusColor = (status: string) => {
                      switch (status) {
                        case "draft":
                          return "text-muted-foreground";
                        case "scheduled":
                          return "text-blue-400";
                        case "published":
                          return "text-green-400";
                        case "pending_approval":
                          return "text-yellow-400";
                        default:
                          return "text-muted-foreground";
                      }
                    };

                    const getStatusEmoji = (status: string) => {
                      switch (status) {
                        case "draft":
                          return "📝";
                        case "scheduled":
                          return "⏰";
                        case "published":
                          return "✅";
                        case "pending_approval":
                          return "⏳";
                        default:
                          return "📝";
                      }
                    };

                    // Create context snippet around the first match
                    const createContextSnippet = (
                      text: string,
                      query: string,
                      contextLength: number = 150
                    ) => {
                      if (!text || !query) return text;

                      const normalizedText = text.toLowerCase();
                      const normalizedQuery = query.toLowerCase();
                      const matchIndex =
                        normalizedText.indexOf(normalizedQuery);

                      if (matchIndex === -1) return text;

                      // Calculate start and end positions for context
                      let start = Math.max(0, matchIndex - contextLength);
                      let end = Math.min(
                        text.length,
                        matchIndex + query.length + contextLength
                      );

                      // Try to break at word or sentence boundaries for better readability
                      if (start > 0) {
                        // Look for sentence endings first (., !, ?)
                        const sentenceBreak = Math.max(
                          text.lastIndexOf(". ", matchIndex),
                          text.lastIndexOf("! ", matchIndex),
                          text.lastIndexOf("? ", matchIndex)
                        );

                        if (sentenceBreak > start - 50) {
                          // If we found a sentence break within reasonable range, use it
                          start = sentenceBreak + 2;
                        } else {
                          // Otherwise look for word boundaries
                          const spaceIndex = text.lastIndexOf(" ", matchIndex);
                          if (spaceIndex > start - 30) {
                            start = spaceIndex + 1;
                          }
                        }
                      }

                      if (end < text.length) {
                        // Look for sentence endings first
                        const sentenceBreak = text.indexOf(
                          ". ",
                          matchIndex + query.length
                        );
                        if (sentenceBreak !== -1 && sentenceBreak < end + 50) {
                          end = sentenceBreak + 1;
                        } else {
                          // Otherwise look for word boundaries
                          const spaceIndex = text.indexOf(
                            " ",
                            matchIndex + query.length
                          );
                          if (spaceIndex !== -1 && spaceIndex < end + 30) {
                            end = spaceIndex;
                          }
                        }
                      }

                      // Extract the snippet
                      let snippet = text.slice(start, end);

                      // Add ellipsis if we're not at the beginning/end
                      const prefix = start > 0 ? "..." : "";
                      const suffix = end < text.length ? "..." : "";

                      return prefix + snippet + suffix;
                    };

                    // Highlight matched text
                    const highlightText = (text: string, query: string) => {
                      if (!text || !query) return text;
                      const regex = new RegExp(
                        `(${query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`,
                        "gi"
                      );
                      const parts = text.split(regex);
                      return parts.map((part, i) => {
                        if (regex.test(part)) {
                          return (
                            <mark
                              key={i}
                              className="bg-yellow-400 text-black rounded px-1"
                            >
                              {part}
                            </mark>
                          );
                        }
                        return part;
                      });
                    };

                    return (
                      <div
                        key={`${content.id}-${index}`}
                        onClick={() => handleResultClick(searchResult)}
                        className="p-3 bg-muted rounded-lg hover:bg-muted transition-colors cursor-pointer border-l-4 border-l-transparent hover:border-l-blue-500"
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-blue-400 text-base">
                            {isSinglePost ? "💭" : "🧵"}
                          </span>
                          <span className="text-muted-foreground text-xs">
                            {Array.isArray(
                              content.posts[
                                searchResult.platform
                              ] as ContentPost[]
                            )
                              ? (
                                  content.posts[
                                    searchResult.platform
                                  ] as ContentPost[]
                                ).length
                              : 0}{" "}
                            {Array.isArray(
                              content.posts[
                                searchResult.platform
                              ] as ContentPost[]
                            ) &&
                            (
                              content.posts[
                                searchResult.platform
                              ] as ContentPost[]
                            ).length === 1
                              ? "post"
                              : "posts"}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {typeof searchResult.platform === "string"
                              ? searchResult.platform.charAt(0).toUpperCase() +
                                searchResult.platform.slice(1)
                              : String(searchResult.platform)}
                          </span>
                          <span
                            className={`text-xs ${getStatusColor(content.status)}`}
                          >
                            {getStatusEmoji(content.status)} {content.status}
                          </span>
                          <div className="ml-auto flex items-center gap-2">
                            <span
                              className={`text-xs ${getMatchTypeColor(matchType)} flex items-center gap-1`}
                            >
                              {getMatchTypeIcon(matchType)}{" "}
                              {getMatchTypeLabel(matchType)}
                            </span>
                            <span className="text-muted-foreground text-xs">
                              {lastEdited.toLocaleDateString()}
                            </span>
                          </div>
                        </div>

                        {/* Main content preview */}
                        {matchType === "post" && matchedText && (
                          <p className="text-foreground text-sm line-clamp-2 mb-1">
                            {highlightText(
                              createContextSnippet(matchedText, searchQuery),
                              searchQuery
                            )}
                          </p>
                        )}

                        {/* Show first post for the matched platform if match wasn't in post content */}
                        {matchType !== "post" &&
                          Array.isArray(
                            content.posts[
                              searchResult.platform
                            ] as ContentPost[]
                          ) &&
                          (
                            content.posts[
                              searchResult.platform
                            ] as ContentPost[]
                          )[0]?.content && (
                            <p className="text-muted-foreground text-sm line-clamp-1 mb-1">
                              {
                                (
                                  content.posts[
                                    searchResult.platform
                                  ] as ContentPost[]
                                )[0].content
                              }
                            </p>
                          )}

                        {/* Show matched checklist item */}
                        {matchType === "checklist" && matchedText && (
                          <div className="text-yellow-300 text-xs bg-yellow-900/20 rounded px-2 py-1 mt-1">
                            ✅ Checklist:{" "}
                            {highlightText(
                              createContextSnippet(
                                matchedText,
                                searchQuery,
                                30
                              ),
                              searchQuery
                            )}
                          </div>
                        )}

                        {/* Show matched tags */}
                        {matchType === "tag" && matchedText && (
                          <div className="text-purple-300 text-xs bg-purple-900/20 rounded px-2 py-1 mt-1">
                            🏷️ Tag: {highlightText(matchedText, searchQuery)}
                          </div>
                        )}

                        {/* Show all tags if available */}
                        {content.tags && content.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {content.tags.slice(0, 3).map((tag, tagIndex) => (
                              <span
                                key={tagIndex}
                                className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full"
                              >
                                #{tag}
                              </span>
                            ))}
                            {content.tags.length > 3 && (
                              <span className="text-xs text-muted-foreground">
                                +{content.tags.length - 3} more
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">No results found</p>
                  <p className="text-muted-foreground text-sm mt-1">
                    Try searching for different keywords, tags, or checklist
                    items
                  </p>
                </div>
              )}
            </div>
          )}
          {!searchQuery.trim() && (
            <div className="text-center py-8">
              <Search className="h-12 w-12 text-muted-foreground mx-auto mb-2" />
              <p className="text-muted-foreground">Start typing to search</p>
              <p className="text-muted-foreground text-sm mt-1">
                Search through content, checklists, and tags
              </p>
              <div className="mt-4 space-y-1 text-xs text-muted-foreground">
                <div className="flex items-center justify-center gap-2">
                  <span className="text-green-400">📝 Content</span>
                  <span>•</span>
                  <span className="text-yellow-400">✅ Checklists</span>
                  <span>•</span>
                  <span className="text-purple-400">🏷️ Tags</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};

export default SearchModal;
