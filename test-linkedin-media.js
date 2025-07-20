const fetch = require("node-fetch");

async function testLinkedInMedia() {
  console.log("🚀 Starting LinkedIn media upload test...");

  // Sample content with media
  const testContent = {
    id: "test-content-123",
    socialAccountId: "cmcnh0l680001sagjplspha9u",
    posts: {
      linkedIn: [
        {
          id: "linkedin-post-1",
          content: `Testing LinkedIn media upload! 🖼️ #media #test ${Date.now()}`,
          media: {
            mediaIds: ["test-image.jpg"],
            descriptions: {
              "test-image.jpg": "Test image",
            },
          },
          position: 0,
        },
      ],
    },
    status: "DRAFT",
    tags: ["test", "linkedin", "media"],
    requiresApproval: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  // Simple test image (1x1 pixel PNG)
  const mediaContent = {
    "linkedin-post-1": [
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
    ],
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
        mediaContent: mediaContent,
      }),
    });

    const result = await response.json();

    if (result.success) {
      console.log("✅ LinkedIn post with media published successfully!");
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

testLinkedInMedia();
