// src/app/api/content/media/upload/route.ts

import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { fileStorage } from "@/lib/storage";
import { FileStorageError } from "@/lib/storage/errors";
import { getUserSocialAccounts } from "@/lib/social-accounts";

async function getUserId(): Promise<string | null> {
  const session = await getCurrentUser();
  return session?.user.id ?? null;
}

export async function POST(req: NextRequest) {
  try {
    const userId = await getUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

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
    const validSocialAccount = userSocialAccounts.find(
      (acc) => acc.id === socialAccountId
    );
    if (!validSocialAccount) {
      return NextResponse.json(
        { error: "Invalid socialAccountId" },
        { status: 403 }
      );
    }

    // Convert File to Buffer
    const buffer = Buffer.from(await file.arrayBuffer());

    // Store the file using socialAccountId
    const { id, path } = await fileStorage.storeFile(
      socialAccountId,
      buffer,
      file.type,
      file.name
    );

    // Return the file information
    return NextResponse.json({
      id,
      path,
      type: file.type,
      name: file.name,
    });
  } catch (error) {
    console.error("Error uploading file:", error);

    if (error instanceof FileStorageError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const userId = await getUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const fileId = searchParams.get("id");
    const socialAccountId = searchParams.get("socialAccountId");

    if (!fileId) {
      return NextResponse.json(
        { error: "No file ID provided" },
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
    const validSocialAccount = userSocialAccounts.find(
      (acc) => acc.id === socialAccountId
    );
    if (!validSocialAccount) {
      return NextResponse.json(
        { error: "Invalid socialAccountId" },
        { status: 403 }
      );
    }

    const fileData = await fileStorage.getFile(socialAccountId, fileId);

    // Create response with appropriate Content-Type
    return new NextResponse(fileData, {
      headers: {
        "Content-Type": "application/octet-stream",
      },
    });
  } catch (error) {
    console.error("Error retrieving file:", error);

    if (error instanceof FileStorageError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const userId = await getUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const fileId = searchParams.get("id");
    const socialAccountId = searchParams.get("socialAccountId");

    if (!fileId) {
      return NextResponse.json(
        { error: "No file ID provided" },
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
    const validSocialAccount = userSocialAccounts.find(
      (acc) => acc.id === socialAccountId
    );
    if (!validSocialAccount) {
      return NextResponse.json(
        { error: "Invalid socialAccountId" },
        { status: 403 }
      );
    }

    await fileStorage.deleteFile(socialAccountId, fileId);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting file:", error);

    if (error instanceof FileStorageError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
