// Simple LinkedIn Publishing API Test Script
// Usage: node test-linkedin-api.js

const fetch = require("node-fetch");

async function testLinkedInAPI() {
  console.log("🚀 Starting LinkedIn API test (text only)...");

  // Sample content without media
  const testContent = {
    id: "test-content-123",
    socialAccountId: "cmcnh0l680001sagjplspha9u",
    posts: {
      linkedIn: [
        {
          id: "linkedin-post-1",
          content:
            "This is a test LinkedIn post without media! 🚀 #testing #linkedin #api",
          media: {
            mediaIds: [],
            descriptions: {},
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

  console.log("📝 Content:", testContent.posts.linkedIn[0].content);
  console.log("👤 Social Account ID:", testContent.socialAccountId);
  console.log(
    "🖼️ Media Count:",
    testContent.posts.linkedIn[0].media?.mediaIds?.length || 0
  );

  try {
    const response = await fetch("http://localhost:3000/api/publish/linkedin", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        content: testContent,
      }),
    });

    const result = await response.json();

    if (result.success) {
      console.log("✅ LinkedIn post published successfully!");
      console.log("📊 Post ID:", result.postId);
      console.log("💬 Message:", result.message);
    } else {
      console.log("❌ LinkedIn publishing failed:");
      console.log("💥 Error:", result.error);
      console.log("📊 Status:", response.status);
    }
  } catch (error) {
    console.error("❌ Network error:", error.message);
  }
}

testLinkedInAPI();
