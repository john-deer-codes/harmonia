// lib/auth/twitter.ts
import { TwitterApi } from "twitter-api-v2";
import { getSession } from "../session";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prismaDb } from "../db/prisma_service";

interface OAuth2State {
  oauth1Token: string;
  oauth1Secret: string;
  codeVerifier: string;
  state: string;
}

// Helper function to safely parse JSON
function safeJSONParse(str: string) {
  try {
    return JSON.parse(str);
  } catch (e) {
    console.error("JSON Parse Error:", e);
    console.error("Attempted to parse:", str);
    return null;
  }
}

// CONSISTENT SCOPES - use this everywhere
export const TWITTER_SCOPES = [
  "tweet.read",
  "tweet.write",
  "tweet.moderate.write",
  "users.read",
  "follows.read",
  "follows.write",
  "offline.access",
  "like.read",
  "like.write",
];

async function setAuthStateCookie(stateData: OAuth2State) {
  try {
    const cookieStore = cookies();
    const serializedData = JSON.stringify(stateData);

    cookieStore.set("twitter_auth_state", serializedData, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 3600,
    });
  } catch (e) {
    console.error("Error setting auth state cookie:", e);
    throw e;
  }
}

export async function initiateTwitterAuth(request: NextRequest) {
  try {
    const oauth1Client = new TwitterApi({
      appKey: process.env.TWITTER_API_KEY!,
      appSecret: process.env.TWITTER_API_SECRET!,
    });

    const oauth1AuthLink = await oauth1Client.generateAuthLink(
      `${process.env.NEXT_PUBLIC_BASE_URL}/api/auth/twitter/oauth1/callback`,
      { linkMode: "authorize" }
    );

    const oauth2Client = new TwitterApi({
      clientId: process.env.TWITTER_CLIENT_ID!,
      clientSecret: process.env.TWITTER_CLIENT_SECRET!,
    });

    const {
      url: oauth2Url,
      state,
      codeVerifier,
    } = oauth2Client.generateOAuth2AuthLink(
      `${process.env.NEXT_PUBLIC_BASE_URL}/api/auth/twitter/oauth2/callback`,
      {
        scope: TWITTER_SCOPES,
      }
    );

    // Create and store state data
    const stateData: OAuth2State = {
      oauth1Token: oauth1AuthLink.oauth_token,
      oauth1Secret: oauth1AuthLink.oauth_token_secret,
      codeVerifier,
      state,
    };

    await setAuthStateCookie(stateData);

    // Return the auth URL
    return NextResponse.json({
      url: oauth1AuthLink.url,
    });
  } catch (error) {
    console.error("Error initiating Twitter auth:", error);
    return NextResponse.json(
      { error: "Failed to initiate Twitter authentication" },
      { status: 500 }
    );
  }
}

export async function handleOAuth1Callback(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const oauth_token = searchParams.get("oauth_token");
    const oauth_verifier = searchParams.get("oauth_verifier");

    if (!oauth_token || !oauth_verifier) {
      throw new Error("Missing OAuth 1.0a tokens");
    }

    const cookieStore = cookies();
    const stateCookie = cookieStore.get("twitter_auth_state");

    if (!stateCookie?.value) {
      throw new Error("No state data found");
    }

    const stateData = safeJSONParse(stateCookie.value);

    // console.log(" about to log stuff for issues");
    // console.dir(stateData, { depth: null });
    // console.dir(oauth_token, { depth: null });

    if (!stateData || stateData.oauth1Token !== oauth_token) {
      throw new Error("Invalid state or OAuth1 token mismatch");
    }

    const oauth1Client = new TwitterApi({
      appKey: process.env.TWITTER_API_KEY!,
      appSecret: process.env.TWITTER_API_SECRET!,
      accessToken: oauth_token,
      accessSecret: stateData.oauth1Secret,
    });

    const { accessToken: oauth1AccessToken, accessSecret: oauth1AccessSecret } =
      await oauth1Client.login(oauth_verifier);

    // Update state data
    const updatedStateData: OAuth2State = {
      ...stateData,
      oauth1Token: oauth1AccessToken,
      oauth1Secret: oauth1AccessSecret,
    };

    await setAuthStateCookie(updatedStateData);

    const oauth2Client = new TwitterApi({
      clientId: process.env.TWITTER_CLIENT_ID!,
      clientSecret: process.env.TWITTER_CLIENT_SECRET!,
    });

    // Generate OAuth 2.0 auth link using just the necessary parameters
    const { url, codeVerifier, state } = oauth2Client.generateOAuth2AuthLink(
      `${process.env.NEXT_PUBLIC_BASE_URL}/api/auth/twitter/oauth2/callback`,
      {
        scope: TWITTER_SCOPES,
        state: stateData.state,
      }
    );

    // Store verifier and state in session with enhanced validation
    const session = await getSession(request);
    if (!codeVerifier || !state) {
      throw new Error("Failed to generate authentication parameters");
    }

    session.set("codeVerifier", codeVerifier);
    session.set("state", state);

    return NextResponse.redirect(url);
  } catch (error) {
    console.error("Error handling OAuth 1.0a callback:", error);
    return NextResponse.redirect(
      `${
        process.env.NEXT_PUBLIC_BASE_URL
      }/auth/error?error=OAuth1Failed&message=${
        error instanceof Error ? error.message : "Unknown error"
      }`
    );
  }
}

export async function handleOAuth2Callback(request: NextRequest) {
  try {
    // console.log("🔍 Callback Route Hit");
    // console.log("Full URL:", request.url);

    const searchParams = request.nextUrl.searchParams;
    const state = searchParams.get("state");
    const code = searchParams.get("code");

    const session = await getSession(request);

    const codeVerifier = session.get("codeVerifier");
    const sessionState = session.get("state");

    // Retrieve the return URL from cookies
    const returnUrl = request.cookies.get("returnUrl")?.value || "/onboarding";

    if (!codeVerifier || !state || !sessionState || !code) {
      console.error(
        "❌ Authentication Failed: Missing Parameters {OAuth 2.0 state or code}",
        {
          codeVerifier: !!codeVerifier,
          state: !!state,
          sessionState: !!sessionState,
          code: !!code,
        }
      );

      return new NextResponse("Authentication failed: Missing parameters", {
        status: 400,
      });
    }

    // just added
    if (state !== sessionState) {
      console.error("❌ State Mismatch", {
        expectedState: sessionState,
        receivedState: state,
      });

      return new NextResponse("Authentication failed: Invalid state", {
        status: 400,
      });
    }

    const cookieStore = cookies();
    const stateCookie = cookieStore.get("twitter_auth_state");

    if (!stateCookie?.value) {
      throw new Error("No state data found");
    }

    const stateData = safeJSONParse(stateCookie.value);

    if (!stateData || stateData.state !== state) {
      throw new Error("Invalid state");
    }

    console.log("🔐 Attempting OAuth Login");
    const oauth2Client = new TwitterApi({
      clientId: process.env.TWITTER_CLIENT_ID!,
      clientSecret: process.env.TWITTER_CLIENT_SECRET!,
    });

    console.log("success setting up oauth 2.0 client");
    const {
      accessToken: oauth2AccessToken,
      refreshToken: oauth2RefreshToken,
      expiresIn,
    } = await oauth2Client.loginWithOAuth2({
      code,
      // codeVerifier: stateData.codeVerifier,
      codeVerifier,
      redirectUri: `${process.env.NEXT_PUBLIC_BASE_URL}/api/auth/twitter/oauth2/callback`,
    });

    console.log("🎉 OAuth Login Successful");

    // Get user data
    const loggedClient = new TwitterApi(oauth2AccessToken);
    const { data: userData } = await loggedClient.v2.me({
      "user.fields": [
        "name",
        "username",
        "profile_image_url",
        "verified",
        "verified_type",
        "profile_banner_url",
        "public_metrics",
      ],
    });

    // Add this new code to create/update user record
    await prismaDb.user_tokens.upsert({
      where: { userId: userData.id },
      update: {
        accessToken: oauth2AccessToken,
        refreshToken: oauth2RefreshToken,
        expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
        username: userData.username,
        name: userData.name,
        profileImageUrl: userData.profile_image_url || null,
        verified: userData.verified || false,
        verifiedType: userData.verified_type,
        followerCount: userData.public_metrics?.followers_count,
        followingCount: userData.public_metrics?.following_count,
      },
      create: {
        userId: userData.id,
        accessToken: oauth2AccessToken,
        refreshToken: oauth2RefreshToken!,
        expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
        username: userData.username,
        name: userData.name,
        profileImageUrl: userData.profile_image_url || null,
        verified: userData.verified || false,
        verifiedType: userData.verified_type,
        followerCount: userData.public_metrics?.followers_count,
        followingCount: userData.public_metrics?.following_count,
        createdAt: new Date().toISOString(),
      },
    });

    // Create session data
    const sessionData = {
      tokens: {
        accessToken: oauth2AccessToken,
        refreshToken: oauth2RefreshToken,
        expiresAt: Date.now() + expiresIn * 1000,
        oauth1AccessToken: stateData.oauth1Token,
        oauth1AccessSecret: stateData.oauth1Secret,
      },
      userData,
    };

    // Set session cookie
    cookieStore.set("twitter_session", JSON.stringify(sessionData), {
      httpOnly: true,
      value: JSON.stringify(sessionData),
      expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });

    await session.update("twitter_session", JSON.stringify(sessionData));

    // Clean up state cookie
    cookieStore.delete("twitter_auth_state");

    // Redirect to the stored return URL or default
    const redirectUrl = new URL(returnUrl, request.url);
    console.log("🚀 Redirecting to:", redirectUrl.toString());

    return NextResponse.redirect(redirectUrl);
  } catch (error: any) {
    console.error("Error handling OAuth 2.0 callback:", error);
    return NextResponse.redirect(
      `${
        process.env.NEXT_PUBLIC_BASE_URL
      }/auth/error?error=OAuth2Failed&message=${
        error.message || "Unknown error"
      }`
    );
  }
}

// // lib/auth/twitter.ts - FIXED VERSION
// import { TwitterApi } from "twitter-api-v2";
// import { getSession } from "../session";
// import { NextRequest, NextResponse } from "next/server";
// import { cookies } from "next/headers";
// import { prismaDb } from "../db/prisma_service";

// interface OAuth2State {
//   oauth1Token: string;
//   oauth1Secret: string;
//   codeVerifier: string;
//   state: string;
// }

// // Export the scopes so route.ts can use them
// export const TWITTER_SCOPES = [
//   "tweet.read",
//   "tweet.write",
//   "tweet.moderate.write",
//   "users.read",
//   "follows.read",
//   "follows.write",
//   "offline.access",
//   "like.read",
//   "like.write",
// ];

// // Helper function to safely parse JSON
// function safeJSONParse(str: string) {
//   try {
//     return JSON.parse(str);
//   } catch (e) {
//     console.error("JSON Parse Error:", e);
//     return null;
//   }
// }

// async function setAuthStateCookie(stateData: OAuth2State) {
//   try {
//     const cookieStore = cookies();
//     const serializedData = JSON.stringify(stateData);

//     cookieStore.set("twitter_auth_state", serializedData, {
//       httpOnly: true,
//       secure: process.env.NODE_ENV === "production",
//       sameSite: "lax",
//       path: "/",
//       maxAge: 3600,
//     });
//   } catch (e) {
//     console.error("Error setting auth state cookie:", e);
//     throw e;
//   }
// }

// export async function initiateTwitterAuth(request: NextRequest) {
//   try {
//     console.log("🚀 Starting Twitter OAuth flow...");

//     const oauth1Client = new TwitterApi({
//       appKey: process.env.TWITTER_API_KEY!,
//       appSecret: process.env.TWITTER_API_SECRET!,
//     });

//     const oauth1AuthLink = await oauth1Client.generateAuthLink(
//       `${process.env.NEXT_PUBLIC_BASE_URL}/api/auth/twitter/oauth1/callback`,
//       { linkMode: "authorize" }
//     );

//     const oauth2Client = new TwitterApi({
//       clientId: process.env.TWITTER_CLIENT_ID!,
//       clientSecret: process.env.TWITTER_CLIENT_SECRET!,
//     });

//     // Generate OAuth2 auth link ONCE - this creates the code challenge
//     const {
//       url: oauth2Url,
//       state,
//       codeVerifier,
//     } = oauth2Client.generateOAuth2AuthLink(
//       `${process.env.NEXT_PUBLIC_BASE_URL}/api/auth/twitter/oauth2/callback`,
//       { scope: TWITTER_SCOPES }
//     );

//     console.log("✅ Generated OAuth params:", {
//       state: state.substring(0, 10) + "...",
//       codeVerifierLength: codeVerifier.length,
//       oauth1Token: oauth1AuthLink.oauth_token.substring(0, 10) + "...",
//     });

//     // Create and store state data
//     const stateData: OAuth2State = {
//       oauth1Token: oauth1AuthLink.oauth_token,
//       oauth1Secret: oauth1AuthLink.oauth_token_secret,
//       codeVerifier, // Store the ORIGINAL verifier
//       state,
//     };

//     await setAuthStateCookie(stateData);

//     // Also store in session as backup
//     const session = await getSession(request);
//     await session.set("twitter_auth_state", JSON.stringify(stateData));

//     console.log("✅ State stored successfully");

//     // Return the OAuth1 URL to start the flow
//     return NextResponse.json({
//       url: oauth1AuthLink.url,
//     });
//   } catch (error) {
//     console.error("Error initiating Twitter auth:", error);
//     return NextResponse.json(
//       { error: "Failed to initiate Twitter authentication" },
//       { status: 500 }
//     );
//   }
// }

// export async function handleOAuth1Callback(request: NextRequest) {
//   try {
//     console.log("🔄 Handling OAuth 1.0a callback...");

//     const searchParams = request.nextUrl.searchParams;
//     const oauth_token = searchParams.get("oauth_token");
//     const oauth_verifier = searchParams.get("oauth_verifier");

//     if (!oauth_token || !oauth_verifier) {
//       throw new Error("Missing OAuth 1.0a tokens");
//     }

//     const cookieStore = cookies();
//     const stateCookie = cookieStore.get("twitter_auth_state");

//     if (!stateCookie?.value) {
//       throw new Error("No state data found");
//     }

//     const stateData = safeJSONParse(stateCookie.value);

//     if (!stateData || stateData.oauth1Token !== oauth_token) {
//       throw new Error("Invalid state or OAuth1 token mismatch");
//     }

//     console.log("✅ State validation passed");

//     const oauth1Client = new TwitterApi({
//       appKey: process.env.TWITTER_API_KEY!,
//       appSecret: process.env.TWITTER_API_SECRET!,
//       accessToken: oauth_token,
//       accessSecret: stateData.oauth1Secret,
//     });

//     const { accessToken: oauth1AccessToken, accessSecret: oauth1AccessSecret } =
//       await oauth1Client.login(oauth_verifier);

//     console.log("✅ OAuth 1.0a login successful");

//     // Update state data with OAuth1 credentials
//     const updatedStateData: OAuth2State = {
//       ...stateData,
//       oauth1Token: oauth1AccessToken,
//       oauth1Secret: oauth1AccessSecret,
//     };

//     await setAuthStateCookie(updatedStateData);

//     // Store session data for OAuth2 callback
//     const session = await getSession(request);
//     await session.set("codeVerifier", stateData.codeVerifier); // Use ORIGINAL verifier
//     await session.set("state", stateData.state); // Use ORIGINAL state

//     // BUILD the OAuth2 URL manually using the ORIGINAL state
//     // DO NOT call generateOAuth2AuthLink again - it creates a new verifier!
//     const oauth2Params = new URLSearchParams({
//       response_type: "code",
//       client_id: process.env.TWITTER_CLIENT_ID!,
//       redirect_uri: `${process.env.NEXT_PUBLIC_BASE_URL}/api/auth/twitter/oauth2/callback`,
//       scope: TWITTER_SCOPES.join(" "),
//       state: stateData.state, // Use ORIGINAL state
//       code_challenge: stateData.codeVerifier, // This should be the code challenge, not verifier
//       code_challenge_method: "S256",
//     });

//     // Actually, we need to build the code challenge from the verifier
//     // Let's use the twitter-api-v2 client to get the correct URL format
//     const oauth2Client = new TwitterApi({
//       clientId: process.env.TWITTER_CLIENT_ID!,
//       clientSecret: process.env.TWITTER_CLIENT_SECRET!,
//     });

//     // We need to manually construct the URL with our existing state
//     const baseUrl = "https://twitter.com/i/oauth2/authorize";
//     const crypto = await import("crypto");
//     const codeChallenge = crypto
//       .createHash("sha256")
//       .update(stateData.codeVerifier)
//       .digest("base64url");

//     const finalParams = new URLSearchParams({
//       response_type: "code",
//       client_id: process.env.TWITTER_CLIENT_ID!,
//       redirect_uri: `${process.env.NEXT_PUBLIC_BASE_URL}/api/auth/twitter/oauth2/callback`,
//       scope: TWITTER_SCOPES.join(" "),
//       state: stateData.state,
//       code_challenge: codeChallenge,
//       code_challenge_method: "S256",
//     });

//     const oauth2Url = `${baseUrl}?${finalParams.toString()}`;

//     console.log("🔄 Redirecting to OAuth 2.0 with original parameters...");
//     return NextResponse.redirect(oauth2Url);
//   } catch (error) {
//     console.error("❌ Error handling OAuth 1.0a callback:", error);
//     return NextResponse.redirect(
//       `${process.env.NEXT_PUBLIC_BASE_URL}/auth/error?error=OAuth1Failed&message=${
//         error instanceof Error ? error.message : "Unknown error"
//       }`
//     );
//   }
// }

// export async function handleOAuth2Callback(request: NextRequest) {
//   try {
//     console.log("🔄 Handling OAuth 2.0 callback...");

//     const searchParams = request.nextUrl.searchParams;
//     const state = searchParams.get("state");
//     const code = searchParams.get("code");
//     const error = searchParams.get("error");

//     if (error) {
//       throw new Error(`OAuth error: ${error}`);
//     }

//     const session = await getSession(request);
//     const codeVerifier = session.get("codeVerifier");
//     const sessionState = session.get("state");

//     // Retrieve the return URL from cookies
//     const returnUrl = request.cookies.get("returnUrl")?.value || "/onboarding";

//     if (!codeVerifier || !state || !sessionState || !code) {
//       console.error("❌ Authentication Failed: Missing Parameters", {
//         codeVerifier: !!codeVerifier,
//         state: !!state,
//         sessionState: !!sessionState,
//         code: !!code,
//       });

//       return new NextResponse("Authentication failed: Missing parameters", {
//         status: 400,
//       });
//     }

//     if (state !== sessionState) {
//       console.error("❌ State Mismatch", {
//         expectedState: sessionState,
//         receivedState: state,
//       });

//       return new NextResponse("Authentication failed: Invalid state", {
//         status: 400,
//       });
//     }

//     const cookieStore = cookies();
//     const stateCookie = cookieStore.get("twitter_auth_state");

//     if (!stateCookie?.value) {
//       throw new Error("No state data found");
//     }

//     const stateData = safeJSONParse(stateCookie.value);

//     if (!stateData || stateData.state !== state) {
//       throw new Error("Invalid state");
//     }

//     console.log("✅ All validation passed, exchanging code for tokens...");
//     console.log("Using codeVerifier length:", codeVerifier.length);

//     const oauth2Client = new TwitterApi({
//       clientId: process.env.TWITTER_CLIENT_ID!,
//       clientSecret: process.env.TWITTER_CLIENT_SECRET!,
//     });

//     const {
//       accessToken: oauth2AccessToken,
//       refreshToken: oauth2RefreshToken,
//       expiresIn,
//     } = await oauth2Client.loginWithOAuth2({
//       code,
//       codeVerifier, // Use the ORIGINAL verifier from the initial generation
//       redirectUri: `${process.env.NEXT_PUBLIC_BASE_URL}/api/auth/twitter/oauth2/callback`,
//     });

//     console.log("🎉 OAuth Login Successful");

//     // Get user data
//     const loggedClient = new TwitterApi(oauth2AccessToken);
//     const { data: userData } = await loggedClient.v2.me({
//       "user.fields": [
//         "name",
//         "username",
//         "profile_image_url",
//         "verified",
//         "verified_type",
//         "profile_banner_url",
//         "public_metrics",
//       ],
//     });

//     console.log("✅ User data retrieved for:", userData.username);

//     // Save to database
//     await prismaDb.user_tokens.upsert({
//       where: { userId: userData.id },
//       update: {
//         accessToken: oauth2AccessToken,
//         refreshToken: oauth2RefreshToken,
//         expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
//         username: userData.username,
//         name: userData.name,
//         profileImageUrl: userData.profile_image_url || null,
//         verified: userData.verified || false,
//         verifiedType: userData.verified_type,
//         followerCount: userData.public_metrics?.followers_count,
//         followingCount: userData.public_metrics?.following_count,
//       },
//       create: {
//         userId: userData.id,
//         accessToken: oauth2AccessToken,
//         refreshToken: oauth2RefreshToken!,
//         expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
//         username: userData.username,
//         name: userData.name,
//         profileImageUrl: userData.profile_image_url || null,
//         verified: userData.verified || false,
//         verifiedType: userData.verified_type,
//         followerCount: userData.public_metrics?.followers_count,
//         followingCount: userData.public_metrics?.following_count,
//         createdAt: new Date().toISOString(),
//       },
//     });

//     // Create session data with BOTH OAuth 1.0a and 2.0 tokens
//     const sessionData = {
//       tokens: {
//         accessToken: oauth2AccessToken,
//         refreshToken: oauth2RefreshToken,
//         expiresAt: Date.now() + expiresIn * 1000,
//         oauth1AccessToken: stateData.oauth1Token,
//         oauth1AccessSecret: stateData.oauth1Secret,
//       },
//       userData,
//     };

//     // Set session cookie
//     cookieStore.set("twitter_session", JSON.stringify(sessionData), {
//       httpOnly: true,
//       expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
//       secure: process.env.NODE_ENV === "production",
//       sameSite: "lax",
//       path: "/",
//       maxAge: 7 * 24 * 60 * 60,
//     });

//     await session.update("twitter_session", JSON.stringify(sessionData));

//     // Clean up state cookie
//     cookieStore.delete("twitter_auth_state");
//     // session.delete("codeVerifier");
//     // session.delete("state");
//     // session.delete("twitter_auth_state");

//     // Redirect to the stored return URL or default
//     const redirectUrl = new URL(returnUrl, request.url);
//     console.log(
//       "🚀 Authentication complete! Redirecting to:",
//       redirectUrl.toString()
//     );

//     return NextResponse.redirect(redirectUrl);
//   } catch (error: any) {
//     console.error("❌ Error handling OAuth 2.0 callback:", error);
//     console.error("Error details:", {
//       message: error.message,
//       data: error.data,
//       code: error.code,
//     });

//     return NextResponse.redirect(
//       `${process.env.NEXT_PUBLIC_BASE_URL}/auth/error?error=OAuth2Failed&message=${
//         error.message || "Unknown error"
//       }`
//     );
//   }
// }
