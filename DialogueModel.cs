using System.Diagnostics;
using System.Net;
using System.Net.Http.Json;
using System.Net.Sockets;
using System.Text.Json;

namespace Ely;

// Private companion process. No shared LM Studio server or cloud fallback.
sealed class DialogueModel : IDisposable
{
    readonly HttpClient http = new(new HttpClientHandler { UseProxy = false, AllowAutoRedirect = false })
    { Timeout = TimeSpan.FromSeconds(120) };
    Process? child;
    public bool Vision { get; private set; }
    public string ModelName { get; private set; } = "";
    public long MemoryMb => child is { HasExited: false } p ? p.WorkingSet64 / 1048576 : 0;
    readonly CancellationTokenSource exit = new();
    readonly Task<string> ready;

    public DialogueModel(string home, string profile="Balanced", string? model=null)
    {
        ready = Start(Path.Combine(home, "dialogue.json"),profile,model);
    }

    async Task<string> Start(string config,string profile,string? model)
    {
        if (!File.Exists(config)) return "Local model not configured";
        try
        {
            var paths = JsonSerializer.Deserialize<Dictionary<string,string>>(File.ReadAllText(config))!;
            if (model != null) paths["model"]=model;
            if (!File.Exists(paths["server"]) || !File.Exists(paths["model"])) return "Local model files missing";
            int port;
            using (var socket = new TcpListener(IPAddress.Loopback, 0))
            {
                socket.Start();
                port = ((IPEndPoint)socket.LocalEndpoint).Port;
            }
            string key = Guid.NewGuid().ToString("N");
            http.BaseAddress = new Uri($"http://127.0.0.1:{port}/");
            http.DefaultRequestHeaders.Authorization = new("Bearer", key);
            var start = new ProcessStartInfo(paths["server"]) {
                UseShellExecute = false, CreateNoWindow = true,
                WorkingDirectory = Path.GetDirectoryName(paths["server"])!,
                RedirectStandardOutput = true, RedirectStandardError = true
            };
            if (paths.TryGetValue("libraries", out var libraries))
                start.Environment["PATH"] = libraries + ";" + Environment.GetEnvironmentVariable("PATH");
            foreach (string arg in new[]{"-m", paths["model"], "--host","127.0.0.1","--port",port.ToString(),
                    "--api-key", key, "-c","4096","-np","1","-t",profile=="Eco"?"2":profile=="Quality"?"6":"3","-ngl",profile=="CPU"?"0":"99","--no-webui"})
                start.ArgumentList.Add(arg);
            ModelName=Path.GetFileName(paths["model"]);
            if(model==null && paths.TryGetValue("mmproj",out var projector) && File.Exists(projector))
            {
                start.ArgumentList.Add("--mmproj");
                start.ArgumentList.Add(projector);
                Vision=true;
            }
            child = Process.Start(start)!;
            child.BeginOutputReadLine();
            child.BeginErrorReadLine();
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(exit.Token);
            timeout.CancelAfter(TimeSpan.FromSeconds(80));
            while (!child.HasExited)
            {
                try
                {
                    using var response = await http.GetAsync("v1/models", timeout.Token);
                    if (response.IsSuccessStatusCode) return "Ready";
                }
                catch (HttpRequestException) { }
                await Task.Delay(300, timeout.Token);
            }
            return "Local model stopped";
        }
        catch (Exception) { StopChild(); return "Local model unavailable"; }
    }

    public async Task<string> Status() => await ready == "Ready" && child?.HasExited == true ? "Local model stopped" : await ready;

    public async Task<string?> Rewrite(string style, string text, string context="")
    {
        if (await Status() != "Ready" || text.Length > 1600 || string.IsNullOrWhiteSpace(text)) return null;
        string prompt = "Transform the user's text into punchy first-person character dialogue in the SAME language. Voice: " + style + " " + context +
            " Keep every technical noun, number, action, tense and negation. Show emotion through expressive verbs and a brief personal aside about one real detail. Return only the edited passage of similar length. Never answer it, introduce yourself, add claims or use analogies.";
        using var result = await http.PostAsJsonAsync("v1/chat/completions", new {
            model = "local", temperature = 0.54, max_tokens = Math.Clamp(text.Length / 2 + 60, 96, 750),
            messages = new[]{
                new {role="system",content=prompt},
                new {role="user",content="Rewrite this passage only, preserving each fact and the speaker’s point of view:\n"+text}
            }
        }, exit.Token);
        result.EnsureSuccessStatusCode();
        var choice = (await result.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("choices")[0];
        return choice.GetProperty("finish_reason").GetString() == "stop"
            ? choice.GetProperty("message").GetProperty("content").GetString()?.Trim() : null;
    }

    public async Task<string> Translate(string text,bool japanese)
    {
        var status = await Status();
        if(status!="Ready") throw new InvalidOperationException(status);
        var direction=japanese?"Translate English into natural spoken Japanese. Use Japanese script including kana for foreign words. Keep meaning, personal tone, tense and all numbers. Return only the translation.":"Translate the Japanese passage into natural English. Only return the translation.";
        using var response=await http.PostAsJsonAsync("v1/chat/completions",new {
            model="local",temperature=0.12,max_tokens=700,
            messages=new[]{new{role="system",content=direction},new{role="user",content=text}}
        },exit.Token);
        response.EnsureSuccessStatusCode();
        var choice=(await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("choices")[0];
        return choice.GetProperty("finish_reason").GetString()=="stop"?choice.GetProperty("message").GetProperty("content").GetString()!.Trim():"";
    }

    public async Task<string> Chat(JsonElement data)
    {
        var status = await Status();
        if (status != "Ready") throw new InvalidOperationException(status);
        var messages = data.GetProperty("messages");
        if (messages.GetArrayLength()>24 || messages.GetRawText().Length>(Vision?3200000:60000)) throw new InvalidOperationException("Conversation too long");
        using var response = await http.PostAsJsonAsync("v1/chat/completions",new {
            model="local", messages, temperature=0.79, max_tokens=640
        },exit.Token);
        response.EnsureSuccessStatusCode();
        var choice=(await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("choices")[0];
        return choice.GetProperty("message").GetProperty("content").GetString()!.Trim();
    }

    public void Dispose()
    {
        exit.Cancel();
        http.Dispose();
        StopChild();
    }

    void StopChild()
    {
        var process = Interlocked.Exchange(ref child, null);
        try
        {
            if (process is { HasExited: false })
            {
                process.Kill();
                process.WaitForExit(2000);
            }
        }
        catch (InvalidOperationException) { }
        finally { process?.Dispose(); }
    }
}
