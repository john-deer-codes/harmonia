// src/app/api/content/media/upload/route.ts

import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { getUserSocialAccounts } from "@/lib/social-accounts";
import { mediaService } from "@/lib/storage/mediaService";
import sharp from "sharp";

export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    // Parse form data
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const socialAccountId = formData.get("socialAccountId") as string | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }
    if (!socialAccountId) {
      return NextResponse.json(
        { error: "No socialAccountId provided" },
        { status: 400 }
      );
    }

    // Validate that the socialAccountId belongs to the user
    const userSocialAccounts = await getUserSocialAccounts(userId);
    const isValidSocialAccount = userSocialAccounts.some(
      (account: any) => account.id === socialAccountId
    );

    if (!isValidSocialAccount) {
      return NextResponse.json(
        { error: "Invalid social account" },
        { status: 400 }
      );
    }

    // Validate file type
    const allowedTypes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/gif",
      "image/webp",
      "video/mp4",
      "video/mov",
      "video/avi",
      "video/webm",
    ];

    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ error: "Invalid file type" }, { status: 400 });
    }

    // Validate file size (10MB for images, 250MB for videos)
    const isVideo = file.type.startsWith("video/");
    const maxSize = isVideo ? 250 * 1024 * 1024 : 10 * 1024 * 1024; // 250MB for videos, 10MB for images
    if (file.size > maxSize) {
      const maxSizeMB = isVideo ? 250 : 10;
      return NextResponse.json(
        { error: `File too large. Maximum size is ${maxSizeMB}MB.` },
        { status: 400 }
      );
    }

    // Convert file to buffer
    const buffer = Buffer.from(await file.arrayBuffer());

    // Extract metadata from file
    const metadata = await extractMediaMetadata(file, buffer);

    // Store file using MediaService (handles deduplication)
    const mediaFile = await mediaService.storeMediaFile(
      socialAccountId,
      buffer,
      file.type,
      file.name,
      metadata
    );

    return NextResponse.json({
      id: mediaFile.storedFileName, // Return storedFileName as id for direct URL composition
      fileName: mediaFile.fileName,
      storedFileName: mediaFile.storedFileName,
      mimeType: mediaFile.mimeType,
      fileSize: mediaFile.fileSize,
      width: mediaFile.width,
      height: mediaFile.height,
      duration: mediaFile.duration,
      aspectRatio: mediaFile.aspectRatio,
      deduplicated: mediaFile.deduplicated || false,
      databaseId: mediaFile.id, // Keep original database ID for reference if needed
    });
  } catch (error) {
    console.error("Error uploading media:", error);
    return NextResponse.json(
      { error: "Failed to upload media" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const { searchParams } = new URL(req.url);
    const storedFileName = searchParams.get("id"); // Now expecting storedFileName as id
    const socialAccountId = searchParams.get("socialAccountId");

    if (!storedFileName) {
      return NextResponse.json(
        { error: "No stored filename provided" },
        { status: 400 }
      );
    }
    if (!socialAccountId) {
      return NextResponse.json(
        { error: "No socialAccountId provided" },
        { status: 400 }
      );
    }

    // Validate that the socialAccountId belongs to the user
    const userSocialAccounts = await getUserSocialAccounts(userId);
    const isValidSocialAccount = userSocialAccounts.some(
      (account: any) => account.id === socialAccountId
    );

    if (!isValidSocialAccount) {
      return NextResponse.json(
        { error: "Invalid social account" },
        { status: 400 }
      );
    }

    // Get the media file by stored filename to get the database ID
    const mediaFile = await mediaService.getMediaFileByStoredFilename(storedFileName);
    if (!mediaFile) {
      return NextResponse.json(
        { error: "Media file not found" },
        { status: 404 }
      );
    }

    // Verify the media file belongs to the specified social account
    if (mediaFile.socialAccountId !== socialAccountId) {
      return NextResponse.json(
        { error: "Media file does not belong to the specified social account" },
        { status: 403 }
      );
    }

    // Delete the media file using the database ID
    await mediaService.deleteMediaFile(mediaFile.id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting media:", error);
    return NextResponse.json(
      { error: "Failed to delete media" },
      { status: 500 }
    );
  }
}

/**
 * Extract metadata from media file using Sharp for images
 */
async function extractMediaMetadata(file: File, buffer: Buffer) {
  const metadata: {
    width?: number;
    height?: number;
    duration?: number;
    platformMetadata?: any;
  } = {};

  try {
    // Extract image metadata using Sharp
    if (file.type.startsWith("image/")) {
      try {
        const imageMetadata = await sharp(buffer).metadata();
        metadata.width = imageMetadata.width || undefined;
        metadata.height = imageMetadata.height || undefined;

        console.log(
          `[Media] Extracted image metadata: ${metadata.width}x${metadata.height}`
        );
      } catch (sharpError) {
        console.warn(
          "Failed to extract image metadata with Sharp:",
          sharpError
        );
      }
    }

    // For videos, we could extract duration and dimensions
    // This would require a video processing library like ffmpeg
    if (file.type.startsWith("video/")) {
      // TODO: Implement video metadata extraction with ffmpeg
      // For now, we'll skip video metadata
      console.log(
        `[Media] Video metadata extraction not yet implemented for: ${file.type}`
      );
    }

    // Add platform-specific metadata
    metadata.platformMetadata = {
      originalFileName: file.name,
      uploadTimestamp: new Date().toISOString(),
      fileSize: file.size,
      mimeType: file.type,
    };
  } catch (error) {
    console.warn("Failed to extract media metadata:", error);
  }

  return metadata;
}
