const fetch = require("node-fetch");

async function testLinkedInSimple() {
  console.log("🚀 Starting simple LinkedIn test...");

  // Simple content without media
  const testContent = {
    id: "test-simple-123",
    socialAccountId: "cmcnh0l680001sagjplspha9u",
    posts: {
      linkedIn: [
        {
          id: "simple-post",
          content: `Simple LinkedIn test post! 🚀 ${Date.now()}`,
          media: {
            mediaIds: [],
            descriptions: {},
          },
          position: 0,
        },
      ],
    },
    status: "DRAFT",
    tags: ["test"],
    requiresApproval: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  console.log("📝 Content:", testContent.posts.linkedIn[0].content);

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
      console.log("✅ Simple LinkedIn post successful!");
      console.log("📊 Post ID:", result.postId);
    } else {
      console.log("❌ Failed:", result.error);
    }
  } catch (error) {
    console.error("❌ Error:", error.message);
  }
}

testLinkedInSimple();
