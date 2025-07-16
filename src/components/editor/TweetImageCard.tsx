import React from "react";
import VerificationBadge, { BadgeVariant } from "./VerificationBadge";

interface TweetImageCardProps {
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  verifiedType?: BadgeVariant;
  content: string;
  date: string;
  metrics: {
    likes: string;
    retweets: string;
  };
  mediaUrl?: string | null;
}

export default function TweetImageCard({
  authorName,
  authorHandle,
  authorAvatar,
  verifiedType = "blue",
  content,
  date,
  metrics,
  mediaUrl,
}: TweetImageCardProps) {
  // Improved URL detection (from TwitterInputBox)
  const urlRegex =
    /((https?:\/\/|www\.)[^\s]+\.[^\s]{2,}|[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.(com|org|net|edu|gov|mil|int|co|io|ly|me|tv|cc|tk|ml|ga|cf|ru))/gi;
  // @mention regex
  const mentionRegex = /(@[\w_]+)/g;

  function renderContentWithMentionsAndLinks(text: string) {
    // Find all matches for @mentions and URLs
    const matches = [];
    let match;
    // Find all URLs
    while ((match = urlRegex.exec(text)) !== null) {
      matches.push({ type: "url", value: match[0], index: match.index });
    }
    // Find all @mentions
    while ((match = mentionRegex.exec(text)) !== null) {
      matches.push({ type: "mention", value: match[0], index: match.index });
    }
    // Sort by index
    matches.sort((a, b) => a.index - b.index);
    // Build output
    const parts = [];
    let lastIndex = 0;
    for (const m of matches) {
      if (m.index > lastIndex) {
        parts.push(text.slice(lastIndex, m.index));
      }
      if (m.type === "mention") {
        parts.push(
          <span key={m.index} style={{ color: "#1DA1F2", fontWeight: 500 }}>
            {m.value}
          </span>
        );
      } else if (m.type === "url") {
        let url = m.value;
        if (!/^https?:\/\//i.test(url)) {
          url = "https://" + url;
        }
        parts.push(
          <span key={m.index} style={{ color: "#1DA1F2" }}>
            {m.value}
          </span>
        );
      }
      lastIndex = m.index + m.value.length;
    }
    if (lastIndex < text.length) {
      parts.push(text.slice(lastIndex));
    }
    return parts;
  }

  return (
    <div
      style={{
        width: 1500,
        height: 1500,
        background: "#fff",
        borderRadius: 32,
        boxShadow: "0 8px 32px rgba(0,0,0,0.12)",
        padding: 40,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        fontFamily: "Inter, Arial, sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 12,
          width: "100%",
          maxWidth: 800,
        }}
      >
        {/* Author */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 24,
            marginBottom: 24,
          }}
        >
          <img
            src={authorAvatar}
            alt={authorName}
            style={{
              width: 110,
              height: 110,
              borderRadius: "50%",
              objectFit: "cover",
              border: "3px solid #eee",
            }}
          />
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                fontWeight: 700,
                fontSize: 44,
                color: "#222",
                gap: 12,
              }}
            >
              <span>{authorName}</span>
              <VerificationBadge variant={verifiedType} size={32} />
            </div>
            <div
              style={{
                color: "#888",
                fontSize: 32,
                marginTop: 2,
                fontWeight: 600,
              }}
            >
              {authorHandle}
            </div>
          </div>
        </div>
        <div
          style={{
            fontSize: 44,
            color: "#222",
            margin: 0,
            lineHeight: 1.3,
            whiteSpace: "pre-line",
            wordBreak: "break-word",
            textAlign: "left",
          }}
        >
          {renderContentWithMentionsAndLinks(content)}
        </div>
        {mediaUrl && (
          <img
            src={mediaUrl}
            alt="Tweet media"
            style={{
              maxWidth: "100%",
              maxHeight: 400,
              borderRadius: 24,
              margin: "18px 0 0 0",
              objectFit: "cover",
              background: "#f5f8fa",
              display: "block",
            }}
          />
        )}
        {/* Footer */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
            paddingTop: 24,
          }}
        >
          <div style={{ color: "#888", fontSize: 34 }}>
            {date} · <span style={{ color: "#1DA1F2" }}>Harmonia Web App</span>
          </div>
          <div
            style={{
              display: "flex",
              gap: 24,
              fontSize: 28,
              color: "#222",
              fontWeight: 500,
            }}
          >
            <span>
              <span style={{ fontSize: 36, fontWeight: 700 }}>
                {metrics.likes}
              </span>
              <span style={{ fontSize: 28, fontWeight: 400, marginLeft: 6 }}>
                {" "}
                Likes
              </span>
            </span>
            <span>
              <span style={{ fontSize: 36, fontWeight: 700 }}>
                {metrics.retweets}
              </span>
              <span style={{ fontSize: 28, fontWeight: 400, marginLeft: 6 }}>
                {" "}
                Retweets
              </span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
