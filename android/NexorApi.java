import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.security.KeyStore;
import java.util.Locale;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * NEXOR CHAT Supabase REST bridge.
 * Java 7 syntax. Call network methods from a background thread / AsyncTask.
 * Public publishable key only. Never put a service_role/secret key in an APK.
 */
public class NexorApi {
    public static final String SUPABASE_URL = "https://xupptsvdkrwzggptsqlv.supabase.co";
    public static final String PUBLISHABLE_KEY = "sb_publishable_DpjffyB-OVh7KmqCArAJiA_4mjMq3lS";
    private static final String PREFS = "nexor_secure_session";
    private static final String PREF_SESSION = "ciphertext";
    private static final String PREF_IV = "iv";
    private static final String KEY_ALIAS = "NexorChatSessionV1";

    public static String accessToken = "";
    public static String refreshToken = "";
    public static String userId = "";

    private static String encode(String value) throws Exception {
        return URLEncoder.encode(value, "UTF-8");
    }

    private static String encodePath(String path) throws Exception {
        String[] parts = path.split("/");
        StringBuilder result = new StringBuilder();
        int i;
        for (i = 0; i < parts.length; i++) {
            if (i > 0) result.append("/");
            result.append(encode(parts[i]));
        }
        return result.toString();
    }

    private static JSONObject request(String method, String path, JSONObject body) throws Exception {
        URL url = new URL(SUPABASE_URL + path);
        HttpURLConnection c = (HttpURLConnection) url.openConnection();
        c.setRequestMethod(method);
        c.setConnectTimeout(15000);
        c.setReadTimeout(25000);
        c.setRequestProperty("apikey", PUBLISHABLE_KEY);
        c.setRequestProperty("Accept", "application/json");
        c.setRequestProperty("Content-Type", "application/json; charset=UTF-8");

        String bearer = (accessToken != null && accessToken.length() > 0)
            ? accessToken : PUBLISHABLE_KEY;
        c.setRequestProperty("Authorization", "Bearer " + bearer);

        if (body != null) {
            c.setDoOutput(true);
            OutputStream os = c.getOutputStream();
            os.write(body.toString().getBytes("UTF-8"));
            os.flush();
            os.close();
        }

        int status = c.getResponseCode();
        InputStream is = (status >= 200 && status < 300) ? c.getInputStream() : c.getErrorStream();
        String responseText = "";
        if (is != null) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[4096];
            int n;
            while ((n = is.read(buffer)) != -1) out.write(buffer, 0, n);
            is.close();
            responseText = new String(out.toByteArray(), "UTF-8");
        }
        c.disconnect();

        if (status < 200 || status >= 300) {
            throw new Exception("HTTP " + status + ": " + responseText);
        }
        if (responseText.length() == 0) return new JSONObject();
        if (responseText.startsWith("[")) {
            JSONObject wrapper = new JSONObject();
            wrapper.put("rows", new JSONArray(responseText));
            return wrapper;
        }
        return new JSONObject(responseText);
    }

    private static JSONObject authRequest(String path, JSONObject body) throws Exception {
        // Auth endpoints use the publishable key for apikey and anonymous bearer.
        String oldAccess = accessToken;
        accessToken = "";
        try {
            return request("POST", path, body);
        } finally {
            accessToken = oldAccess;
        }
    }

    public static JSONObject requestPhoneOtp(String phone, String username) throws Exception {
        if (phone == null || !phone.matches("\\+[1-9][0-9]{7,14}")) {
            throw new Exception("Phone must be in international E.164 format, e.g. +994501234567");
        }
        JSONObject data = new JSONObject();
        data.put("phone", phone);
        data.put("create_user", true);
        if (username != null && username.trim().length() >= 3) {
            JSONObject metadata = new JSONObject();
            metadata.put("username", username.trim().toLowerCase(Locale.US));
            data.put("data", metadata);
        }
        return authRequest("/auth/v1/otp", data);
    }

    public static JSONObject verifyPhoneOtp(String phone, String sixDigitCode) throws Exception {
        if (sixDigitCode == null || !sixDigitCode.matches("[0-9]{6}")) {
            throw new Exception("OTP must contain 6 digits");
        }
        JSONObject data = new JSONObject();
        data.put("phone", phone);
        data.put("token", sixDigitCode);
        data.put("type", "sms");
        JSONObject result = authRequest("/auth/v1/verify", data);
        acceptSession(result);
        return result;
    }

    private static void acceptSession(JSONObject result) throws Exception {
        if (result.has("access_token")) accessToken = result.getString("access_token");
        if (result.has("refresh_token")) refreshToken = result.getString("refresh_token");
        JSONObject user = result.optJSONObject("user");
        if (user != null) userId = user.optString("id", "");
    }

    public static JSONObject refreshSession() throws Exception {
        if (refreshToken == null || refreshToken.length() == 0) {
            throw new Exception("No refresh token. Sign in again.");
        }
        JSONObject data = new JSONObject();
        data.put("refresh_token", refreshToken);
        JSONObject result = authRequest("/auth/v1/token?grant_type=refresh_token", data);
        acceptSession(result);
        return result;
    }

    public static void signOut() throws Exception {
        if (accessToken != null && accessToken.length() > 0) {
            try {
                request("POST", "/auth/v1/logout", new JSONObject());
            } finally {
                clearSessionValues();
            }
        } else {
            clearSessionValues();
        }
    }

    private static void clearSessionValues() {
        accessToken = "";
        refreshToken = "";
        userId = "";
    }

    private static SecretKey getOrCreateKey() throws Exception {
        if (Build.VERSION.SDK_INT < 23) {
            throw new Exception("Android Keystore session storage requires Android 6.0 or newer.");
        }
        KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
        keyStore.load(null);
        if (keyStore.containsAlias(KEY_ALIAS)) {
            return (SecretKey) keyStore.getKey(KEY_ALIAS, null);
        }
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true)
            .build());
        return generator.generateKey();
    }

    public static void saveSession(Context context) throws Exception {
        if (Build.VERSION.SDK_INT < 23) throw new Exception("Secure session storage requires Android 6+.");
        JSONObject state = new JSONObject();
        state.put("access_token", accessToken);
        state.put("refresh_token", refreshToken);
        state.put("user_id", userId);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey());
        byte[] encrypted = cipher.doFinal(state.toString().getBytes("UTF-8"));
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit()
            .putString(PREF_SESSION, Base64.encodeToString(encrypted, Base64.NO_WRAP))
            .putString(PREF_IV, Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP))
            .commit();
    }

    public static boolean restoreSession(Context context) throws Exception {
        if (Build.VERSION.SDK_INT < 23) return false;
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String encryptedText = prefs.getString(PREF_SESSION, "");
        String ivText = prefs.getString(PREF_IV, "");
        if (encryptedText.length() == 0 || ivText.length() == 0) return false;
        byte[] encrypted = Base64.decode(encryptedText, Base64.NO_WRAP);
        byte[] iv = Base64.decode(ivText, Base64.NO_WRAP);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, getOrCreateKey(), new GCMParameterSpec(128, iv));
        JSONObject state = new JSONObject(new String(cipher.doFinal(encrypted), "UTF-8"));
        accessToken = state.optString("access_token", "");
        refreshToken = state.optString("refresh_token", "");
        userId = state.optString("user_id", "");
        if (accessToken.length() == 0 && refreshToken.length() > 0) {
            refreshSession();
        }
        return accessToken.length() > 0;
    }

    public static void clearSavedSession(Context context) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().commit();
        clearSessionValues();
    }

    private static JSONArray rows(String method, String path, JSONObject body) throws Exception {
        return request(method, path, body).optJSONArray("rows") == null
            ? new JSONArray() : request(method, path, body).getJSONArray("rows");
    }

    public static JSONArray getMyProfile() throws Exception {
        if (userId.length() == 0) throw new Exception("No signed-in user");
        String path = "/rest/v1/profiles?id=eq." + encode(userId)
            + "&select=id,username,display_name,avatar_url,bio,role,is_verified,vip_until,is_banned";
        return request("GET", path, null).getJSONArray("rows");
    }

    public static JSONArray searchUsers(String query) throws Exception {
        String q = encode("*" + query + "*");
        String path = "/rest/v1/profiles?or=(username.ilike." + q + ",display_name.ilike." + q + ")"
            + "&select=id,username,display_name,avatar_url,bio,is_verified,vip_until&limit=30";
        return request("GET", path, null).getJSONArray("rows");
    }

    public static JSONObject updateProfile(String username, String displayName, String bio, String avatarUrl) throws Exception {
        JSONObject patch = new JSONObject();
        patch.put("username", username);
        patch.put("display_name", displayName);
        patch.put("bio", bio);
        if (avatarUrl != null) patch.put("avatar_url", avatarUrl);
        return request("PATCH", "/rest/v1/profiles?id=eq." + encode(userId), patch);
    }

    public static JSONArray getPrivateConversations() throws Exception {
        return request("GET", "/rest/v1/conversation_members?user_id=eq." + encode(userId)
            + "&select=conversation_id,last_read_at&order=joined_at.desc", null).getJSONArray("rows");
    }

    public static String createPrivateConversation(String otherUserId) throws Exception {
        JSONObject data = new JSONObject();
        data.put("p_other_user", otherUserId);
        JSONObject result = request("POST", "/rest/v1/rpc/create_private_conversation", data);
        return result.optString("", result.toString().replace("\"", ""));
    }

    public static JSONArray getPrivateMessages(String conversationId) throws Exception {
        String path = "/rest/v1/private_messages?conversation_id=eq." + encode(conversationId)
            + "&deleted_at=is.null&select=id,conversation_id,sender_id,body,attachment_path,attachment_type,created_at,edited_at"
            + "&order=created_at.asc&limit=200";
        return request("GET", path, null).getJSONArray("rows");
    }

    public static void sendPrivateMessage(String conversationId, String body) throws Exception {
        JSONObject data = new JSONObject();
        data.put("conversation_id", conversationId);
        data.put("sender_id", userId);
        data.put("body", body);
        request("POST", "/rest/v1/private_messages", data);
    }

    public static JSONArray getGroups() throws Exception {
        return request("GET", "/rest/v1/groups?select=id,owner_id,name,slug,description,avatar_path,is_public,created_at&order=created_at.desc", null).getJSONArray("rows");
    }

    public static String createGroup(String name, String description, boolean isPublic) throws Exception {
        JSONObject data = new JSONObject();
        data.put("p_name", name);
        data.put("p_description", description);
        data.put("p_is_public", isPublic);
        return rpcUuid("create_group", data);
    }

    public static void joinPublicGroup(String groupId) throws Exception {
        JSONObject data = new JSONObject();
        data.put("p_group_id", groupId);
        request("POST", "/rest/v1/rpc/join_public_group", data);
    }

    public static JSONArray getGroupMessages(String groupId) throws Exception {
        String path = "/rest/v1/group_messages?group_id=eq." + encode(groupId)
            + "&deleted_at=is.null&select=id,group_id,sender_id,body,attachment_path,attachment_type,created_at,edited_at"
            + "&order=created_at.asc&limit=200";
        return request("GET", path, null).getJSONArray("rows");
    }

    public static void sendGroupMessage(String groupId, String body) throws Exception {
        JSONObject data = new JSONObject();
        data.put("group_id", groupId);
        data.put("sender_id", userId);
        data.put("body", body);
        request("POST", "/rest/v1/group_messages", data);
    }

    public static JSONArray getChannels() throws Exception {
        return request("GET", "/rest/v1/channels?select=id,owner_id,name,slug,description,avatar_path,is_public,created_at&order=created_at.desc", null).getJSONArray("rows");
    }

    public static String createChannel(String name, String description, boolean isPublic) throws Exception {
        JSONObject data = new JSONObject();
        data.put("p_name", name);
        data.put("p_description", description);
        data.put("p_is_public", isPublic);
        return rpcUuid("create_channel", data);
    }

    public static void joinPublicChannel(String channelId) throws Exception {
        JSONObject data = new JSONObject();
        data.put("p_channel_id", channelId);
        request("POST", "/rest/v1/rpc/join_public_channel", data);
    }

    public static JSONArray getChannelMessages(String channelId) throws Exception {
        String path = "/rest/v1/channel_messages?channel_id=eq." + encode(channelId)
            + "&deleted_at=is.null&select=id,channel_id,sender_id,body,attachment_path,attachment_type,created_at,edited_at"
            + "&order=created_at.asc&limit=200";
        return request("GET", path, null).getJSONArray("rows");
    }

    public static void sendChannelPost(String channelId, String body) throws Exception {
        JSONObject data = new JSONObject();
        data.put("channel_id", channelId);
        data.put("sender_id", userId);
        data.put("body", body);
        request("POST", "/rest/v1/channel_messages", data);
    }

    private static String rpcUuid(String name, JSONObject data) throws Exception {
        JSONObject result = request("POST", "/rest/v1/rpc/" + name, data);
        if (result.has("id")) return result.getString("id");
        if (result.has("result")) return result.getString("result");
        String raw = result.toString();
        if (raw.startsWith("\"") && raw.endsWith("\"")) raw = raw.substring(1, raw.length() - 1);
        return raw;
    }

    public static String createInvitation(String entityType, String entityId, int maxUses, String expiresAt) throws Exception {
        JSONObject data = new JSONObject();
        data.put("p_entity_type", entityType);
        data.put("p_entity_id", entityId);
        data.put("p_max_uses", maxUses <= 0 ? JSONObject.NULL : maxUses);
        data.put("p_expires_at", expiresAt == null ? JSONObject.NULL : expiresAt);
        JSONObject result = request("POST", "/rest/v1/rpc/create_invitation", data);
        String raw = result.toString();
        if (raw.startsWith("\"") && raw.endsWith("\"")) raw = raw.substring(1, raw.length() - 1);
        return raw;
    }

    public static JSONObject acceptInvitation(String token) throws Exception {
        JSONObject data = new JSONObject();
        data.put("p_token", token);
        return request("POST", "/rest/v1/rpc/accept_invitation", data);
    }

    public static void upsertOnlinePresence() throws Exception {
        JSONObject data = new JSONObject();
        data.put("user_id", userId);
        data.put("room_id", JSONObject.NULL);
        data.put("last_seen", new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
            .format(new java.util.Date()));
        data.put("is_online", true);
        URL url = new URL(SUPABASE_URL + "/rest/v1/online_presence?on_conflict=user_id");
        HttpURLConnection c = (HttpURLConnection) url.openConnection();
        c.setRequestMethod("POST");
        c.setDoOutput(true);
        c.setRequestProperty("apikey", PUBLISHABLE_KEY);
        c.setRequestProperty("Authorization", "Bearer " + accessToken);
        c.setRequestProperty("Content-Type", "application/json");
        c.setRequestProperty("Prefer", "resolution=merge-duplicates,return=minimal");
        OutputStream os = c.getOutputStream();
        os.write(data.toString().getBytes("UTF-8"));
        os.close();
        int status = c.getResponseCode();
        if (status < 200 || status >= 300) throw new Exception("Presence HTTP " + status);
        c.disconnect();
    }

    public static JSONObject uploadFile(String bucket, String path, byte[] data, String contentType) throws Exception {
        URL url = new URL(SUPABASE_URL + "/storage/v1/object/" + encode(bucket) + "/" + encodePath(path));
        HttpURLConnection c = (HttpURLConnection) url.openConnection();
        c.setRequestMethod("POST");
        c.setConnectTimeout(20000);
        c.setReadTimeout(60000);
        c.setDoOutput(true);
        c.setRequestProperty("apikey", PUBLISHABLE_KEY);
        c.setRequestProperty("Authorization", "Bearer " + accessToken);
        c.setRequestProperty("Content-Type", contentType == null ? "application/octet-stream" : contentType);
        c.setRequestProperty("x-upsert", "false");
        OutputStream os = c.getOutputStream();
        os.write(data);
        os.flush();
        os.close();
        int status = c.getResponseCode();
        InputStream is = status >= 200 && status < 300 ? c.getInputStream() : c.getErrorStream();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[2048];
        int n;
        while (is != null && (n = is.read(buffer)) != -1) out.write(buffer, 0, n);
        if (is != null) is.close();
        c.disconnect();
        if (status < 200 || status >= 300) throw new Exception("Storage HTTP " + status + ": " + new String(out.toByteArray(), "UTF-8"));
        if (out.size() == 0) return new JSONObject();
        return new JSONObject(new String(out.toByteArray(), "UTF-8"));
    }
}