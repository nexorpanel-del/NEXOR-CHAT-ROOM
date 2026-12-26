# NEXOR CHAT ROOM — Android / Sketchware Pro connection

The website and Android app use the **same Supabase project**, so a person signs in with the same email and password on both. Messages, rooms, profile badges and VIP expiry are shared.

## Project connection values

- Supabase URL: `https://xupptsvdkrwzggptsqlv.supabase.co`
- Publishable key: use the project's public publishable key in the Android app.
- Never put a `service_role` or secret key in an APK, Java source, website, or GitHub repository.

## Android permission

Add this inside the manifest's `<manifest>` element:

```xml
<uses-permission android:name="android.permission.INTERNET" />
```

## REST API flow (Java 7 compatible)

This approach uses Android's built-in `HttpURLConnection` and `org.json`; it does not require Kotlin or Java 8 lambdas. Put network calls on a background thread / AsyncTask, never directly on the UI thread.

Copy [`android/NexorApi.java`](../android/NexorApi.java) and [`android/NexorRealtime.java`](../android/NexorRealtime.java) into your app's Java source package (add your package declaration if required).

Java helper files: [NexorApi.java](../android/NexorApi.java) · [NexorRealtime.java](../android/NexorRealtime.java).

For Realtime, add the OkHttp 3.14.9 library to the Android project (`com.squareup.okhttp3:okhttp:3.14.9`). The Realtime class uses the Phoenix heartbeat protocol and listens to Postgres changes.



```java
import java.io.*;
import java.net.*;
import org.json.*;

public class NexorApi {
    public static final String URL = "https://xupptsvdkrwzggptsqlv.supabase.co";
    // Public publishable key only. It is not a user password.
    public static final String KEY = "PASTE_SUPABASE_PUBLISHABLE_KEY";
    public static String accessToken = "";

    private static JSONObject request(String method, String path, JSONObject body) throws Exception {
        URL url = new URL(URL + path);
        HttpURLConnection c = (HttpURLConnection) url.openConnection();
        c.setRequestMethod(method);
        c.setConnectTimeout(15000);
        c.setReadTimeout(20000);
        c.setRequestProperty("apikey", KEY);
        c.setRequestProperty("Accept", "application/json");
        c.setRequestProperty("Content-Type", "application/json");
        if (accessToken != null && accessToken.length() > 0) {
            c.setRequestProperty("Authorization", "Bearer " + accessToken);
        } else {
            c.setRequestProperty("Authorization", "Bearer " + KEY);
        }
        if (body != null) {
            c.setDoOutput(true);
            OutputStream os = c.getOutputStream();
            os.write(body.toString().getBytes("UTF-8"));
            os.flush();
            os.close();
        }
        int status = c.getResponseCode();
        InputStream is = status >= 200 && status < 300 ? c.getInputStream() : c.getErrorStream();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[4096];
        int n;
        while ((n = is.read(buffer)) != -1) out.write(buffer, 0, n);
        is.close();
        String response = new String(out.toByteArray(), "UTF-8");
        c.disconnect();
        if (status < 200 || status >= 300) throw new Exception("HTTP " + status + ": " + response);
        if (response.startsWith("[")) {
            JSONObject wrapper = new JSONObject();
            wrapper.put("rows", new JSONArray(response));
            return wrapper;
        }
        if (response.length() == 0) return new JSONObject();
        return new JSONObject(response);
    }

    // Create a profile and auth account using the same signup as the website.
    public static JSONObject signUp(String email, String password, String username) throws Exception {
        JSONObject data = new JSONObject();
        data.put("email", email);
        data.put("password", password);
        JSONObject userData = new JSONObject();
        userData.put("username", username);
        JSONObject options = new JSONObject();
        options.put("data", userData);
        data.put("data", userData);
        JSONObject result = request("POST", "/auth/v1/signup", data);
        if (result.has("access_token")) accessToken = result.getString("access_token");
        return result;
    }

    // Sign in with the SAME email/password used on the website.
    public static JSONObject signIn(String email, String password) throws Exception {
        JSONObject data = new JSONObject();
        data.put("email", email);
        data.put("password", password);
        JSONObject result = request("POST", "/auth/v1/token?grant_type=password", data);
        accessToken = result.getString("access_token");
        return result;
    }

    public static JSONArray getMyProfile(String userId) throws Exception {
        String path = "/rest/v1/profiles?id=eq." + URLEncoder.encode(userId, "UTF-8")
            + "&select=id,username,role,is_verified,vip_until,is_banned";
        return request("GET", path, null).getJSONArray("rows");
    }

    public static JSONArray getRooms() throws Exception {
        String path = "/rest/v1/chat_rooms?select=id,slug,title,description,is_public&order=created_at.asc";
        return request("GET", path, null).getJSONArray("rows");
    }

    public static JSONArray getMessages(String roomId) throws Exception {
        String path = "/rest/v1/messages?room_id=eq." + URLEncoder.encode(roomId, "UTF-8")
            + "&deleted_at=is.null&select=id,room_id,user_id,body,reply_to,created_at,edited_at"
            + "&order=created_at.asc&limit=100";
        return request("GET", path, null).getJSONArray("rows");
    }

    public static void sendMessage(String roomId, String userId, String message) throws Exception {
        JSONObject data = new JSONObject();
        data.put("room_id", roomId);
        data.put("user_id", userId);
        data.put("body", message);
        URL url = new URL(URL + "/rest/v1/messages");
        HttpURLConnection c = (HttpURLConnection) url.openConnection();
        c.setRequestMethod("POST");
        c.setConnectTimeout(15000);
        c.setReadTimeout(20000);
        c.setDoOutput(true);
        c.setRequestProperty("apikey", KEY);
        c.setRequestProperty("Authorization", "Bearer " + accessToken);
        c.setRequestProperty("Content-Type", "application/json");
        c.setRequestProperty("Prefer", "return=minimal");
        OutputStream os = c.getOutputStream();
        os.write(data.toString().getBytes("UTF-8"));
        os.flush();
        os.close();
        int status = c.getResponseCode();
        if (status < 200 || status >= 300) {
            InputStream es = c.getErrorStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[2048];
            int n;
            while ((n = es.read(b)) != -1) out.write(b, 0, n);
            es.close();
            throw new Exception("HTTP " + status + ": " + new String(out.toByteArray(), "UTF-8"));
        }
        c.disconnect();
    }
}
```

## Calling it from Sketchware Pro

Run these methods in a background task (for example, AsyncTask). On successful login:

1. For a new user call `NexorApi.signUp(email, password, username)`; for an existing user call `NexorApi.signIn(email, password)`. If email confirmation is enabled in the Supabase dashboard, the user must confirm before receiving a session.
2. Read `user.id` from the returned JSON object and save the `access_token` only in the app's private session state.
3. Call `getMyProfile(userId)` to read username, role, blue verification and `vip_until`.
4. Call `getRooms()`, then `getMessages(roomId)`.
5. Call `sendMessage(roomId, userId, message)` to send a message.
6. Refresh messages periodically, or add a Realtime WebSocket client later for instant updates.

The same account and database are used by the site and app. Do not create a second user table or a separate VIP list.

## VIP behavior and security

- The owner grants or revokes VIP from the website's owner panel.
- VIP lasts 30 days per grant in the current owner-panel button; the expiry is stored in `profiles.vip_until`.
- The website shows the gold VIP badge and gold VIP message treatment.
- Active VIP users can see and write in the private `VIP LOUNGE`; normal members cannot read or send messages there. This is enforced by database RLS, not just by hiding a button.
- The app should use the same `vip_until` value to display the VIP badge. The database remains the authority, so changing local app values cannot unlock the VIP room.
- Expired VIP is naturally denied by the database check. No manual cleanup is required.

## Important limits

The Android source now includes a Supabase Realtime WebSocket client for live Postgres change events, plus profile helpers for the verified badge and VIP membership card. You still need to add the OkHttp dependency in Sketchware Pro and wire the listener callbacks to your app's message adapter/UI. Image/file upload, stickers, push notifications and in-app VIP purchase are separate features and are not included.
