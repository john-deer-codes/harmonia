// src/lib/storage/fileStorage.ts

import { mkdir, writeFile, readFile, readdir, unlink } from "fs/promises";
import { join, dirname } from "path";
import { exists } from "fs";
import { promisify } from "util";
import { randomUUID } from "crypto";
import {
  PutObjectCommand,
  S3Client,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";

const existsAsync = promisify(exists);

/**
 * Sanitizes a filename by removing spaces and special characters
 */
function sanitizeFilename(filename: string): string {
  return filename
    .replace(/\s+/g, "-") // Replace spaces with hyphens
    .replace(/[^a-zA-Z0-9.-]/g, "") // Remove special characters except dots and hyphens
    .replace(/--+/g, "-") // Replace multiple hyphens with single hyphen
    .replace(/^-+|-+$/g, ""); // Remove leading/trailing hyphens
}

/**
 * Validates file metadata before storage
 */
function validateFile(
  file: Buffer,
  mimeType: string,
  allowedTypes: string[],
  maxImageFileSize: number,
  maxVideoFileSize: number
): void {
  if (!allowedTypes.includes(mimeType.toLowerCase())) {
    throw new FileStorageError(
      `File type ${mimeType} not allowed`,
      "INVALID_FILE_TYPE"
    );
  }

  const isVideo = mimeType.startsWith("video/");
  const maxSize = isVideo ? maxVideoFileSize : maxImageFileSize;
  if (file.length > maxSize) {
    throw new FileStorageError(
      `File size exceeds maximum allowed size of ${maxSize} bytes`,
      "FILE_TOO_LARGE"
    );
  }
}

export class FileStorageError extends Error {
  constructor(
    message: string,
    public readonly code: string
  ) {
    super(message);
    this.name = "FileStorageError";
  }
}

export interface BaseStorageConfig {
  allowedTypes: string[];
  maxImageFileSize: number; // in bytes
  maxVideoFileSize: number; // in bytes
  type: "local" | "s3";
}

const defaultStorageConfig: BaseStorageConfig = {
  allowedTypes: [
    "image/jpeg",
    "image/png",
    "image/gif",
    "video/mp4",
    "video/quicktime",
  ],
  maxImageFileSize: 10 * 1024 * 1024, // 10MB
  maxVideoFileSize: 250 * 1024 * 1024, // 250MB
  type: "local",
};

export interface LocalStorageConfig extends BaseStorageConfig {
  type: "local";
  basePath: string;
}

export interface S3StorageConfig extends BaseStorageConfig {
  type: "s3";
  region: string;
  bucket: string;
}

export type StorageConfigType = LocalStorageConfig | S3StorageConfig;

export interface StorageResult {
  path: string;
  id: string;
  url?: string;
}

export interface StorageProvider {
  storeFile(
    userId: string,
    file: Buffer,
    mimeType: string,
    fileName?: string
  ): Promise<StorageResult>;
  getFile(userId: string, fileId: string): Promise<Buffer>;
  getFileByStoredFileName(storedFileName: string): Promise<Buffer>;
  getFiles(userId: string, fileIds: string[]): Promise<Buffer[]>;
  deleteFile(userId: string, fileId: string): Promise<void>;
}

export class FileStorage implements StorageProvider {
  private config: LocalStorageConfig;

  constructor(config: Partial<LocalStorageConfig> = {}) {
    if (!config.basePath) {
      throw new Error("basePath is required for FileStorage");
    }

    this.config = {
      ...defaultStorageConfig,
      ...config,
      type: "local",
      allowedTypes: (
        config.allowedTypes || defaultStorageConfig.allowedTypes
      ).map((type) => type.toLowerCase()),
    } as LocalStorageConfig;
  }

  /**
   * Ensures the user directory exists
   */
  private async ensureUserDirectory(userId: string): Promise<string> {
    const userDir = join(this.config.basePath, userId);
    const userDirExists = await existsAsync(userDir);

    if (!userDirExists) {
      await mkdir(userDir, { recursive: true });
    }

    return userDir;
  }

  /**
   * Stores a file in the user's directory
   */
  async storeFile(
    userId: string,
    file: Buffer,
    mimeType: string,
    fileName?: string
  ): Promise<StorageResult> {
    try {
      validateFile(
        file,
        mimeType,
        this.config.allowedTypes,
        this.config.maxImageFileSize,
        this.config.maxVideoFileSize
      );

      const userDir = await this.ensureUserDirectory(userId);

      const fileId = randomUUID();
      const extension = mimeType.split("/")[1] || "bin";

      // Sanitize the filename if provided
      const sanitizedFileName = fileName ? sanitizeFilename(fileName) : null;
      const storedFileName = sanitizedFileName
        ? `${fileId}-${sanitizedFileName}`
        : `${fileId}.${extension}`;

      const filePath = join(userDir, storedFileName);
      await writeFile(filePath, file);

      return {
        path: filePath,
        id: storedFileName,
      };
    } catch (error) {
      if (error instanceof FileStorageError) {
        throw error;
      }
      throw new FileStorageError(
        `Failed to store file: ${(error as Error).message}`,
        "FILE_STORE_ERROR"
      );
    }
  }

  /**
   * Retrieves a file from storage
   */
  async getFile(userId: string, fileId: string): Promise<Buffer> {
    const userDir = join(this.config.basePath, userId);

    try {
      // Use readdir instead of readFile to get directory contents
      const files = await readdir(userDir);
      const targetFile = files.find((file) => file.startsWith(fileId));

      if (!targetFile) {
        throw new FileStorageError("File not found", "FILE_NOT_FOUND");
      }

      const filePath = join(userDir, targetFile);
      return await readFile(filePath);
    } catch (error) {
      if (error instanceof FileStorageError) {
        throw error;
      }
      throw new FileStorageError(
        `Failed to retrieve file: ${(error as Error).message}`,
        "FILE_RETRIEVE_ERROR"
      );
    }
  }

  /**
   * Retrieves a file using the complete stored filename (no userId prefix)
   */
  async getFileByStoredFileName(storedFileName: string): Promise<Buffer> {
    try {
      const filePath = join(this.config.basePath, storedFileName);
      return await readFile(filePath);
    } catch (error) {
      throw new FileStorageError(
        `Failed to retrieve file: ${(error as Error).message}`,
        "FILE_RETRIEVE_ERROR"
      );
    }
  }

  /**
   * Retrieves multiple files from storage in parallel
   */
  async getFiles(userId: string, fileIds: string[]): Promise<Buffer[]> {
    const userDir = join(this.config.basePath, userId);

    try {
      // Get all files in the user directory
      const files = await readdir(userDir);

      // Create a map of fileId to actual filename for quick lookup
      const fileMap = new Map<string, string>();
      files.forEach((file) => {
        const fileId = file.split("-")[0]; // Extract UUID part
        fileMap.set(fileId, file);
      });

      // Fetch all files in parallel
      const filePromises = fileIds.map(async (fileId) => {
        const targetFile = fileMap.get(fileId);

        if (!targetFile) {
          throw new FileStorageError(
            `File not found: ${fileId}`,
            "FILE_NOT_FOUND"
          );
        }

        const filePath = join(userDir, targetFile);
        return await readFile(filePath);
      });

      return await Promise.all(filePromises);
    } catch (error) {
      if (error instanceof FileStorageError) {
        throw error;
      }
      throw new FileStorageError(
        `Failed to retrieve files: ${(error as Error).message}`,
        "FILE_RETRIEVE_ERROR"
      );
    }
  }

  /**
   * Deletes a file from storage
   */
  async deleteFile(userId: string, fileId: string): Promise<void> {
    const userDir = join(this.config.basePath, userId);

    try {
      const files = await readdir(userDir);
      const targetFile = files.find((file) => file.startsWith(fileId));

      if (!targetFile) {
        throw new FileStorageError("File not found", "FILE_NOT_FOUND");
      }

      const filePath = join(userDir, targetFile);
      await unlink(filePath);
    } catch (error) {
      if (error instanceof FileStorageError) {
        throw error;
      }
      throw new FileStorageError(
        `Failed to delete file: ${(error as Error).message}`,
        "FILE_DELETE_ERROR"
      );
    }
  }
}

export class S3Storage implements StorageProvider {
  private client: S3Client;
  private config: S3StorageConfig;

  constructor(config: Partial<S3StorageConfig> = {}) {
    if (!config.region || !config.bucket) {
      throw new Error("region and bucket are required for S3Storage");
    }

    this.config = {
      ...defaultStorageConfig,
      ...config,
      type: "s3",
      allowedTypes: (
        config.allowedTypes || defaultStorageConfig.allowedTypes
      ).map((type) => type.toLowerCase()),
    } as S3StorageConfig;

    this.client = new S3Client({ region: this.config.region });
  }

  private getKey(userId: string, fileId: string): string {
    return `${userId}/${fileId}`;
  }

  async storeFile(
    userId: string,
    file: Buffer,
    mimeType: string,
    fileName?: string
  ): Promise<StorageResult> {
    try {
      validateFile(
        file,
        mimeType,
        this.config.allowedTypes,
        this.config.maxImageFileSize,
        this.config.maxVideoFileSize
      );

      const fileId = randomUUID();
      const extension = mimeType.split("/")[1] || "bin";

      // Sanitize the filename if provided
      const sanitizedFileName = fileName ? sanitizeFilename(fileName) : null;
      const storedFileName = sanitizedFileName
        ? `${fileId}-${sanitizedFileName}`
        : `${fileId}.${extension}`;

      const key = this.getKey(userId, storedFileName);

      const command = new PutObjectCommand({
        Bucket: this.config.bucket,
        Key: key,
        Body: file,
        ContentType: mimeType,
      });

      await this.client.send(command);

      return {
        path: key,
        id: storedFileName,
      };
    } catch (error) {
      if (error instanceof FileStorageError) {
        throw error;
      }
      throw new FileStorageError(
        `Failed to store file: ${(error as Error).message}`,
        "FILE_STORE_ERROR"
      );
    }
  }

  async getFile(userId: string, fileId: string): Promise<Buffer> {
    try {
      const key = this.getKey(userId, fileId);
      const command = new GetObjectCommand({
        Bucket: this.config.bucket,
        Key: key,
      });

      const response = await this.client.send(command);
      
      if (!response.Body) {
        throw new FileStorageError("File not found", "FILE_NOT_FOUND");
      }

      // Convert the stream to a buffer
      const chunks: Uint8Array[] = [];
      const reader = response.Body.transformToWebStream().getReader();
      
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
      }
      
      const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
      const buffer = new Uint8Array(totalLength);
      let offset = 0;
      
      for (const chunk of chunks) {
        buffer.set(chunk, offset);
        offset += chunk.length;
      }
      
      return Buffer.from(buffer);
    } catch (error) {
      if (error instanceof FileStorageError) {
        throw error;
      }
      throw new FileStorageError(
        `Failed to retrieve file: ${(error as Error).message}`,
        "FILE_RETRIEVE_ERROR"
      );
    }
  }

  /**
   * Retrieves a file using the complete stored filename as S3 key (no userId prefix)
   */
  async getFileByStoredFileName(storedFileName: string): Promise<Buffer> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.config.bucket,
        Key: storedFileName, // Use storedFileName directly as S3 key
      });

      const response = await this.client.send(command);
      
      if (!response.Body) {
        throw new FileStorageError("File not found", "FILE_NOT_FOUND");
      }

      // Convert the stream to a buffer
      const chunks: Uint8Array[] = [];
      const reader = response.Body.transformToWebStream().getReader();
      
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
      }
      
      const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
      const buffer = new Uint8Array(totalLength);
      let offset = 0;
      
      for (const chunk of chunks) {
        buffer.set(chunk, offset);
        offset += chunk.length;
      }
      
      return Buffer.from(buffer);
    } catch (error) {
      if (error instanceof FileStorageError) {
        throw error;
      }
      throw new FileStorageError(
        `Failed to retrieve file: ${(error as Error).message}`,
        "FILE_RETRIEVE_ERROR"
      );
    }
  }

  async getFiles(userId: string, fileIds: string[]): Promise<Buffer[]> {
    try {
      // Fetch all files in parallel
      const filePromises = fileIds.map(async (fileId) => {
        return await this.getFile(userId, fileId);
      });

      return await Promise.all(filePromises);
    } catch (error) {
      if (error instanceof FileStorageError) {
        throw error;
      }
      throw new FileStorageError(
        `Failed to retrieve files: ${(error as Error).message}`,
        "FILE_RETRIEVE_ERROR"
      );
    }
  }

  async deleteFile(userId: string, fileId: string): Promise<void> {
    try {
      const key = this.getKey(userId, fileId);
      const command = new DeleteObjectCommand({
        Bucket: this.config.bucket,
        Key: key,
      });

      await this.client.send(command);
    } catch (error) {
      throw new FileStorageError(
        `Failed to delete file: ${(error as Error).message}`,
        "FILE_DELETE_ERROR"
      );
    }
  }
}

// Create and export default instances with common config
export const fileStorage = new FileStorage({
  basePath: process.env.STORAGE_BASE_PATH || "./public/media_uploads",
});

export const s3Storage = new S3Storage({
  region: process.env.AWS_REGION || "us-east-1",
  bucket: process.env.AWS_BUCKET_NAME || "harmonia-media",
});

// Export the appropriate storage provider based on environment
export const storage = (() => {
  const storageType = process.env.STORAGE_TYPE || "local";

  if (storageType === "s3") {
    return s3Storage;
  }

  return fileStorage;
})();
