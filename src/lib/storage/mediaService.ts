// src/lib/storage/mediaService.ts
import { PrismaClient } from "@prisma/client";
import { createHash } from "crypto";
import { storage } from "./fileStorage";
import { FileStorageError } from "./errors";

const prisma = new PrismaClient();

export interface MediaFileData {
  id: string;
  fileName: string;
  storedFileName: string;
  fileHash: string;
  mimeType: string;
  fileSize: number;
  filePath: string;
  width?: number;
  height?: number;
  duration?: number;
  aspectRatio?: number;
  platformMetadata?: any;
  storageProvider: string;
  storageRegion?: string;
  storageBucket?: string;
  deduplicated?: boolean;
  socialAccountId: string;
}

export class MediaService {
  /**
   * Generates a SHA-256 hash of the file content
   */
  private generateFileHash(file: Buffer): string {
    return createHash("sha256").update(file).digest("hex");
  }

  /**
   * Stores a media file from S3 direct upload
   */
  async storeS3MediaFile(
    socialAccountId: string,
    s3Key: string,
    mimeType: string,
    fileSize: number,
    originalFileName?: string,
    metadata?: {
      width?: number;
      height?: number;
      duration?: number;
      platformMetadata?: any;
    }
  ): Promise<MediaFileData> {
    try {
      // Generate a placeholder hash for S3 files (using S3 key)
      const fileHash = createHash("sha256").update(s3Key).digest("hex");

      // Calculate aspect ratio if dimensions are available
      const aspectRatio =
        metadata?.width && metadata?.height
          ? metadata.width / metadata.height
          : null;

      // Create database record
      const mediaFile = await prisma.media_files.create({
        data: {
          socialAccountId,
          fileName: originalFileName || s3Key.split("/").pop() || "unknown",
          storedFileName: s3Key,
          fileHash,
          mimeType,
          fileSize,
          filePath: s3Key,
          width: metadata?.width || null,
          height: metadata?.height || null,
          duration: metadata?.duration || null,
          aspectRatio,
          platformMetadata: metadata?.platformMetadata || null,
          storageProvider: "s3",
          storageRegion: process.env.AWS_REGION,
          storageBucket: process.env.AWS_BUCKET_NAME,
        },
      });

      console.log(`[MediaService] S3 media file registered: ${mediaFile.id}`);

      return {
        id: mediaFile.id,
        fileName: mediaFile.fileName,
        storedFileName: mediaFile.storedFileName,
        fileHash: mediaFile.fileHash,
        mimeType: mediaFile.mimeType,
        fileSize: mediaFile.fileSize,
        filePath: mediaFile.filePath,
        width: mediaFile.width || undefined,
        height: mediaFile.height || undefined,
        duration: mediaFile.duration || undefined,
        aspectRatio: mediaFile.aspectRatio || undefined,
        platformMetadata: mediaFile.platformMetadata as any,
        storageProvider: mediaFile.storageProvider,
        storageRegion: mediaFile.storageRegion || undefined,
        storageBucket: mediaFile.storageBucket || undefined,
        deduplicated: false,
        socialAccountId: mediaFile.socialAccountId,
      };
    } catch (error) {
      console.error("[MediaService] Error storing S3 media file:", error);
      throw new FileStorageError(
        `Failed to store S3 media file: ${(error as Error).message}`,
        "S3_MEDIA_STORE_ERROR"
      );
    }
  }

  /**
   * Stores a media file with deduplication
   */
  async storeMediaFile(
    socialAccountId: string,
    file: Buffer,
    mimeType: string,
    originalFileName?: string,
    metadata?: {
      width?: number;
      height?: number;
      duration?: number;
      platformMetadata?: any;
    }
  ): Promise<MediaFileData> {
    try {
      // Generate file hash for deduplication
      const fileHash = this.generateFileHash(file);

      // Check if file already exists in database (same social account only)
      const existingFile = await prisma.media_files.findFirst({
        where: {
          socialAccountId,
          fileHash,
          status: "active",
        },
      });

      if (existingFile) {
        console.log(
          `[MediaService] File with same content already exists: ${existingFile.id}`
        );

        return {
          id: existingFile.id,
          fileName: existingFile.fileName,
          storedFileName: existingFile.storedFileName,
          fileHash: existingFile.fileHash,
          mimeType: existingFile.mimeType,
          fileSize: existingFile.fileSize,
          filePath: existingFile.filePath,
          width: existingFile.width || undefined,
          height: existingFile.height || undefined,
          duration: existingFile.duration || undefined,
          aspectRatio: existingFile.aspectRatio || undefined,
          platformMetadata: existingFile.platformMetadata as any,
          storageProvider: existingFile.storageProvider,
          storageRegion: existingFile.storageRegion || undefined,
          storageBucket: existingFile.storageBucket || undefined,
          deduplicated: true,
          socialAccountId: existingFile.socialAccountId,
        };
      }

      // Store file in storage system
      const storageResult = await storage.storeFile(
        socialAccountId,
        file,
        mimeType,
        originalFileName
      );

      // Calculate aspect ratio if dimensions are available
      const aspectRatio =
        metadata?.width && metadata?.height
          ? metadata.width / metadata.height
          : null;

      // Create database record
      const mediaFile = await prisma.media_files.create({
        data: {
          socialAccountId,
          fileName: originalFileName || "unknown",
          storedFileName: storageResult.id,
          fileHash,
          mimeType,
          fileSize: file.length,
          filePath: storageResult.path,
          width: metadata?.width || null,
          height: metadata?.height || null,
          duration: metadata?.duration || null,
          aspectRatio,
          platformMetadata: metadata?.platformMetadata || null,
          storageProvider: process.env.STORAGE_TYPE === "s3" ? "s3" : "local",
          storageRegion: process.env.AWS_REGION,
          storageBucket: process.env.AWS_BUCKET_NAME,
        },
      });

      console.log(`[MediaService] New media file stored: ${mediaFile.id}`);

      return {
        id: mediaFile.id,
        fileName: mediaFile.fileName,
        storedFileName: mediaFile.storedFileName,
        fileHash: mediaFile.fileHash,
        mimeType: mediaFile.mimeType,
        fileSize: mediaFile.fileSize,
        filePath: mediaFile.filePath,
        width: mediaFile.width || undefined,
        height: mediaFile.height || undefined,
        duration: mediaFile.duration || undefined,
        aspectRatio: mediaFile.aspectRatio || undefined,
        platformMetadata: mediaFile.platformMetadata as any,
        storageProvider: mediaFile.storageProvider,
        storageRegion: mediaFile.storageRegion || undefined,
        storageBucket: mediaFile.storageBucket || undefined,
        deduplicated: false,
        socialAccountId: mediaFile.socialAccountId,
      };
    } catch (error) {
      console.error("[MediaService] Error storing media file:", error);
      throw new FileStorageError(
        `Failed to store media file: ${(error as Error).message}`,
        "MEDIA_STORE_ERROR"
      );
    }
  }

  /**
   * Gets media file details by ID
   */
  async getMediaFile(mediaFileId: string): Promise<MediaFileData | null> {
    try {
      const mediaFile = await prisma.media_files.findUnique({
        where: { id: mediaFileId },
      });

      if (!mediaFile || mediaFile.status !== "active") {
        return null;
      }

      return {
        id: mediaFile.id,
        fileName: mediaFile.fileName,
        storedFileName: mediaFile.storedFileName,
        fileHash: mediaFile.fileHash,
        mimeType: mediaFile.mimeType,
        fileSize: mediaFile.fileSize,
        filePath: mediaFile.filePath,
        width: mediaFile.width || undefined,
        height: mediaFile.height || undefined,
        duration: mediaFile.duration || undefined,
        aspectRatio: mediaFile.aspectRatio || undefined,
        platformMetadata: mediaFile.platformMetadata as any,
        storageProvider: mediaFile.storageProvider,
        storageRegion: mediaFile.storageRegion || undefined,
        storageBucket: mediaFile.storageBucket || undefined,
        socialAccountId: mediaFile.socialAccountId,
      };
    } catch (error) {
      console.error("[MediaService] Error getting media file:", error);
      return null;
    }
  }

  /**
   * Gets media file by stored filename for external access
   */
  async getMediaFileByStoredFilename(
    storedFilename: string
  ): Promise<MediaFileData | null> {
    try {
      const mediaFile = await prisma.media_files.findFirst({
        where: {
          storedFileName: storedFilename,
          status: "active",
        },
      });

      if (!mediaFile) {
        return null;
      }

      return {
        id: mediaFile.id,
        fileName: mediaFile.fileName,
        storedFileName: mediaFile.storedFileName,
        fileHash: mediaFile.fileHash,
        mimeType: mediaFile.mimeType,
        fileSize: mediaFile.fileSize,
        filePath: mediaFile.filePath,
        width: mediaFile.width || undefined,
        height: mediaFile.height || undefined,
        duration: mediaFile.duration || undefined,
        aspectRatio: mediaFile.aspectRatio || undefined,
        platformMetadata: mediaFile.platformMetadata as any,
        storageProvider: mediaFile.storageProvider,
        storageRegion: mediaFile.storageRegion || undefined,
        storageBucket: mediaFile.storageBucket || undefined,
        socialAccountId: mediaFile.socialAccountId,
      };
    } catch (error) {
      console.error(
        "[MediaService] Error getting media file by stored filename:",
        error
      );
      return null;
    }
  }

  /**
   * Gets media file content by media file ID
   */
  async getMediaFileContentById(
    mediaFileId: string
  ): Promise<{ content: Buffer | string; mimeType: string } | null> {
    try {
      const mediaFile = await this.getMediaFile(mediaFileId);

      if (!mediaFile) {
        return null;
      }

      // Get the file content from storage using stored filename directly
      const content = await storage.getFileByStoredFileName(
        mediaFile.storedFileName
      );

      return {
        content,
        mimeType: mediaFile.mimeType,
      };
    } catch (error) {
      console.error(
        "[MediaService] Error getting media file content by ID:",
        error
      );
      return null;
    }
  }

  /**
   * Gets media file content by stored filename for external access
   */
  async getMediaFileContent(
    storedFilename: string
  ): Promise<{ content: Buffer | string; mimeType: string } | null> {
    console.log({ storedFilename });
    try {
      const mediaFile = await this.getMediaFileByStoredFilename(storedFilename);

      if (!mediaFile) {
        return null;
      }

      // console.log("media file", mediaFile);

      // Get the file content from storage using stored filename directly
      const content = await storage.getFileByStoredFileName(
        mediaFile.storedFileName
      );

      return {
        content,
        mimeType: mediaFile.mimeType,
      };
    } catch (error) {
      console.error("[MediaService] Error getting media file content:", error);
      return null;
    }
  }

  /**
   * Gets multiple media files by stored filenames for external access
   */
  async getMediaFilesByStoredFilenames(
    storedFilenames: string[]
  ): Promise<MediaFileData[]> {
    try {
      const mediaFiles = await prisma.media_files.findMany({
        where: {
          storedFileName: { in: storedFilenames },
          status: "active",
        },
      });

      return mediaFiles.map((file) => ({
        id: file.id,
        fileName: file.fileName,
        storedFileName: file.storedFileName,
        fileHash: file.fileHash,
        mimeType: file.mimeType,
        fileSize: file.fileSize,
        filePath: file.filePath,
        width: file.width || undefined,
        height: file.height || undefined,
        duration: file.duration || undefined,
        aspectRatio: file.aspectRatio || undefined,
        platformMetadata: file.platformMetadata as any,
        storageProvider: file.storageProvider,
        storageRegion: file.storageRegion || undefined,
        storageBucket: file.storageBucket || undefined,
        socialAccountId: file.socialAccountId,
      }));
    } catch (error) {
      console.error(
        "[MediaService] Error getting media files by stored filenames:",
        error
      );
      return [];
    }
  }

  /**
   * Gets multiple media file contents by media file IDs
   */
  async getMediaFileContentsByIds(
    mediaFileIds: string[]
  ): Promise<{ id: string; content: string; mimeType: string }[]> {
    try {
      if (mediaFileIds.length === 0) {
        return [];
      }

      // Fetch all media files by IDs
      const mediaFiles = await prisma.media_files.findMany({
        where: {
          id: { in: mediaFileIds },
          status: "active",
        },
      });

      if (mediaFiles.length === 0) {
        return [];
      }

      // Fetch content for all files in parallel
      const contentPromises = mediaFiles.map(async (file) => {
        // Use the new getFileByStoredFileName method for both S3 and local storage
        const content = await storage.getFileByStoredFileName(
          file.storedFileName
        );

        console.log("File content: ", file);

        // Convert content to base64 and include MIME type in data URL format
        const base64Data = Buffer.from(content).toString("base64");
        const dataUrl = `data:${file.mimeType};base64,${base64Data}`;

        return {
          id: file.id,
          content: dataUrl,
          mimeType: file.mimeType,
        };
      });

      return await Promise.all(contentPromises);
    } catch (error) {
      console.error(
        "[MediaService] Error getting media file contents by IDs:",
        error
      );
      return [];
    }
  }

  /**
   * Gets multiple media file contents by stored filenames
   */
  async getMediaFileContentsByStoredFileNames(
    storedFileNames: string[]
  ): Promise<{ storedFileName: string; content: string; mimeType: string }[]> {
    try {
      if (storedFileNames.length === 0) {
        return [];
      }

      // Fetch all media files by storedFileName
      const mediaFiles = await prisma.media_files.findMany({
        where: {
          storedFileName: { in: storedFileNames },
          status: "active",
        },
      });

      if (mediaFiles.length === 0) {
        return [];
      }

      // Fetch content for all files in parallel
      const contentPromises = mediaFiles.map(async (file) => {
        // Use the new getFileByStoredFileName method for both S3 and local storage
        const content = await storage.getFileByStoredFileName(file.storedFileName);

        // Convert content to base64 and include MIME type in data URL format
        const base64Data = Buffer.from(content).toString("base64");
        const dataUrl = `data:${file.mimeType};base64,${base64Data}`;

        return {
          storedFileName: file.storedFileName,
          content: dataUrl,
          mimeType: file.mimeType,
        };
      });

      return await Promise.all(contentPromises);
    } catch (error) {
      console.error(
        "[MediaService] Error getting media file contents by stored filenames:",
        error
      );
      return [];
    }
  }

  /**
   * Gets multiple media file contents by stored filenames for external access
   */
  async getMediaFileContents(
    storedFilenames: string[]
  ): Promise<
    { filename: string; content: Buffer | string; mimeType: string }[]
  > {
    try {
      const mediaFiles =
        await this.getMediaFilesByStoredFilenames(storedFilenames);

      if (mediaFiles.length === 0) {
        return [];
      }

      // Group by socialAccountId for efficient batch fetching
      const filesByAccount = new Map<
        string,
        { filename: string; storedFileName: string; mimeType: string }[]
      >();

      mediaFiles.forEach((file) => {
        const accountFiles =
          filesByAccount.get(
            file.storageProvider === "s3" ? "s3" : file.socialAccountId
          ) || [];
        accountFiles.push({
          filename: file.storedFileName,
          storedFileName: file.storedFileName,
          mimeType: file.mimeType,
        });
        filesByAccount.set(
          file.storageProvider === "s3" ? "s3" : file.socialAccountId,
          accountFiles
        );
      });

      // Fetch all files in parallel
      const results: {
        filename: string;
        content: Buffer | string;
        mimeType: string;
      }[] = [];

      for (const [accountId, files] of filesByAccount) {
        const storedFileNames = files.map((f) => f.storedFileName);
        const contents = await storage.getFiles(accountId, storedFileNames);

        files.forEach((file, index) => {
          results.push({
            filename: file.filename,
            content: contents[index],
            mimeType: file.mimeType,
          });
        });
      }

      return results;
    } catch (error) {
      console.error("[MediaService] Error getting media file contents:", error);
      return [];
    }
  }

  /**
   * Deletes a media file from storage and database
   */
  async deleteMediaFile(mediaFileId: string): Promise<void> {
    try {
      // Get file details for storage deletion
      const mediaFile = await prisma.media_files.findUnique({
        where: { id: mediaFileId },
      });

      if (!mediaFile) {
        console.log(`[MediaService] Media file ${mediaFileId} not found`);
        return;
      }

      // Delete from storage
      await storage.deleteFile(
        mediaFile.socialAccountId,
        mediaFile.storedFileName
      );

      // Mark as deleted in database
      await prisma.media_files.update({
        where: { id: mediaFileId },
        data: {
          status: "deleted",
          deletedAt: new Date(),
        },
      });

      console.log(
        `[MediaService] Media file ${mediaFileId} deleted successfully`
      );
    } catch (error) {
      console.error("[MediaService] Error deleting media file:", error);
      throw new Error(
        `Failed to delete media file: ${(error as Error).message}`
      );
    }
  }

  /**
   * Gets all media files for a social account
   */
  async getMediaFilesBySocialAccount(
    socialAccountId: string
  ): Promise<MediaFileData[]> {
    try {
      const mediaFiles = await prisma.media_files.findMany({
        where: {
          socialAccountId,
          status: "active",
        },
        orderBy: { createdAt: "desc" },
      });

      return mediaFiles.map((file) => ({
        id: file.id,
        fileName: file.fileName,
        storedFileName: file.storedFileName,
        fileHash: file.fileHash,
        mimeType: file.mimeType,
        fileSize: file.fileSize,
        filePath: file.filePath,
        width: file.width || undefined,
        height: file.height || undefined,
        duration: file.duration || undefined,
        aspectRatio: file.aspectRatio || undefined,
        platformMetadata: file.platformMetadata as any,
        storageProvider: file.storageProvider,
        storageRegion: file.storageRegion || undefined,
        storageBucket: file.storageBucket || undefined,
        socialAccountId: file.socialAccountId,
      }));
    } catch (error) {
      console.error("[MediaService] Error getting media files:", error);
      return [];
    }
  }

  /**
   * Updates media file metadata
   */
  async updateMediaFileMetadata(
    mediaFileId: string,
    metadata: {
      width?: number;
      height?: number;
      duration?: number;
      platformMetadata?: any;
    }
  ): Promise<void> {
    try {
      await prisma.media_files.update({
        where: { id: mediaFileId },
        data: {
          width: metadata.width,
          height: metadata.height,
          duration: metadata.duration,
          platformMetadata: metadata.platformMetadata,
          aspectRatio:
            metadata.width && metadata.height
              ? metadata.width / metadata.height
              : undefined,
        },
      });
    } catch (error) {
      console.error(
        "[MediaService] Error updating media file metadata:",
        error
      );
      throw new Error(
        `Failed to update media file metadata: ${(error as Error).message}`
      );
    }
  }
}

// Export singleton instance
export const mediaService = new MediaService();
