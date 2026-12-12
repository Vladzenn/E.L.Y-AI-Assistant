#if DEBUG
using System.Text.Json;
namespace Ely;

sealed partial class Desktop
{
    async Task VerifyDictation()
    {
        var outcome = new List<string>();
        try
        {
            var core = web.CoreWebView2;
            for (int n = 0; n < 100 && await core.ExecuteScriptAsync("!!document.getElementById('draft')") != "true"; n++)
                await Task.Delay(50);
            await Task.Delay(200);
            using var other = new Dictation(() => { });
            dictation.Bind("Ctrl+Alt+Shift+F8");
            other.Bind("Ctrl+Alt+Shift+F9");
            try
            {
                dictation.Bind("Ctrl+Alt+Shift+F9");
                throw new Exception("Duplicate registration succeeded");
            }
            catch (InvalidOperationException) { outcome.Add("conflict detected"); }
            Hide();
            dictation.TestHotKey();
            for (int n = 0; n < 120 && !dictation.ReachedInput; n++) await Task.Delay(50);
            if (!dictation.ReachedInput || !Visible)
                throw new Exception("Focus verification failed " + await core.ExecuteScriptAsync(
                    "JSON.stringify([document.hasFocus(),document.activeElement?.id,document.querySelector('.error')?.innerText])"));
            outcome.Add("restored and focused draft, stopped before Win+H");
            dictation.Bind("");
            other.Bind("Ctrl+Alt+Shift+F8");
            outcome.Add("shortcut released");
            using var control = new PushToTalk();
            if (await control.Capture(() => false, _ => throw new Exception("Unexpected microphone start")) != "") throw new Exception("Unexpected transcript");
            outcome.Add("released shortcut ignored before capture");
            try { await control.Prepare(); outcome.Add("Windows dictation grammar available"); }
            catch (Exception error) { outcome.Add($"Grammar check 0x{error.HResult:X8} {error.Message}"); }
        }
        catch (Exception ex) { outcome.Add("failed " + ex.Message); }
        finally
        {
            File.WriteAllText("dictation-check.json", JsonSerializer.Serialize(outcome));
            Quit();
        }
    }
}
#endif


