# Authentication Migration Guide: Twitter → Google + Multi-Platform

This guide outlines the migration from Twitter-based authentication to Google-based authentication with Twitter as a connected social account.

## Overview of Changes

### Before (Current State)

- **Primary Auth**: Twitter OAuth
- **Session**: `twitter_session` cookie
- **Database**: `user_tokens` table with Twitter-specific fields
- **User ID**: Twitter user ID

### After (Target State)

- **Primary Auth**: Google OAuth
- **Session**: `user_session` cookie
- **Database**: New `users` and `social_accounts` tables
- **User ID**: Google-based user ID (email)
- **Social Accounts**: Twitter, LinkedIn, TikTok, etc. as connected accounts

## Implementation Steps

### Phase 1: Infrastructure Setup ✅

1. **Google Authentication Service** - `src/lib/auth/google.ts`

   - OAuth 2.0 flow implementation
   - Token exchange and refresh
   - User profile retrieval

2. **API Routes** - `src/app/api/auth/google/`

   - `/route.ts` - Initiate Google OAuth
   - `/callback/route.ts` - Handle OAuth callback

3. **UI Components** - `src/components/auth/google.tsx`

   - Google sign-in page with proper branding
   - Error handling and loading states

4. **Social Accounts Service** - `src/lib/social-accounts.ts`

   - Multi-provider account management
   - Connect/disconnect functionality
   - Default account selection

5. **Middleware Updates** - `src/middleware.ts`
   - Support both session types during migration
   - Updated route protection

### Phase 2: Database Migration (TODO)

1. **Create New Tables**

   ```sql
   -- Run these migrations
   CREATE TABLE users (
     id TEXT PRIMARY KEY,
     email TEXT UNIQUE NOT NULL,
     name TEXT NOT NULL,
     profile_image_url TEXT,
     email_verified BOOLEAN DEFAULT FALSE,
     timezone TEXT DEFAULT 'UTC',
     content_preferences JSON,
     onboarding_completed BOOLEAN DEFAULT FALSE,
     created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
     updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
   );

   CREATE TABLE social_accounts (
     id TEXT PRIMARY KEY,
     user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     provider TEXT NOT NULL,
     provider_user_id TEXT NOT NULL,
     username TEXT,
     display_name TEXT,
     profile_url TEXT,
     access_token TEXT NOT NULL,
     refresh_token TEXT,
     expires_at TIMESTAMP,
     metadata JSON,
     is_default BOOLEAN DEFAULT FALSE,
     is_active BOOLEAN DEFAULT TRUE,
     created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
     updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
     UNIQUE(provider, provider_user_id),
     UNIQUE(user_id, provider)
   );
   ```

2. **Data Migration Script**
   - Migrate existing Twitter users to new schema
   - Convert Twitter auth to connected social account
   - Update all foreign key references

### Phase 3: Environment Variables

Add to your `.env.local`:

```bash
# Google OAuth
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret

# Keep existing Twitter credentials for social account connections
TWITTER_API_KEY=your_twitter_api_key
TWITTER_API_SECRET=your_twitter_api_secret
TWITTER_CLIENT_ID=your_twitter_client_id
TWITTER_CLIENT_SECRET=your_twitter_client_secret
```

### Phase 4: Google Cloud Console Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing one
3. Enable Google+ API
4. Create OAuth 2.0 credentials
5. Add authorized redirect URIs:
   - `http://localhost:3000/api/auth/google/callback` (development)
   - `https://yourdomain.com/api/auth/google/callback` (production)

### Phase 5: User Experience Flow

#### New User Journey

1. Visit `/auth/signin`
2. Click "Continue with Google"
3. Complete Google OAuth
4. Redirected to onboarding
5. Optional: Connect social accounts (Twitter, LinkedIn, etc.)

#### Existing User Migration

1. Display migration notice
2. Prompt to sign in with Google
3. Link existing Twitter account as social account
4. Preserve all user data and content

## API Endpoints

### Authentication

- `GET /api/auth/google` - Initiate Google OAuth
- `GET /api/auth/google/callback` - Handle OAuth callback
- `POST /api/auth/logout` - Sign out user

### Social Account Management

- `GET /api/auth/connect-twitter` - Get connected accounts
- `POST /api/auth/connect-twitter` - Connect Twitter account
- `POST /api/auth/disconnect-account` - Disconnect social account
- `POST /api/auth/set-default-account` - Set default posting account

## Migration Strategy

### Backward Compatibility

During the migration period, the system supports both authentication methods:

- Existing users can continue using Twitter auth
- New users sign up with Google
- Migration prompts guide users to the new system

### Data Preservation

- All existing content remains intact
- User preferences and settings are preserved
- Team memberships and collaborations continue

### Rollback Plan

If issues arise, we can:

1. Revert middleware to Twitter-only auth
2. Disable Google auth routes
3. Use database backups to restore previous state

## Testing Checklist

- [ ] Google OAuth flow works correctly
- [ ] Twitter connection as social account works
- [ ] Session management handles both auth types
- [ ] Protected routes work with both session types
- [ ] User data migration preserves all information
- [ ] Content posting works with connected Twitter accounts
- [ ] Onboarding flow guides users properly

## Future Enhancements

### Additional Social Platforms

1. **LinkedIn** - Professional content sharing
2. **TikTok** - Short-form video content
3. **Instagram** - Photo and story sharing
4. **YouTube** - Video publishing

### Advanced Features

- Cross-platform content adaptation
- Unified analytics across platforms
- Platform-specific content optimization
- Bulk social account management

## Security Considerations

1. **Token Management**

   - Secure storage of OAuth tokens
   - Proper token refresh mechanisms
   - Token encryption at rest

2. **Session Security**

   - HttpOnly cookies
   - Secure flag in production
   - Proper CSRF protection

3. **Data Protection**
   - User consent for data collection
   - Compliance with platform APIs
   - Regular security audits

## Deployment Steps

1. **Pre-deployment**

   - Set up Google OAuth credentials
   - Test authentication flows
   - Prepare migration scripts

2. **Deployment**

   - Deploy new authentication code
   - Run database migrations
   - Update environment variables

3. **Post-deployment**
   - Monitor authentication metrics
   - Assist users with migration
   - Address any issues promptly

## Support and Documentation

- Users will see migration notices in the app
- Help documentation updated with new flow
- Support team trained on new authentication system
- FAQ created for common migration questions
