using System.Diagnostics;
using System.Globalization;
using System.Security;
using System.Speech.Synthesis;
using System.Text;
using System.Text.Json;

namespace Ely;

static class Voice
{
    static readonly System.Net.Http.HttpClient Japanese = new(new System.Net.Http.HttpClientHandler {AllowAutoRedirect=false,UseProxy=false}){BaseAddress=new Uri("http://127.0.0.1:50021/"),Timeout=TimeSpan.FromSeconds(45)};
    public static async Task<string> Voicevox(JsonElement options){
        int speaker=options.GetProperty("voicevox").GetInt32();
        var text=Uri.EscapeDataString(options.GetProperty("text").GetString()!);
        using var query=await Japanese.PostAsync($"audio_query?speaker={speaker}&text={text}",null);
        query.EnsureSuccessStatusCode();
        var settings=System.Text.Json.Nodes.JsonNode.Parse(await query.Content.ReadAsStringAsync())!;
        settings["speedScale"]=Math.Pow(1.07,options.GetProperty("rate").GetInt32());
        using var content=new StringContent(settings.ToJsonString(),Encoding.UTF8,"application/json");
        using var audio=await Japanese.PostAsync($"synthesis?speaker={speaker}",content);
        audio.EnsureSuccessStatusCode();
        return Convert.ToBase64String(await audio.Content.ReadAsByteArrayAsync());
    }
    static Process? current;
    static readonly Lock Gate = new();
    static Process? worker;
    static readonly System.Threading.Timer Idle = new(_ =>
    {
        lock (Gate)
            if (Environment.TickCount64 >= expires) CloseWorker();
    });
    static long expires;
    static void CloseWorker()
    {
        var child = worker;
        worker = null;
        if (child == null) return;
        try { if (!child.HasExited) child.Kill(true); }
        catch (InvalidOperationException) { }
        finally { child.Dispose(); }
    }
    static string Kokoro(JsonElement options)
    {
        try
        {
            if (worker == null || worker.HasExited)
            {
                CloseWorker();
                var dir = Path.Combine(AppContext.BaseDirectory, "kokoro");
                var info = new ProcessStartInfo(Path.Combine(dir, @"env\Scripts\python.exe"))
                {
                    WorkingDirectory = dir, UseShellExecute = false, CreateNoWindow = true,
                    RedirectStandardInput = true, RedirectStandardOutput = true, StandardInputEncoding = new UTF8Encoding(false)
                };
                using var source = new StreamReader(typeof(Voice).Assembly.GetManifestResourceStream("kokoro_worker.py")!);
                foreach (var arg in new[] { "-I", "-X", "utf8", "-c", source.ReadToEnd() }) info.ArgumentList.Add(arg);
                info.Environment["OPENBLAS_NUM_THREADS"] = "1";
                worker = Process.Start(info) ?? throw new InvalidOperationException();
                WorkerLifetime.Track(worker);
                worker.PriorityClass = ProcessPriorityClass.BelowNormal;
            }
            current = worker;
            worker.StandardInput.WriteLine(options.GetRawText());
            var result = worker.StandardOutput.ReadLineAsync().WaitAsync(TimeSpan.FromSeconds(90)).GetAwaiter().GetResult();
            if (result?.StartsWith("UklG") != true) throw new InvalidOperationException();
            expires = Environment.TickCount64 + 120000;
            Idle.Change(120000, Timeout.Infinite);
            return result;
        }
        catch (Exception error)
        {
            CloseWorker();
            throw new InvalidOperationException("Kokoro could not synthesize speech. Check the local installation or select Windows in Voice settings.", error);
        }
        finally { current = null; }
    }
    public static object List()
    {
        using var speech = new SpeechSynthesizer();
        return speech.GetInstalledVoices().Where(v => v.Enabled).Select(v => new
        {
            name = v.VoiceInfo.Name,
            gender = v.VoiceInfo.Gender.ToString(),
            language = v.VoiceInfo.Culture.Name
        }).ToArray();
    }
    public static string Render(JsonElement options)
    {
        string Get(string k) => options.GetProperty(k).GetString()!;
        var text = Get("text");
        if(options.TryGetProperty("messenger",out var flag)&&flag.ValueKind==JsonValueKind.True){
            text=MessengerPronunciation.Read(text);
            var payload=System.Text.Json.Nodes.JsonNode.Parse(options.GetRawText())!;
            payload["text"]=text;
            options=JsonSerializer.SerializeToElement(payload);
        }
        int rate = options.GetProperty("rate").GetInt32();
        lock (Gate)
        {
            if (Get("engine") == "Kokoro") return Kokoro(options);
            if (Get("engine") == "Piper") return Piper(Get("piper"), Get("onnx"), text, rate);
            using var speech = new SpeechSynthesizer();
            if (Get("voice").Length > 0) speech.SelectVoice(Get("voice"));
            using var buffer = new MemoryStream();
            speech.SetOutputToWaveStream(buffer);
            speech.Rate = rate;
            int pitch = options.GetProperty("pitch").GetInt32();
            if (pitch == 0) speech.Speak(text);
            else speech.SpeakSsml($"<speak version='1.0' xml:lang='{speech.Voice.Culture.Name}' xmlns='http://www.w3.org/2001/10/synthesis'><prosody pitch='{pitch:+0;-0;0}%'>{SecurityElement.Escape(text)}</prosody></speak>");
            speech.SetOutputToNull();
            return Convert.ToBase64String(buffer.ToArray());
        }
    }
    static string Piper(string exe, string model, string text, int rate)
    {
        if (!Path.IsPathFullyQualified(exe) || !File.Exists(exe) || !Path.GetFileName(exe).Equals("piper.exe", StringComparison.OrdinalIgnoreCase) || !model.EndsWith(".onnx") || !File.Exists(model))
            throw new Exception("Choose a trusted piper.exe and an installed .onnx voice.");
        string temp = Path.Combine(Path.GetTempPath(), Guid.NewGuid() + ".wav");
        var info = new ProcessStartInfo(exe) { UseShellExecute = false, CreateNoWindow = true, RedirectStandardInput = true, StandardInputEncoding = new UTF8Encoding(false), WorkingDirectory = Path.GetDirectoryName(exe)! };
        foreach (var arg in new[] { "--model", model, "--output_file", temp, "--length_scale", Math.Pow(1.1, -rate).ToString(CultureInfo.InvariantCulture) }) info.ArgumentList.Add(arg);
        using var child = new Process { StartInfo = info };
        try
        {
            child.Start();
            current = child;
            child.StandardInput.WriteLine(text);
            child.StandardInput.Close();
            if (!child.WaitForExit(60000)) { child.Kill(true); throw new Exception("Piper timed out."); }
            if (child.ExitCode != 0) throw new Exception("Piper failed. Check the voice model and its .onnx.json file.");
            return Convert.ToBase64String(File.ReadAllBytes(temp));
        }
        finally { current = null; File.Delete(temp); }
    }
    public static void Cancel() { try { current?.Kill(true); } catch (InvalidOperationException) { } }
}
