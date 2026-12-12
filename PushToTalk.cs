using Windows.Media.SpeechRecognition;
using System.Runtime.InteropServices;

namespace Ely;

sealed class PushToTalk : IDisposable
{
    readonly TaskCompletionSource<bool> release = new(TaskCreationOptions.RunContinuationsAsynchronously);
    readonly TaskCompletionSource<SpeechRecognitionResultStatus> completed = new(TaskCreationOptions.RunContinuationsAsynchronously);
    readonly List<string> phrases = [];
    SpeechRecognizer? recognizer;
    bool endOnPhrase;
    bool cancelled;
    bool rejected;
    string? failure;

    public void Release() => release.TrySetResult(true);

    public void Cancel(string? reason = null)
    {
        cancelled = true;
        failure ??= reason;
        release.TrySetResult(false);
    }

    public async Task Prepare()
    {
        recognizer = new SpeechRecognizer();
        recognizer.Constraints.Add(new SpeechRecognitionTopicConstraint(SpeechRecognitionScenario.Dictation, "command"));
        var result = await recognizer.CompileConstraintsAsync().AsTask().WaitAsync(TimeSpan.FromSeconds(10));
        Check(result.Status);
    }

    static void Check(SpeechRecognitionResultStatus status)
    {
        if (status != SpeechRecognitionResultStatus.Success)
            throw new InvalidOperationException($"Windows speech recognition returned {status}. Check the microphone, language and online speech settings.");
    }

    void OnResult(SpeechContinuousRecognitionSession sender, SpeechContinuousRecognitionResultGeneratedEventArgs args)
    {
        var result = args.Result;
        lock (phrases)
        {
            if (result.Status != SpeechRecognitionResultStatus.Success || result.Confidence == SpeechRecognitionConfidence.Rejected)
                rejected = true;
            else if (!string.IsNullOrWhiteSpace(result.Text))
                phrases.Add(result.Text.Trim());
            if (endOnPhrase) Release();
        }
    }

    public async Task<string> Capture(Func<bool>? held, Action<string> stage, bool singlePhrase = false)
    {
        endOnPhrase = singlePhrase;
        using var poll = new System.Windows.Forms.Timer { Interval = 20 };
        var began = Environment.TickCount64;
        poll.Tick += (_, _) =>
        {
            if (Environment.TickCount64 - began > 120000) Cancel("Voice command timed out. Nothing sent.");
            else if (held != null && !held()) Release();
        };
        if (held != null && !held()) return "";
        poll.Start();
        try
        {
            await Prepare();
            if (release.Task.IsCompleted || (held != null && !held())) return "";
            var session = recognizer!.ContinuousRecognitionSession;
            session.ResultGenerated += OnResult;
            session.Completed += (_, args) => completed.TrySetResult(args.Status);
            await session.StartAsync().AsTask().WaitAsync(TimeSpan.FromSeconds(12));
            if (release.Task.IsCompleted || (held != null && !held()))
            {
                await session.CancelAsync().AsTask().WaitAsync(TimeSpan.FromSeconds(5));
                return "";
            }
            stage("Listening");
            await Task.WhenAny(release.Task, completed.Task);
            poll.Stop();
            if (!release.Task.IsCompleted)
            {
                Check(await completed.Task);
                throw new InvalidOperationException("Windows stopped listening before release. Nothing sent.");
            }
            if (cancelled)
            {
                await session.CancelAsync().AsTask().WaitAsync(TimeSpan.FromSeconds(5));
                if (failure != null) throw new InvalidOperationException(failure);
                return "";
            }
            stage("Transcribing");
            await session.StopAsync().AsTask().WaitAsync(TimeSpan.FromSeconds(15));
            Check(await completed.Task.WaitAsync(TimeSpan.FromSeconds(5)));
            if (cancelled) return "";
            lock (phrases)
            {
                if (rejected) throw new InvalidOperationException("Windows could not recognize the full command. Nothing sent.");
                if (phrases.Count == 0) throw new InvalidOperationException("No speech recognized. Nothing sent.");
                return string.Join(" ", phrases);
            }
        }
        catch (Exception e) when (e.HResult == unchecked((int)0x80045509))
        {
            throw new InvalidOperationException("To use push-to-talk, turn on Online speech recognition in Windows. Microsoft processes your speech online. Nothing sent (0x80045509).", e);
        }
        catch (Exception e) when (e is COMException or UnauthorizedAccessException or TimeoutException)
        {
            throw new InvalidOperationException($"Windows voice input failed (0x{e.HResult:X8}). Check microphone access and Online speech recognition in Windows Settings. Nothing sent.", e);
        }
        finally { poll.Stop(); Dispose(); }
    }

    public void Dispose()
    {
        recognizer?.Dispose();
        recognizer = null;
    }
}
