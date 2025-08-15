// src/app/api/content/media/confirm/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { getUserSocialAccounts } from "@/lib/social-accounts";
import { mediaService } from "@/lib/storage/mediaService";
import { S3Client, HeadObjectCommand } from "@aws-sdk/client-s3";

const s3Client = new S3Client({
  region: process.env.AWS_REGION!,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const {
      fileName,
      originalFileName,
      fileType,
      fileSize,
      socialAccountId,
      metadata,
    } = await req.json();

    console.log({
      fileName,
      originalFileName,
      fileType,
      fileSize,
      socialAccountId,
      metadata,
    });
    
    if (!fileName || !fileType || !fileSize || !socialAccountId) {
      return NextResponse.json(
        { error: "Missing required fields" },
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

    // Verify file exists in S3
    try {
      await s3Client.send(
        new HeadObjectCommand({
          Bucket: process.env.AWS_BUCKET_NAME!,
          Key: fileName,
        })
      );
    } catch (error) {
      return NextResponse.json(
        { error: "File not found in S3" },
        { status: 404 }
      );
    }

    // Create a buffer placeholder (since we don't have the actual file content)
    const placeholderBuffer = Buffer.from("");

    // Register file in mediaService with S3 path
    const mediaFile = await mediaService.storeS3MediaFile(
      socialAccountId,
      fileName,
      fileType,
      fileSize,
      originalFileName || fileName,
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
      s3Upload: true,
      databaseId: mediaFile.id, // Keep original database ID for reference if needed
    });
  } catch (error) {
    console.error("Error confirming upload:", error);
    return NextResponse.json(
      { error: "Failed to confirm upload" },
      { status: 500 }
    );
  }
}
