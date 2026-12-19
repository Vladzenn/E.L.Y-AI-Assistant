using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Text.Json;

namespace Ely;
sealed partial class Desktop
{
    WebView2? messenger;

    Rectangle messengerBounds;

    static bool FacebookPage(string url) => Uri.TryCreate(url,UriKind.Absolute,out var u)
        && u.Scheme == "https" && u.UserInfo == "" && u.IsDefaultPort &&
        (u.Host == "facebook.com" || u.Host.EndsWith(".facebook.com",StringComparison.Ordinal));

    async Task StartMessenger()
    {
        var env = await CoreWebView2Environment.CreateAsync(null,Path.Combine(home,"FacebookMessenger"));
        if (IsDisposed) return;
        var view = messenger = new WebView2 { Visible=false,Size=new Size(1024,720),DefaultBackgroundColor=Color.Black };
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

    readonly System.Windows.Forms.Timer messengerTimer=new(){Interval=2200};
    readonly SemaphoreSlim messengerGate=new(1,1);
    string watchedThread="";
    int alertVolume, watchVersion;
    bool ticking, messengerUnread, lowMemory;
    string? lastWatchStatus;
    internal sealed record Signal(bool open,string source,bool incoming,string key);
    Signal? previousSignal;
    System.Media.SoundPlayer? alertPlayer;

    async Task EnsureMessenger()
    {
        if(messenger?.CoreWebView2!=null)return;
        try { await StartMessenger(); }
        catch { messenger?.Dispose(); messenger=null; throw; }
    }

    // Serialize view changes so an older asynchronous suspension cannot win a tab switch.
    async Task UpdateMessenger()
    {
        await messengerGate.WaitAsync();
        try {
            if(IsDisposed)return;
            if(!messengerBounds.IsEmpty || watchedThread.Length>0)await EnsureMessenger();
            if(IsDisposed || messenger?.CoreWebView2 is not {} core)return;
            bool show=!messengerBounds.IsEmpty;
            bool monitor=!show && watchedThread.Length>0;
            core.IsMuted=!show;
            if(!show) messenger.Visible=false;
            if(core.IsSuspended && (show || monitor))core.Resume();
            if(lowMemory!=monitor){
                BrowserMemory(core,!monitor);
                lowMemory=monitor;
            }
            if(show){
                messenger.Bounds=messengerBounds;
                messenger.BringToFront();
                messenger.Visible=true;
            } else if(!monitor && !core.IsSuspended)await core.TrySuspendAsync();
        }finally{messengerGate.Release();}
    }

    Task PositionMessenger(JsonElement data)
    {
        int Px(string k)=>data.GetProperty(k).GetInt32();
        messengerBounds=data.ValueKind==JsonValueKind.Null?Rectangle.Empty:
            Rectangle.Intersect(ClientRectangle,new Rectangle(Px("x"),Px("y"),Px("w"),Px("h")));
        return UpdateMessenger();
    }

    async Task ConfigureWatch(JsonElement data)
    {
        var id=data.GetProperty("id").GetString()??"";
        alertVolume=Math.Clamp(data.GetProperty("volume").GetInt32(),0,100);
        if(id==watchedThread && (id=="" || messengerTimer.Enabled))return;
        messengerTimer.Stop();
        watchVersion++;
        previousSignal=null;
        watchedThread=id;
        messengerUnread=false;
        SetWatchStatus(id.Length>0?"Connecting":"Off",true);
        if(id.Length!=0)messengerTimer.Start();
        await UpdateMessenger();
        if(id.Length!=0)await CheckMessages();
    }
    void SetWatchStatus(string status,bool force=false){
        if(IsDisposed || (lastWatchStatus==status && !force))return;
        lastWatchStatus=status;
        Emit(new {messengerStatus=status,messengerDot=messengerUnread});
    }

    async Task CheckMessages(){
        if(ticking||IsDisposed||watchedThread.Length==0)return;
        ticking=true;
        var version=watchVersion;
        try{
            if(messenger?.CoreWebView2==null)await UpdateMessenger();
            var signal=await WatchMessenger(watchedThread);
            if(IsDisposed||version!=watchVersion)return;
            if(signal==null){SetWatchStatus("Starred chat not detected. Keep it in the Messenger list.");return;}
            bool reading=signal.open && messenger is {Visible:true} && Visible && WindowState!=FormWindowState.Minimized && ContainsFocus;
            var before=messengerUnread;
            var fresh=Arrived(previousSignal,signal);
            previousSignal=signal;
            if(reading)messengerUnread=false;
            else if(fresh){
                messengerUnread=true;
                if(alertVolume>0)PlayMessageSound(alertVolume);
            }
            SetWatchStatus("Watching starred chat",before!=messengerUnread);
        } catch(Exception){if(version==watchVersion)SetWatchStatus("Alert check failed. Retrying.",true);}
        finally{ticking=false;}
    }
    internal static bool Arrived(Signal? prior,Signal now)=>
        prior!=null && prior.source==now.source && now.incoming && (!prior.incoming || prior.key!=now.key);

    internal static MemoryStream ChimeWave(int volume){
        const int rate=24000, frames=12000;
        var wave=new MemoryStream();
        using var writer=new BinaryWriter(wave,System.Text.Encoding.ASCII,true);
        writer.Write("RIFF"u8);writer.Write(36+frames*2);writer.Write("WAVEfmt "u8);
        writer.Write(16);writer.Write((short)1);writer.Write((short)1);writer.Write(rate);
        writer.Write(rate*2);writer.Write((short)2);writer.Write((short)16);
        writer.Write("data"u8);writer.Write(frames*2);
        static double Note(double t,double hz)=>t<0?0:Math.Min(1,t*130)*Math.Exp(-11*t)*Math.Sin(Math.Tau*hz*t);
        for(int i=0;i<frames;i++){
            double t=(double)i/rate;
            writer.Write((short)(180*volume*(Note(t,784)+Note(t-.12,1175))*Math.Min(1,(frames-i)/300.0)));
        }
        wave.Position=0;
        return wave;
    }
    void PlayMessageSound(int volume){
        if(volume<=0)return;
        alertPlayer?.Dispose();
        alertPlayer=new System.Media.SoundPlayer(ChimeWave(Math.Min(volume,100)));
        alertPlayer.Play();
    }

    async Task<JsonElement?> MessengerSnapshot(JsonElement data,bool poll=false)
    {
        if(messenger is not { Visible:true, CoreWebView2:{} core } || !FacebookPage(core.Source)) return null;
        var start=core.Source;
        var allowed = data.GetString() ?? "";
        var json=await core.ExecuteScriptAsync($$"""
          (() => {
            if (!['www.facebook.com','facebook.com'].includes(location.hostname) || document.hidden) return null;
            if ({{(poll ? "true" : "false")}}) {
              const key=Symbol.for("ely.messenger.changes");
              let tracker=window[key];
              if(!tracker){
                tracker=window[key]={dirty:true,path:'',last:0};
                const changed=()=>{tracker.dirty=true};
                new MutationObserver(changed).observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','aria-selected','aria-current','aria-hidden']});
                document.addEventListener('scroll',changed,true);
                window.addEventListener('resize',changed);
              }
              if(!tracker.dirty && tracker.path===location.pathname && performance.now()-tracker.last<10000)return {unchanged:true};
              tracker.dirty=false;
              tracker.path=location.pathname;
              tracker.last=performance.now();
            }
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
    async Task<Signal?> WatchMessenger(string id)
    {
        if(messenger?.CoreWebView2 is not {} core || !FacebookPage(core.Source))return null;
        var start=core.Source;
        var json=await core.ExecuteScriptAsync($$"""
          (() => {
            if(!['www.facebook.com','facebook.com'].includes(location.hostname))return null;
            const id={{JsonSerializer.Serialize(id)}};
            const route=p=>p.match(/^\/messages\/(?:(?:e2ee|archived|requests|filtered)\/)*t\/([a-zA-Z0-9._-]+)(?:\/|$)/)?.[1];
            const current=route(location.pathname);
            let link;
            function findLink(){
              for(const a of document.querySelectorAll('a[href*="/messages/"]'))
                if(route(a.pathname)===id && !a.closest('[aria-hidden=true]'))return a;
            }
            if(!current)link=findLink();
            const open=current===id || (!current && !!link?.closest('[aria-current="page"],[aria-current="true"],[aria-selected=true]'));
            // Only the selected thread's change indicator leaves this view.
            const stamp=value=>{
              let h=17;
              for(const c of value)h=(31*h+c.charCodeAt(0))|0;
              return String(h)
            };
            if(open){
              const timeline='[role="log"],[role="grid"],[aria-label^="Messages in" i],[aria-label^="Messages with" i]';
              const list=Array.from(document.querySelectorAll(timeline)).find(n=>
                !n.closest('nav,[role=navigation],[role=complementary],[aria-hidden=true]') &&
                !n.querySelector('a[href*="/messages/"]') && n.getBoundingClientRect().width>0);
              if(list){
                const nodes=list.querySelectorAll('[role="row"],[data-message-id],[role="listitem"],[role="article"]');
                const frame=list.getBoundingClientRect();
                for(let i=nodes.length-1;i>=Math.max(0,nodes.length-10);i--){
                  const last=nodes[i];
                  const bubble=Array.from(last.querySelectorAll('[dir=auto],video,audio,img[alt]:not([alt*=profile i])')).find(n=>
                    !n.closest('button,[role=button],[role=status],time,[aria-hidden=true],[role=toolbar]') &&
                    !n.querySelector('[dir=auto]') && n.getBoundingClientRect().width>0 &&
                    !/^(?:seen|today|yesterday|\d{1,2}:\d{2}(?:\s*[ap]m)?)$/i.test(n.textContent.trim()));
                  if(!bubble)continue;
                  const rect=bubble.getBoundingClientRect();
                  const labels=[last,...last.querySelectorAll('[aria-label]')].map(n=>n.getAttribute('aria-label')||'');
                  const outgoing=labels.some(t=>/^(?:you (?:sent|replied)|sent by you|you:)/i.test(t));
                  const incoming=!outgoing && (labels.some(t=>/^.+ (?:sent|replied)\b/i.test(t)) ||
                       rect.left-frame.left+10<frame.right-rect.right);
                  const recent=[];
                  for(let j=i;j>=Math.max(i-3,0);j--){
                    const n=nodes[j];
                    recent.push(n.dataset.messageId||n.querySelector('[dir=auto]')?.textContent||'');
                  }
                  return {open,source:'row',incoming,key:stamp(last.closest('[data-message-id]')?.dataset.messageId||recent.join('|'))};
                }
              }
            }
            link??=findLink();
            if(!link)return null;
            const row=link.closest('[role=row],[role=listitem]')||link;
            const unread=!!row.querySelector('[aria-label*="unread" i],[data-testid="unread"],[data-unread="true"]')||
               /\bunread\b/i.test((row.getAttribute('aria-label')||'')+' '+(link.getAttribute('aria-label')||''));
            const parts=Array.from(link.querySelectorAll('[dir=auto]')).filter(n=>!n.querySelector('[dir=auto]')&&!n.closest('time,abbr,[aria-hidden=true]')).filter(n=>n.textContent.trim());
            const partsNode=parts[1],preview=partsNode?.textContent.trim()||'';
            const outgoing=/^(?:you:|you sent\b|you replied\b)/i.test(preview);
            return {open,source:'sidebar',incoming:(unread||(!!preview&&Number(getComputedStyle(partsNode).fontWeight)>=600))&&!outgoing,key:stamp(preview)};
          })()
          """);
        if(core.Source!=start || watchedThread!=id)return null;
        return JsonSerializer.Deserialize<Signal?>(json);
    }
}
