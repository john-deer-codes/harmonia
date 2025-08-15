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
    if (storageType === "local") {
      // For local storage, mediaId is now storedFileName format
      return `/media_uploads/${mediaId}`;
    } else {
      // For S3, mediaId is now storedFileName which is the S3 key
      const command = new GetObjectCommand({
        Bucket: process.env.AWS_BUCKET_NAME!,
        Key: mediaId,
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

