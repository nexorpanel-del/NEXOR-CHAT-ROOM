import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * NEXOR CHAT ROOM API bridge.
 * Java 7 compatible. Use from a background thread / AsyncTask only.
 * Never replace KEY with a Supabase service_role or secret key.
 */
public class NexorApi {
    public static final String SUPABASE_URL = "https://xupptsvdkrwzggptsqlv.supabase.co";
    public static final String PUBLISHABLE_KEY = "PASTE_SUPABASE_PUBLISHABLE_KEY";
    public static String accessToken = "";
    public static String refreshToken = "";

    private static JSONObject request(String method, String path, JSONObject body) throws Exception {
        URL url = new URL(SUPABASE_URL + path);
        HttpURLConnection c = (HttpURLConnection) url.openConnection();
        c.setRequestMethod(method);
        c.setConnectTimeout(15000);
        c.setReadTimeout(20000);
        c.setRequestProperty("apikey", PUBLISHABLE_KEY);
        c.setRequestProperty("Accept", "application/json");
        c.setRequestProperty("Content-Type", "application/json");
        String bearer = (path.startsWith("/auth/v1/") || accessToken == null || accessToken.length() == 0)
            ? PUBLISHABLE_KEY : accessToken;
        c.setRequestProperty("Authorization", "Bearer " + bearer);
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

    public static JSONObject signUp(String email, String password, String username) throws Exception {
        JSONObject data = new JSONObject();
        data.put("email", email);
        data.put("password", password);
        JSONObject metadata = new JSONObject();
        metadata.put("username", username);
        data.put("data", metadata);
        JSONObject result = request("POST", "/auth/v1/signup", data);
        if (result.has("access_token")) accessToken = result.getString("access_token");
        if (result.has("refresh_token")) refreshToken = result.getString("refresh_token");
        return result;
    }

    public static JSONObject signIn(String email, String password) throws Exception {
        JSONObject data = new JSONObject();
        data.put("email", email);
        data.put("password", password);
        JSONObject result = request("POST", "/auth/v1/token?grant_type=password", data);
        accessToken = result.getString("access_token");
        if (result.has("refresh_token")) refreshToken = result.getString("refresh_token");
        return result;
    }

    public static JSONObject refreshSession() throws Exception {
        if (refreshToken == null || refreshToken.length() == 0) throw new Exception("No refresh token. Sign in again.");
        JSONObject data = new JSONObject();
        data.put("refresh_token", refreshToken);
        JSONObject result = request("POST", "/auth/v1/token?grant_type=refresh_token", data);
        accessToken = result.getString("access_token");
        if (result.has("refresh_token")) refreshToken = result.getString("refresh_token");
        return result;
    }

    public static JSONArray getMyProfile(String userId) throws Exception {
        String path = "/rest/v1/profiles?id=eq." + URLEncoder.encode(userId, "UTF-8")
            + "&select=id,username,role,is_verified,vip_until,is_banned";
        return request("GET", path, null).getJSONArray("rows");
    }

    public static boolean isVerified(JSONArray profileRows) throws Exception {
        return profileRows.length() > 0 && profileRows.getJSONObject(0).optBoolean("is_verified", false);
    }

    public static boolean hasActiveVip(JSONArray profileRows) throws Exception {
        if (profileRows.length() == 0) return false;
        String expiry = profileRows.getJSONObject(0).optString("vip_until", "");
        if (expiry.length() == 0 || "null".equals(expiry)) return false;
        java.text.SimpleDateFormat format = new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", java.util.Locale.US);
        format.setTimeZone(java.util.TimeZone.getTimeZone("UTC"));
        java.util.Date date;
        try {
            String normalized = expiry.length() >= 19 ? expiry.substring(0, 19) : expiry;
            date = format.parse(normalized);
        } catch (Exception e) {
            return false;
        }
        return date != null && date.getTime() > System.currentTimeMillis();
    }

    public static String getVipExpiry(JSONArray profileRows) throws Exception {
        if (profileRows.length() == 0) return "";
        return profileRows.getJSONObject(0).optString("vip_until", "");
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
        URL url = new URL(SUPABASE_URL + "/rest/v1/messages");
        HttpURLConnection c = (HttpURLConnection) url.openConnection();
        c.setRequestMethod("POST");
        c.setConnectTimeout(15000);
        c.setReadTimeout(20000);
        c.setDoOutput(true);
        c.setRequestProperty("apikey", PUBLISHABLE_KEY);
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
            c.disconnect();
            throw new Exception("HTTP " + status + ": " + new String(out.toByteArray(), "UTF-8"));
        }
        c.disconnect();
    }

    public static void signOut() {
        accessToken = "";
        refreshToken = "";
    }
}
