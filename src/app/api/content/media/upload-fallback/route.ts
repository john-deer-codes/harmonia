// Fallback upload route with Edge Runtime (higher limits)
import { NextRequest, NextResponse } from "next/server";

export const runtime = 'edge';

export async function POST(req: NextRequest) {
  try {
    console.log("Using fallback upload route");
    
    // For now, just return an error directing to fix CORS
    return NextResponse.json({
      error: "Please configure S3 CORS first. See s3-cors-config.json in your project root and apply it to your S3 bucket."
    }, { status: 400 });
    
  } catch (error) {
    return NextResponse.json({
      error: "Upload failed"
    }, { status: 500 });
  }
}