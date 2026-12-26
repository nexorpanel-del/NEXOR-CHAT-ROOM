import java.net.URLEncoder;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.WebSocket;
import okhttp3.WebSocketListener;
import okio.ByteString;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Supabase Realtime v2 WebSocket bridge.
 * Requires OkHttp 3.14.9. Java 7 compatible.
 * Use one instance per subscribed table/filter.
 */
public class NexorRealtime {
    public interface EventListener {
        void onEvent(String event, JSONObject payload);
        void onStatus(String status);
    }

    private final OkHttpClient client;
    private WebSocket socket;
    private final EventListener listener;
    private final String table;
    private final String filter;
    private final String topic;
    private long ref = 1;
    private ScheduledExecutorService heartbeat;

    public NexorRealtime(String tableName, String filterValue, EventListener callback) {
        table = tableName;
        filter = filterValue;
        listener = callback;
        topic = "realtime:nexor-" + tableName + "-" + String.valueOf(System.currentTimeMillis());
        client = new OkHttpClient.Builder()
            .readTimeout(0, TimeUnit.MILLISECONDS)
            .pingInterval(25, TimeUnit.SECONDS)
            .build();
    }

    public void connect() {
        try {
            String key = URLEncoder.encode(NexorApi.PUBLISHABLE_KEY, "UTF-8");
            String url = "wss://xupptsvdkrwzggptsqlv.supabase.co/realtime/v1/websocket?apikey="
                + key + "&vsn=1.0.0";
            Request request = new Request.Builder().url(url).build();
            socket = client.newWebSocket(request, new WebSocketListener() {
                public void onOpen(WebSocket webSocket, Response response) {
                    try {
                        JSONObject payload = new JSONObject();
                        JSONObject config = new JSONObject();
                        JSONObject presence = new JSONObject();
                        presence.put("key", "");
                        config.put("broadcast", new JSONObject().put("ack", false).put("self", false));
                        config.put("presence", presence);
                        JSONArray changes = new JSONArray();
                        JSONObject change = new JSONObject();
                        change.put("event", "*");
                        change.put("schema", "public");
                        change.put("table", table);
                        if (filter != null && filter.length() > 0) change.put("filter", filter);
                        changes.put(change);
                        config.put("postgres_changes", changes);
                        payload.put("config", config);
                        payload.put("access_token", NexorApi.accessToken);
                        JSONObject join = new JSONObject();
                        join.put("topic", topic);
                        join.put("event", "phx_join");
                        join.put("payload", payload);
                        join.put("ref", String.valueOf(ref++));
                        join.put("join_ref", "1");
                        webSocket.send(join.toString());
                        if (listener != null) listener.onStatus("connected");
                        heartbeat = Executors.newSingleThreadScheduledExecutor();
                        heartbeat.scheduleAtFixedRate(new Runnable() {
                            public void run() {
                                try {
                                    JSONObject beat = new JSONObject();
                                    beat.put("topic", "phoenix");
                                    beat.put("event", "heartbeat");
                                    beat.put("payload", new JSONObject());
                                    beat.put("ref", String.valueOf(ref++));
                                    if (socket != null) socket.send(beat.toString());
                                } catch (Exception ignored) { }
                            }
                        }, 20, 25, TimeUnit.SECONDS);
                    } catch (Exception e) {
                        if (listener != null) listener.onStatus("error: " + e.getMessage());
                    }
                }

                public void onMessage(WebSocket webSocket, String text) {
                    try {
                        JSONObject message = new JSONObject(text);
                        String event = message.optString("event", "");
                        JSONObject payload = message.optJSONObject("payload");
                        if ("postgres_changes".equals(event) && listener != null) {
                            listener.onEvent(event, payload == null ? new JSONObject() : payload);
                        } else if ("phx_reply".equals(event) && payload != null) {
                            JSONObject response = payload.optJSONObject("response");
                            if (response != null && response.has("postgres_changes") && listener != null) {
                                listener.onStatus("subscribed");
                            }
                        } else if ("phx_error".equals(event) && listener != null) {
                            listener.onStatus("subscription error");
                        }
                    } catch (Exception e) {
                        if (listener != null) listener.onStatus("parse error: " + e.getMessage());
                    }
                }

                public void onMessage(WebSocket webSocket, ByteString bytes) {
                    onMessage(webSocket, bytes.utf8());
                }

                public void onClosing(WebSocket webSocket, int code, String reason) {
                    webSocket.close(1000, null);
                }

                public void onFailure(WebSocket webSocket, Throwable t, Response response) {
                    if (listener != null) listener.onStatus("connection error: " + t.getMessage());
                }
            });
        } catch (Exception e) {
            if (listener != null) listener.onStatus("error: " + e.getMessage());
        }
    }

    public void close() {
        if (heartbeat != null) heartbeat.shutdownNow();
        if (socket != null) socket.close(1000, "client closing");
        client.dispatcher().executorService().shutdown();
        client.connectionPool().evictAll();
    }
}
