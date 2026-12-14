using System.Text.Json;

// Report local Codex execution metadata only. Never forward prompts or tool output.
internal static class BackgroundRuns
{
    public static object List()
    {
        var root = new DirectoryInfo(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ELY","Updates"));
        var rows = new List<object>();
        if (!root.Exists) return rows;
        foreach (var dir in root.EnumerateDirectories().Where(d => Guid.TryParse(d.Name, out _) && !d.Attributes.HasFlag(FileAttributes.ReparsePoint))
                     .OrderByDescending(d => d.CreationTimeUtc).Take(12))
        {
            try
            {
                var file = new FileInfo(Path.Combine(dir.FullName,"events.jsonl"));
                if (!file.Exists || file.Attributes.HasFlag(FileAttributes.ReparsePoint)) continue;
                using var stream = file.Open(FileMode.Open,FileAccess.Read,FileShare.ReadWrite | FileShare.Delete);
                var buffer = new byte[8192];
                int count = stream.Read(buffer);
                int end = Array.IndexOf(buffer, (byte)10, 0, count);
                if (end < 1) continue;
                using var first = JsonDocument.Parse(buffer.AsMemory(0,end));
                if (!first.RootElement.TryGetProperty("thread_id",out var tid) || !tid.TryGetGuid(out var id)) continue;
                stream.Position = Math.Max(0,stream.Length-buffer.Length);
                count = stream.Read(buffer);
                var status = file.LastWriteTimeUtc > DateTime.UtcNow.AddMinutes(-2) ? "Recent activity" : "No recent activity";
                var lines = System.Text.Encoding.UTF8.GetString(buffer,0,count).Split('\n',StringSplitOptions.RemoveEmptyEntries);
                foreach (var line in lines.Reverse())
                {
                    try {
                        using var json = JsonDocument.Parse(line);
                        if (!json.RootElement.TryGetProperty("type",out var type)) continue;
                        var kind = type.GetString();
                        if (kind == "turn.completed") status = "Ended";
                        if (kind == "turn.failed" || kind == "error") status = "Failed";
                        if (kind == "turn.started" || kind == "item.started")
                            status = file.LastWriteTimeUtc > DateTime.UtcNow.AddMinutes(-2) ? "Running" : "No recent activity";
                        break;
                    } catch (JsonException) { }
                }
                rows.Add(new { id, status, updated = new DateTimeOffset(file.LastWriteTimeUtc).ToUnixTimeMilliseconds() });
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException or InvalidOperationException) { }
        }
        return rows;
    }
}
