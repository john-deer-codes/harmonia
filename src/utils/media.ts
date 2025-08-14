// src/lib/utils/mediaUrl.ts
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { PrismaClient } from "@prisma/client";

const s3Client = new S3Client({
  region: process.env.AWS_REGION || "us-east-1",
});

const prisma = new PrismaClient();

export async function getMediaUrl(
  mediaId: string,
  userId: string
): Promise<string> {
  const storageType = process.env.STORAGE_TYPE;

  try {
    // Look up the media file in the database to get the storedFileName
    const mediaFile = await prisma.media_files.findUnique({
      where: { id: mediaId },
      select: { storedFileName: true, filePath: true },
    });

    if (!mediaFile) {
      console.error(`Media file not found for ID: ${mediaId}`);
      throw new Error("Media file not found");
    }

    if (storageType === "local") {
      // For local storage, use the storedFileName which includes the extension
      return `/media_uploads/${userId}/${mediaFile.storedFileName}`;
    } else {
      // For S3, generate a signed URL using the storedFileName
      // Handle both cases: storedFileName with or without userId prefix
      let s3Key: string;
      
      if (mediaFile.storedFileName.includes('/')) {
        // storedFileName already contains the full S3 key (e.g., "userId/filename.ext")
        s3Key = mediaFile.storedFileName;
      } else {
        // storedFileName is just the filename, add userId prefix
        s3Key = `${userId}/${mediaFile.storedFileName}`;
      }
      
      const command = new GetObjectCommand({
        Bucket: process.env.AWS_BUCKET_NAME!,
        Key: s3Key,
      });

      return await getSignedUrl(s3Client, command, { expiresIn: 3600 });
    }
  } catch (error) {
    console.error("Error generating media URL:", error);
    throw new Error("Failed to generate media URL");
  }
}

// Batch version for handling multiple media IDs
export async function getMediaUrls(
  mediaIds: string[],
  userId: string
): Promise<string[]> {
  return Promise.all(mediaIds.map((id) => getMediaUrl(id, userId)));
}

