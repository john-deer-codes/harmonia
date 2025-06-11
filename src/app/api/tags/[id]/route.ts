// app/api/tags/[id]/route.ts

import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";

// GET individual tag
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tag = await prismaDb.user_tags.findUnique({
      where: {
        id: params.id,
        userId: userData.userId,
      },
    });

    if (!tag) {
      return NextResponse.json({ error: "Tag not found" }, { status: 404 });
    }

    return NextResponse.json(tag);
  } catch (error) {
    console.error("Error fetching tag:", error);
    return NextResponse.json({ error: "Failed to fetch tag" }, { status: 500 });
  }
}

// // GET individual tag
// export async function GET(
//   req: NextRequest,
//   { params }: { params: { id: string } }
// ) {
//   try {
//     const userData = await getUserData(req);
//     if (!userData) {
//       return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
//     }

//     const tag = await prismaDb.user_tags.findUnique({
//       where: {
//         id: params.id,
//         userId: userData.userId,
//       },
//     });

//     if (!tag) {
//       return NextResponse.json({ error: "Tag not found" }, { status: 404 });
//     }

//     return NextResponse.json(tag);
//   } catch (error) {
//     console.error("Error fetching tag:", error);
//     return NextResponse.json({ error: "Failed to fetch tag" }, { status: 500 });
//   }
// }

// CREATE a new tag
export async function POST(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tagData = await req.json();
    const now = new Date().toISOString();

    // Create the tag
    const newTag = await prismaDb.user_tags.create({
      data: {
        ...tagData,
        userId: userData.userId,
        createdAt: tagData.createdAt || now,
        updatedAt: now,
      },
    });

    return NextResponse.json(newTag);
  } catch (error) {
    console.error("Error creating tag:", error);
    return NextResponse.json(
      { error: "Failed to create tag" },
      { status: 500 }
    );
  }
}

// UPDATE individual tag
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tagData = await req.json();
    const now = new Date().toISOString();

    // Check if tag exists and belongs to user
    const existingTag = await prismaDb.user_tags.findUnique({
      where: {
        id: params.id,
        userId: userData.userId,
      },
    });

    if (!existingTag) {
      return NextResponse.json({ error: "Tag not found" }, { status: 404 });
    }

    // Update the tag
    const updatedTag = await prismaDb.user_tags.update({
      where: { id: params.id },
      data: {
        ...tagData,
        updatedAt: tagData.updatedAt || now,
      },
    });

    return NextResponse.json(updatedTag);
  } catch (error) {
    console.error("Error updating tag:", error);
    return NextResponse.json(
      { error: "Failed to update tag" },
      { status: 500 }
    );
  }
}

// // UPDATE individual tag
// export async function PUT(
//   req: NextRequest,
//   { params }: { params: { id: string } }
// ) {
//   try {
//     const userData = await getUserData(req);
//     if (!userData) {
//       return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
//     }

//     const tagData = await req.json();
//     const now = new Date().toISOString();

//     // Check if tag exists and belongs to user
//     const existingTag = await prismaDb.user_tags.findUnique({
//       where: {
//         id: params.id,
//         userId: userData.userId,
//       },
//     });

//     if (!existingTag) {
//       return NextResponse.json({ error: "Tag not found" }, { status: 404 });
//     }

//     // Update the tag
//     const updatedTag = await prismaDb.user_tags.update({
//       where: { id: params.id },
//       data: {
//         ...tagData,
//         updatedAt: now,
//       },
//     });

//     return NextResponse.json(updatedTag);
//   } catch (error) {
//     console.error("Error updating tag:", error);
//     return NextResponse.json(
//       { error: "Failed to update tag" },
//       { status: 500 }
//     );
//   }
// }

// DELETE individual tag
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Start a transaction to handle related data
    await prismaDb.$transaction(async (tx) => {
      // First, update all slots that reference this tag
      await tx.user_slots.updateMany({
        where: {
          userId: userData.userId,
          tag: params.id,
        },
        data: {
          tag: null,
        },
      });

      // Then delete the tag
      await tx.user_tags.delete({
        where: {
          id: params.id,
          userId: userData.userId,
        },
      });
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting tag:", error);
    return NextResponse.json(
      { error: "Failed to delete tag" },
      { status: 500 }
    );
  }
}

// // DELETE individual tag
// export async function DELETE(
//   req: NextRequest,
//   { params }: { params: { id: string } }
// ) {
//   try {
//     const userData = await getUserData(req);
//     if (!userData) {
//       return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
//     }

//     // Check if tag exists and belongs to user
//     const existingTag = await prismaDb.user_tags.findUnique({
//       where: {
//         id: params.id,
//         userId: userData.userId,
//       },
//     });

//     if (!existingTag) {
//       return NextResponse.json({ error: "Tag not found" }, { status: 404 });
//     }

//     // Delete the tag
//     await prismaDb.user_tags.delete({
//       where: { id: params.id },
//     });

//     return NextResponse.json({ success: true });
//   } catch (error) {
//     console.error("Error deleting tag:", error);
//     return NextResponse.json(
//       { error: "Failed to delete tag" },
//       { status: 500 }
//     );
//   }
// }
