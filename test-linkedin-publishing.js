// Simple LinkedIn Publishing Test Script
// Usage: node test-linkedin-publishing.js

import { publishLinkedInContent } from "./src/lib/publisher/linkedin";

// Test content - replace with your actual user ID
const TEST_USER_ID = "cmcnh0l680001sagjplspha9u"; // Replace this with actual social account ID

// Sample content for testing
const testContent = {
  id: "test-draft-123",
  socialAccountId: TEST_USER_ID,
  posts: {
    linkedIn: [
      {
        id: "linkedin-post-1",
        content:
          "This is a test LinkedIn post from our publishing system! 🚀 #testing #linkedin",
        media: {
          mediaIds: [], // No media for this test
          descriptions: {},
          taggedUsers: {},
        },
        position: 0,
      },
    ],
  },
  status: "DRAFT",
  tags: ["test", "linkedin"],
  requiresApproval: false,
  createdAt: new Date(),
  updatedAt: new Date(),
};

// Test with media content (optional)
const testMediaContent = {
  // "linkedin-post-1": ["base64-encoded-media-data"] // Uncomment if testing with media
};

async function testLinkedInPublishing() {
  try {
    console.log("🚀 Starting LinkedIn publishing test...");
    console.log("📝 Content:", testContent.posts.linkedIn[0].content);
    console.log("👤 Social Account ID:", TEST_USER_ID);

    const result = await publishLinkedInContent(testContent, testMediaContent);

    if (result.success) {
      console.log("✅ LinkedIn post published successfully!");
      console.log("📊 Post ID:", result.postId);
    } else {
      console.log("❌ LinkedIn publishing failed:");
      console.log("💥 Error:", result.error);
    }
  } catch (error) {
    console.log("💥 Test failed with error:", error.message);
  }
}

// Run the test
testLinkedInPublishing();
