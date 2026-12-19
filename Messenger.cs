using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Text.Json;

namespace Ely;
sealed partial class Desktop
{
    WebView2? messenger;
    Task? messengerStart;
    Rectangle messengerBounds;

    static bool FacebookPage(string url) => Uri.TryCreate(url,UriKind.Absolute,out var u)
        && u.Scheme == "https" && u.UserInfo == "" && u.IsDefaultPort &&
        (u.Host == "facebook.com" || u.Host.EndsWith(".facebook.com",StringComparison.Ordinal));

    async Task StartMessenger()
    {
        var env = await CoreWebView2Environment.CreateAsync(null,Path.Combine(home,"FacebookMessenger"));
        if (IsDisposed) return;
        var view = messenger = new WebView2 { Visible=false,DefaultBackgroundColor=Color.Black };
        Controls.Add(view);
        await view.EnsureCoreWebView2Async(env);
        var core = view.CoreWebView2;
        core.IsMuted=messengerBounds.IsEmpty;
        core.Settings.IsWebMessageEnabled=false;
        core.Settings.AreHostObjectsAllowed=false;
        core.Settings.AreDevToolsEnabled=false;
        core.NavigationStarting += (_,e) => { if(!FacebookPage(e.Uri)) e.Cancel=true; };
        core.NewWindowRequested += (_,e) => {
            e.Handled=true;
            if(e.IsUserInitiated && FacebookPage(e.Uri)) core.Navigate(e.Uri);
        };
        core.PermissionRequested += (_,e) => e.State=CoreWebView2PermissionState.Deny;
        core.Navigate("https://www.facebook.com/messages/");
    }

    async Task PositionMessenger(JsonElement data)
    {
        if(data.ValueKind == JsonValueKind.Null) {
            messengerBounds = Rectangle.Empty;
            if(messenger != null) {
                messenger.Visible=false;
                if(messenger.CoreWebView2 is {} hidden){ hidden.IsMuted=true; if(watchedThread.Length==0)await hidden.TrySuspendAsync(); }
            }
            return;
        }
        int Px(string k) => data.GetProperty(k).GetInt32();
        messengerBounds=Rectangle.Intersect(ClientRectangle,new Rectangle(Px("x"),Px("y"),Px("w"),Px("h")));
        try { await (messengerStart ??= StartMessenger()); }
        catch { messenger?.Dispose(); messenger=null; messengerStart=null; throw; }
        if(IsDisposed || messengerBounds.IsEmpty || messenger == null) return;
        messenger.Bounds=messengerBounds;
        messenger.BringToFront();
        messenger.CoreWebView2.Resume();
        messenger.Visible=true;
        messenger.CoreWebView2.IsMuted=false;
    }

    async Task<JsonElement?> MessengerSnapshot(JsonElement data)
    {
        if(messenger is not { Visible:true, CoreWebView2:{} core } || !FacebookPage(core.Source)) return null;
        var start=core.Source;
        var allowed = data.GetString() ?? "";
        var json=await core.ExecuteScriptAsync($$"""
          (() => {
            if (!['www.facebook.com','facebook.com'].includes(location.hostname) || document.hidden) return null;
            const route=p=>p.match(/^\/messages\/(?:(?:e2ee|archived|requests|filtered)\/)*t\/([a-zA-Z0-9._-]+)(?:\/|$)/)?.[1];
            const visible=n=>n.getClientRects().length && !n.closest('[aria-hidden="true"]');
            const all=(root,selector)=>Array.from(root.querySelectorAll(selector)).filter(visible);
            const links=all(document,'a[href*="/messages/"]');
            const selected=links.find(a=>a.closest('[aria-current="page"],[aria-current="true"],[aria-selected="true"]') && route(a.pathname));
            const id=route(location.pathname) || (/^\/messages\/?$/.test(location.pathname) && route(selected?.pathname||''));
            if(!id || (selected && route(selected.pathname)!==id))return null;
            const link=selected||links.find(a=>route(a.pathname)===id);
            const editor=all(document,'[contenteditable="true"],[contenteditable="plaintext-only"],[role="textbox"]').find(n=>!n.closest('[role="navigation"],[role="search"],[role="banner"]') && !/search/i.test(n.getAttribute('aria-label')||n.placeholder||''));
            const main=editor?.closest('[role="main"],main')||all(document,'main,[role="main"]').find(n=>n.querySelector('[role="log"],[role="grid"]'));
            const label=n=>(n?.getAttribute('aria-label')||n?.innerText||'').trim().split('\n')[0];
            const excluded='[role="navigation"],[role="banner"],[role="grid"],[role="log"],[role="row"],nav,[role="dialog"],[contenteditable],a[href*="/messages/"]';
            const actions=Array.from(document.querySelectorAll('a,[role="button"],button,[role="heading"],h1,h2,h3,summary,[role="region"]')).filter(n=>!n.closest(excluded) && visible(n));
            const matches=(n,re)=>re.test(label(n)) || re.test(n.innerText?.trim()||'');
            const group=actions.some(n=>matches(n,/^(?:chat members|group members|members(?: \(\d+\))?|view members|see members|add members|leave (?:chat|group)|manage group|change group name|group chat(?: with .*)?|\d+ (?:members|participants))$/i));
            const profile=actions.find(n=>matches(n,/^(?:profile|view (?:facebook )?profile|see (?:facebook )?profile|view .+['’]s profile)$/i) && !n.closest('[role="complementary"][aria-label="Chats"]'));
            const heading=actions.find(n=>n.matches('h1,h2,h3,[role="heading"]') && !/^(?:chats|messenger|chat info|conversation information|facebook|notifications|customize chat|media & files|privacy & support)$/i.test(label(n)) && label(n));
            const name=(label(link?.querySelector('[dir="auto"]'))||label(heading)||label(link)||'').slice(0,100);
            const kind=group?'group':profile && name?'direct':'unknown';
            const ref={id,name,kind,rows:[]};
            if (kind!=='direct' || id !== {{JsonSerializer.Serialize(allowed)}}) return ref;
            const timeline='[role="grid"],[role="log"],[aria-label^="Messages in" i],[aria-label^="Messages with" i]';
            const grid=all(main||document,timeline).filter(n=>!n.closest('nav,[role="navigation"],[role="complementary"],[role="dialog"]') && !n.querySelector('a[href*="/messages/t/"],a[href*="/messages/e2ee/t/"]')).sort((a,b)=>Number(b.matches('[role="log"],[aria-label*="Messages" i]'))-Number(a.matches('[role="log"],[aria-label*="Messages" i]')))[0];
            if (!grid) return ref;
            const frame=grid.getBoundingClientRect();
            const selector='[role="row"],[role="listitem"],[data-message-id],[role="article"]';
            const rows=Array.from(grid.querySelectorAll(selector)).filter(n=>!n.querySelector(selector));
            const candidates=rows.length?rows:all(grid,'[dir="auto"]').filter(n=>!n.querySelector('[dir="auto"]'));
            for(const row of candidates.slice(-80)){
              const bubbles=row.matches('[dir="auto"]')?[row]:Array.from(row.querySelectorAll('[dir="auto"]'));
              const bubble=bubbles.find(n=>!n.querySelector('[dir="auto"]') && !n.closest('button,[role="button"],[aria-hidden="true"],[role="heading"],time,[role="toolbar"],[role="status"],[contenteditable]') && visible(n) && n.innerText?.trim() && n.innerText.trim()!==name && !/^(?:edited|seen|today|yesterday|you|\d{1,2}:\d{2}(?:\s*[ap]m)?)$/i.test(n.innerText.trim()));
              if (!bubble) continue;
              const rect=bubble.getBoundingClientRect();
              if(rect.bottom<=Math.max(0,frame.top)||rect.top>=Math.min(innerHeight,frame.bottom))continue;
              const labels=[row,...row.querySelectorAll('[aria-label]')].map(n=>n.getAttribute('aria-label')||'');
              const outgoing=labels.some(t=>/^(?:you (?:sent|replied)|sent by you|you:)/i.test(t));
              const left=rect.left-frame.left,right=frame.right-rect.right;
              if(Math.abs(left-right)<12)continue;
              const incoming=!outgoing && left<right && left < frame.width*.28;
              const text=bubble.innerText.trim().slice(0,3000);
              let hash=incoming?1:2;
              for(const c of text) hash=(hash*31+c.charCodeAt(0))|0;
              ref.rows.push({key:row.getAttribute('data-message-id') || String(hash),text:incoming?text:''});
            }
            return ref;
          })()
          """);
        if (core.Source != start || !messenger.Visible) return null;
        return JsonSerializer.Deserialize<JsonElement?>(json);
    }
    string watchedThread = "";
    async Task<JsonElement?> WatchMessenger(JsonElement data)
    {
        var id = data.GetString() ?? "";
        watchedThread = id;
        if (id.Length == 0)
        {
            if (messengerBounds.IsEmpty && messenger?.CoreWebView2 is {} idle)
                await idle.TrySuspendAsync();
            return null;
        }
        try { await (messengerStart ??= StartMessenger()); }
        catch { messenger?.Dispose(); messenger=null; messengerStart=null; throw; }
        if (id != watchedThread || messenger?.CoreWebView2 is not {} core) return null;
        core.Resume();
        if (!FacebookPage(core.Source)) return null;
        var start = core.Source;
        var json = await core.ExecuteScriptAsync($$"""
          (() => {
            if (!['www.facebook.com','facebook.com'].includes(location.hostname)) return null;
            const id={{JsonSerializer.Serialize(id)}};
            const route=p=>p.match(/^\/messages\/(?:(?:e2ee|archived|requests|filtered)\/)*t\/([a-zA-Z0-9._-]+)(?:\/|$)/)?.[1];
            const link=Array.from(document.querySelectorAll('a[href*="/messages/"]')).find(a=>route(a.pathname)===id);
            const current=route(location.pathname);
            const open=current===id || (!current && !!link?.closest('[aria-current="page"],[aria-selected="true"]'));
            // Keep text in the Facebook page. Only send an opaque change indicator.
            const stamp=value=>{
              let h=17;
              for(const c of value)h=(31*h+c.charCodeAt(0))|0;
              return String(h)
            };
            if(open){
              const list=document.querySelector('main [role="log"],[role="main"] [role="log"],main [role="grid"],[role="main"] [aria-label^="Messages in" i]');
              if(list && !list.querySelector('a[href*="/messages/"]')){
                const nodes=Array.from(list.querySelectorAll('[role="row"],[data-message-id],[role="listitem"]'));
                const last=nodes.at(-1);
                const bubble=last?.querySelector('[dir="auto"]');
                if(bubble){
                  const rect=bubble.getBoundingClientRect(),frame=list.getBoundingClientRect();
                  const outgoing=[last,...last.querySelectorAll('[aria-label]')].some(n=>/^(you (sent|replied)|sent by you|you:)/i.test(n.getAttribute('aria-label')||''));
                  const incoming=!outgoing && rect.width>0 && rect.left-frame.left < frame.width*.28 && rect.left-frame.left+12<frame.right-rect.right;
                  return {open,source:'row',incoming,key:stamp(last.dataset.messageId||nodes.slice(-3).map(n=>n.querySelector('[dir="auto"]')?.textContent).join('|'))};
                }
              }
            }
            if(!link)return null;
            const row=link.closest('[role="row"]')||link;
            const incoming=!!row.querySelector('[aria-label*="unread" i],[data-testid="unread"]')||/\bunread\b/i.test(row.getAttribute('aria-label')||link.getAttribute('aria-label')||'');
            const preview=Array.from(link.querySelectorAll('[dir="auto"]')).filter(n=>!n.querySelector('[dir="auto"]')&&!n.closest('time,abbr')).map(n=>n.textContent).slice(0,2).join('|');
            return {open,source:'sidebar',incoming,key:stamp(preview)};
          })()
          """);
        if (watchedThread != id || core.Source != start) return null;
        return JsonSerializer.Deserialize<JsonElement?>(json);
    }
}
