import { NextRequest, NextResponse } from "next/server";
import { mediaService } from "@/lib/storage/mediaService";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ owner: string; filename: string }> }
) {
  try {
    const { filename, owner } = await params;

    if (!filename) {
      return NextResponse.json(
        { error: "Filename is required" },
        { status: 400 }
      );
    }

    const storedFileName = `${owner}/${filename}`;

    // Get the media file content
    const fileContent = await mediaService.getMediaFileContent(storedFileName);

    if (!fileContent) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    // Set appropriate headers
    const headers = new Headers();
    headers.set("Content-Type", fileContent.mimeType);
    headers.set("Cache-Control", "public, max-age=31536000"); // Cache for 1 year
    headers.set("Access-Control-Allow-Origin", "*");
    headers.set("Access-Control-Allow-Methods", "GET");
    headers.set("Access-Control-Allow-Headers", "Content-Type");

    // Return the file content directly (no redirects for TikTok compatibility)
    if (typeof fileContent.content === "string") {
      // For S3 signed URLs, we need to fetch the content and serve it directly
      // This is because TikTok doesn't follow redirects
      try {
        const response = await fetch(fileContent.content);
        if (!response.ok) {
          throw new Error(`Failed to fetch from S3: ${response.statusText}`);
        }

        const buffer = await response.arrayBuffer();
        return new NextResponse(buffer, {
          status: 200,
          headers,
        });
      } catch (error) {
        console.error("[Media Route] Error fetching from S3:", error);
        return NextResponse.json(
          { error: "Failed to fetch file content" },
          { status: 500 }
        );
      }
    } else {
      // For local files, return the buffer directly
      return new NextResponse(fileContent.content, {
        status: 200,
        headers,
      });
    }
  } catch (error) {
    console.error("[Media Route] Error serving file:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// Handle OPTIONS for CORS
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
