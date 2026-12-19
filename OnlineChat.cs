using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Ely;

sealed partial class Desktop
{
    const string ChatHome = "https://chatgpt.com/";
    WebView2? chatView;
    Task? chatStartup;
    Rectangle chatBounds;

    async Task PositionChat(JsonElement data)
    {
        if (data.ValueKind == JsonValueKind.Null)
        {
            chatBounds = Rectangle.Empty;
            if (chatView != null)
            {
                chatView.Visible = false;
                if (chatView.CoreWebView2 is { } core) { core.IsMuted = true; await core.TrySuspendAsync(); }
            }
            return;
        }
        int Px(string key) => data.GetProperty(key).GetInt32();
        chatBounds = Rectangle.Intersect(ClientRectangle, new Rectangle(Px("x"), Px("y"), Px("w"), Px("h")));
        try { await (chatStartup ??= StartChat()); }
        catch
        {
            chatView?.Dispose();
            chatView = null;
            chatStartup = null;
            throw;
        }
        // A tab change or resize may have arrived during WebView initialization.
        if (IsDisposed || chatBounds.IsEmpty || chatView == null) return;
        chatView.Bounds = chatBounds;
        chatView.BringToFront();
        chatView.CoreWebView2.Resume();
        chatView.Visible = true;
        chatView.CoreWebView2.IsMuted = false;
    }

    async Task StartChat()
    {
        var environment = await CoreWebView2Environment.CreateAsync(null, Path.Combine(home, "ChatGPT"));
        if (IsDisposed) return;
        var view = chatView = new WebView2 { Visible = false, DefaultBackgroundColor = Color.Black };
        Controls.Add(view);
        await view.EnsureCoreWebView2Async(environment);
        var core = view.CoreWebView2;
        // The website never gets the desktop command bridge.
        core.Settings.IsWebMessageEnabled = false;
        core.Settings.AreHostObjectsAllowed = false;
        core.Settings.AreDevToolsEnabled = false;
        core.Settings.IsStatusBarEnabled = false;
        core.Settings.AreBrowserAcceleratorKeysEnabled = false;
        core.NavigationStarting += (_, e) =>
        {
            if (!Uri.TryCreate(e.Uri, UriKind.Absolute, out var uri) ||
                uri.Scheme != "https" || uri.UserInfo.Length != 0 ||
                !(uri.Host is "chatgpt.com" or "openai.com" or "accounts.google.com" or
                    "appleid.apple.com" or "appleid.cdn-apple.com" or "account.apple.com" or
                    "login.live.com" or "login.microsoftonline.com" ||
                  uri.Host.EndsWith(".openai.com") || uri.Host.EndsWith(".chatgpt.com")))
                e.Cancel = true;
        };
        core.NewWindowRequested += (_, e) =>
        {
            e.Handled = true;
            if (!e.IsUserInitiated || !Uri.TryCreate(e.Uri, UriKind.Absolute, out var link) ||
                link.Scheme != "https" || link.UserInfo.Length != 0) return;
            if (link.Host is "chatgpt.com" or "auth.openai.com") core.Navigate(link.AbsoluteUri);
            else if (!testInstance)
                System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(link.AbsoluteUri) { UseShellExecute = true });
        };
        core.PermissionRequested += (_, e) =>
        {
            if (!view.Visible || !e.Uri.StartsWith(ChatHome, StringComparison.Ordinal) ||
                e.PermissionKind != CoreWebView2PermissionKind.Microphone)
                e.State = CoreWebView2PermissionState.Deny;
            else e.SavesInProfile = false;
        };
        core.Navigate(ChatHome);
    }

    async Task<JsonElement?> ReadChatReply(bool read)
    {
        if (chatView is not { Visible: true, CoreWebView2: { } core } ||
            !core.Source.StartsWith(ChatHome, StringComparison.Ordinal)) return null;
        var result = await core.ExecuteScriptAsync($$"""
            (() => {
              if (location.origin !== 'https://chatgpt.com') return null;
              const busy = !!document.querySelector('[data-testid="stop-button"], main .result-streaming');
              const last = Array.from(document.querySelectorAll('[data-message-author-role="assistant"], [data-turn="assistant"], article[data-testid^="conversation-turn-"]:has([data-message-author-role="assistant"])'))
                .filter(el=>el.getClientRects().length).at(-1);
              const prose=last?.querySelectorAll('.markdown, [data-message-content], .prose');
              let text='';
              if (!busy && {{(read ? "true" : "false")}} && last) {
                const sections=Array.from(prose||[]).filter(node=>!node.parentElement?.closest('.markdown,[data-message-content],.prose'));
                text=sections.map(node=>node.innerText).join('\n').trim();
                if (!text) {
                  const copy=last.cloneNode(true);
                  copy.querySelectorAll('button,svg,script,style,nav,[aria-hidden="true"],.sr-only').forEach(el=>el.remove());
                  text=copy.textContent||'';
                }
              }
              return { busy, text: text.trim().slice(0, 32000), id: last?.dataset.messageId || (last?'assistant':''), path: location.pathname };
            })()
            """);
        return JsonSerializer.Deserialize<JsonElement?>(result);
    }
}
