# NEXOR CHAT — Sketchware Pro / Android Java 7

The website and Android client use the same Supabase project and the same Auth users, PostgreSQL tables, RLS policies and Realtime publication.

## Connection

- Supabase URL: https://xupptsvdkrwzggptsqlv.supabase.co
- Public publishable key: the constant NexorApi.PUBLISHABLE_KEY in android/NexorApi.java
- Never put a service_role, secret key, database password or SMS-provider secret in an APK.

## Supabase SMS setup

Real SMS delivery needs the Phone provider enabled in Supabase Auth and credentials from a supported SMS gateway. Without that provider setup, requestPhoneOtp correctly returns an Auth error; it does not display a fake code.

In Supabase Dashboard:
1. Authentication → Sign In / Providers → Phone: enable phone sign-in.
2. Add and verify the SMS provider credentials.
3. Configure OTP expiry, resend interval, country restrictions and rate limits.
4. Test using a phone number that you control.

Phone numbers must use E.164 international format, e.g. +994501234567.

## Migrate the existing owner account to phone OTP

The existing owner Auth user currently has no confirmed phone number. Do not register the owner's phone as a new account, because that would create a different Auth UUID and would not inherit the owner registry.

1. Enable Phone sign-in and enable phone confirmations in Supabase Auth. Configure a real SMS provider first.
2. On the NEXOR site, choose "ورود موقت حساب قبلی برای انتقال به شماره موبایل" and sign in with the existing account's email/password.
3. Open Profile. The phone-link panel appears while the account has no confirmed phone.
4. Enter the owner's own E.164 number and request a code. The app calls Auth updateUser on the already signed-in account.
5. Enter the SMS code to verify the phone change. The account keeps its original Auth UUID and owner permission.
6. Sign out and test logging in with the verified phone OTP.

Supabase requires a signed-in user to update the account phone; with phone confirmations enabled, the new number is verified using the phone_change OTP type. See the official guide: https://supabase.com/docs/guides/auth/phone-login/update-phone-number.

## Add to Sketchware Pro

1. Add INTERNET permission in AndroidManifest:
   ```xml
   <uses-permission android:name="android.permission.INTERNET" />
   ```
2. Copy android/NexorApi.java into the app's Java source package. Add your own package ...; line at the top if your project uses a package.
3. Copy android/NexorRealtime.java into the same package.
4. Add OkHttp 3.14.9: com.squareup.okhttp3:okhttp:3.14.9. Its dependency includes Okio; do not add a second conflicting Okio version.
5. Run every HTTP/storage method off the UI thread, e.g. in AsyncTask or a worker thread. Update views on the UI thread after the result returns.

The helper uses ordinary Java 7 syntax; it does not require lambdas.

## Phone OTP flow

```java
// Step 1: send a real SMS OTP. Call from a worker thread.
JSONObject sent = NexorApi.requestPhoneOtp("+994501234567", "nexor_user");

// Step 2: after the user enters the 6-digit code:
JSONObject verified = NexorApi.verifyPhoneOtp("+994501234567", "123456");

// Step 3: persist the returned tokens encrypted with Android Keystore.
NexorApi.saveSession(getApplicationContext());

// Step 4: read the current profile.
JSONArray rows = NexorApi.getMyProfile();
```

To restore a saved session on app start:
```java
boolean restored = NexorApi.restoreSession(getApplicationContext());
if (restored) {
    // Load profile and start the Realtime subscriptions.
}
```

The helper encrypts access/refresh tokens using AES-GCM with a non-exportable Android Keystore key on Android 6.0+. If secure restoration fails, send the user through OTP sign-in again. On logout call NexorApi.signOut() and NexorApi.clearSavedSession(context).

## Shared database methods

The current NexorApi.java contains Java 7 methods for:
- Auth: requestPhoneOtp, verifyPhoneOtp, refreshSession, signOut
- Session: saveSession, restoreSession, clearSavedSession
- Profiles/search: getMyProfile, searchUsers, updateProfile
- Private chat: getPrivateConversations, createPrivateConversation, getPrivateMessages, sendPrivateMessage
- Groups: getGroups, createGroup, joinPublicGroup, getGroupMessages, sendGroupMessage
- Channels: getChannels, createChannel, joinPublicChannel, getChannelMessages, sendChannelPost
- Invites: createInvitation, acceptInvitation
- Media/presence: uploadFile, upsertOnlinePresence

For private media, use these exact object-path formats so the Storage RLS policies can verify membership:
- DM: dm/CONVERSATION_UUID/USER_UUID/file.ext
- Group: groups/GROUP_UUID/USER_UUID/file.ext
- Channel: channels/CHANNEL_UUID/USER_UUID/file.ext

Avatar objects use nexor-avatars/USER_UUID/avatar.ext. The avatar bucket is public; never upload private attachments to it.

## Live updates with Realtime

NexorRealtime.java subscribes to a public table/filter through the Supabase Realtime WebSocket protocol. It requires the current authenticated access token in NexorApi.accessToken.

Example:
```java
NexorRealtime dmLive = new NexorRealtime(
    "private_messages",
    "conversation_id=eq." + conversationId,
    new NexorRealtime.EventListener() {
        public void onEvent(String event, JSONObject payload) {
            // Parse the change payload and update the Android UI on the main thread.
        }
        public void onStatus(String status) {
            android.util.Log.d("NEXOR", status);
        }
    }
);
dmLive.connect();

// When leaving the conversation:
dmLive.close();
```

Use one subscription per active table/filter. For group chat subscribe to group_messages with group_id=eq.UUID; for channels use channel_messages with channel_id=eq.UUID. Reconnect after token refresh or network loss. For long-running production deployments, add reconnection/backoff and refresh the JWT before re-subscribing.

## Security

- The APK contains only the public publishable key. Authenticated requests send the current user's JWT.
- Private message and private group/channel reads are enforced by RLS, not local UI state.
- A client cannot grant itself verification, VIP or owner privileges; owner actions are checked in secure SQL RPCs.
- Never use a hardcoded owner UID or trust a local isAdmin boolean for server authorization.

## What this helper does not do by itself

The bridge provides authenticated REST operations and a Realtime event callback. Your Sketchware screen still needs to wire the callbacks to message adapters, profile views, image picker, loading states and reconnect handling. Push notifications, calls, end-to-end encryption and a full Android UI are separate implementations.
