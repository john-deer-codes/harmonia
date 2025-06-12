import React, { useState, useEffect, useCallback } from "react";
import { Search, X, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { Tweet, Thread } from "@/types/drafts";
import { useDraftStorage } from "@/hooks/useDraftStorage";
import { useEditor } from "@/components/editor/context/Editor";
import { useDebounce } from "@/hooks/useDebounce";

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SearchModal: React.FC<SearchModalProps> = ({ isOpen, onClose }) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<Thread[]>([]);

  const { threads, tweets } = useDraftStorage();
  const { showEditor } = useEditor();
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

  const handleSearch = useCallback(
    async (query: string) => {
      if (!query.trim()) {
        setResults([]);
        return;
      }

      setIsLoading(true);
      try {
        const normalizedQuery = query.toLowerCase();

        // Filter threads based on search query
        const filteredThreads = threads.filter((thread) => {
          // Check if any tweet in the thread matches the query
          return tweets.some(
            (tweet) =>
              tweet.threadId === thread.id &&
              tweet.content.toLowerCase().includes(normalizedQuery)
          );
        });

        // Sort threads by last edited date (most recent first)
        const sortedThreads = filteredThreads.sort((a, b) => {
          const aTweets = tweets.filter((t) => t.threadId === a.id);
          const bTweets = tweets.filter((t) => t.threadId === b.id);

          const aLastEdited = Math.max(
            ...aTweets.map((t) => new Date(t.createdAt).getTime())
          );
          const bLastEdited = Math.max(
            ...bTweets.map((t) => new Date(t.createdAt).getTime())
          );

          return bLastEdited - aLastEdited;
        });

        setResults(sortedThreads);
      } catch (error) {
        console.error("Error searching:", error);
      } finally {
        setIsLoading(false);
      }
    },
    [threads, tweets]
  );

  // Effect to trigger search when debounced query changes
  useEffect(() => {
    if (debouncedSearchQuery) {
      handleSearch(debouncedSearchQuery);
    } else {
      setResults([]);
    }
  }, [debouncedSearchQuery, handleSearch]);

  const handleResultClick = (thread: Thread) => {
    showEditor(thread.id);
    onClose();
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
        className="w-full max-w-2xl bg-gray-900 rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="p-4 border-b border-gray-800">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search drafts, scheduled posts..."
              className="w-full bg-gray-800 text-white pl-10 pr-4 py-2 rounded-lg border border-gray-700 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-colors"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoFocus
            />
            {isLoading && (
              <div className="absolute right-3 top-2.5">
                <Loader2 className="h-5 w-5 text-gray-400 animate-spin" />
              </div>
            )}
          </div>
        </div>

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto">
          {searchQuery.trim() && (
            <div className="p-4 space-y-4">
              {results.length > 0 ? (
                <div className="space-y-2">
                  {results.map((thread) => {
                    // Find the first tweet in this thread that matches the search
                    const matchingTweet = tweets.find(
                      (t) =>
                        t.threadId === thread.id &&
                        t.content
                          .toLowerCase()
                          .includes(searchQuery.toLowerCase())
                    );

                    const isSingleTweet = thread.tweetIds.length === 1;
                    const threadTweets = tweets.filter(
                      (t) => t.threadId === thread.id
                    );
                    const lastEdited = new Date(
                      Math.max(
                        ...threadTweets.map((t) =>
                          new Date(t.createdAt).getTime()
                        )
                      )
                    );

                    return (
                      <div
                        key={thread.id}
                        onClick={() => handleResultClick(thread)}
                        className="p-3 bg-gray-800 rounded-lg hover:bg-gray-700 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-blue-400 text-base">
                            {isSingleTweet ? "💭" : "🧵"}
                          </span>
                          <span className="text-blue-400 text-xs">
                            {isSingleTweet ? "Tweet" : "Thread"}
                          </span>
                          <span className="text-gray-500 text-xs">
                            {thread.tweetIds.length}{" "}
                            {thread.tweetIds.length === 1 ? "tweet" : "tweets"}
                          </span>
                          <span className="text-gray-500 text-xs ml-auto">
                            {lastEdited.toLocaleDateString()}
                          </span>
                        </div>
                        {matchingTweet && (
                          <p className="text-white text-sm line-clamp-2">
                            {matchingTweet.content}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-gray-400">No results found</p>
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};

export default SearchModal;
