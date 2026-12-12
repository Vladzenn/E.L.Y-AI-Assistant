using System.Diagnostics;
using System.Globalization;
using System.Security;
using System.Speech.Synthesis;
using System.Text;
using System.Text.Json;

namespace Ely;

static class Voice
{
    static Process? current;
    static readonly Lock Gate = new();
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
        int rate = options.GetProperty("rate").GetInt32();
        lock (Gate)
        {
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
