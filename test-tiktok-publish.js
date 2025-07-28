const fetch = require("node-fetch");
const fs = require("fs");
const path = require("path");

// --- CONFIGURATION ---

// Your TikTok social account ID from your DB
const socialAccountId = "cmcn62z3v0001sag67w1oe2hp";

// Path to the test video file in your repo
const videoPath = path.join(
  __dirname,
  "public",
  "media_uploads",
  "cmc95dg6e000vsah2xrw5ia5y",
  "test_video.mp4"
);

// Your API endpoint (adjust if not running on localhost:3000)
const apiUrl = "http://localhost:3000/api/publish/tiktok";

// --- READ AND ENCODE VIDEO ---

const videoBuffer = fs.readFileSync(videoPath);
const base64Video = videoBuffer.toString("base64");

// --- BUILD PAYLOAD ---

const content = {
  id: "draft-123",
  socialAccountId,
  posts: {
    tiktok: [
      {
        id: "post-1",
        content: "This is a test TikTok post from Node.js!",
        media: { mediaIds: ["test_video.mp4"] },
        position: 0,
      },
    ],
  },
  status: "draft",
  tags: [],
  requiresApproval: false,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const mediaContent = {
  "post-1": [base64Video],
};

// --- SEND REQUEST ---

async function publishTikTok() {
  try {
    const res = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, mediaContent }),
    });

    const data = await res.json();
    console.log("TikTok publish response:", data);
  } catch (err) {
    console.error("Error publishing to TikTok:", err);
  }
}

publishTikTok();
