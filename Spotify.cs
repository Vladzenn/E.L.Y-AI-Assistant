using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Ely;

sealed partial class Desktop
{
    static bool SpotifyAddress(string raw)
    {
        if (!Uri.TryCreate(raw,UriKind.Absolute,out var uri) || uri.UserInfo.Length!=0 ||
            uri.Scheme is not ("https" or "http") || uri.Host == "ely.local") return false;
        return (uri.Scheme=="https" && uri.IsDefaultPort &&
            (uri.Host=="spotify.com" || uri.Host.EndsWith(".spotify.com",StringComparison.Ordinal) ||
             uri.Host is "accounts.google.com" or "appleid.apple.com" or "account.apple.com" or "www.facebook.com"));
    }
    // Spotify also plays through audio elements that are never attached to the DOM.
    const string SpotifyFade = """
        (()=>{
          if(window!==top || location.origin!=='https://open.spotify.com')return;
          let current, ramp, bypass=false;
          function finish(){
            if(!ramp)return;
            const {media,volume,timer}=ramp;
            ramp=null;
            clearInterval(timer);
            media.volume=volume;
          }
          function fade(media,up,done){
            const start=media.volume;
            const volume=ramp?.media===media?ramp.volume:start;
            finish();
            const from=up?0:start, to=up?volume:0;
            const began=performance.now();
            media.volume=from;
            const timer=setInterval(()=>{
              const t=Math.min(1,(performance.now()-began)/200);
              media.volume=from+(to-from)*(1-Math.cos(t*Math.PI))/2;
              if(t<1)return;
              clearInterval(timer);
              if(up)finish();
              else if(done){
                if(!media.paused)done();
                setTimeout(()=>{if(ramp?.timer===timer)finish()},350);
              }
            },15);
            ramp={media,volume,timer,up};
          }
          const play=HTMLMediaElement.prototype.play;
          HTMLMediaElement.prototype.play=function(...args){
            current=this;
            if(this.paused && !this.muted && this.volume>0){
              this.addEventListener('playing',()=>{
                if(!this.paused && current===this && !ramp)fade(this,true);
              },{once:true});
              this.addEventListener('pause',()=>{if(ramp?.media===this)finish()},{once:true});
            }
            return play.apply(this,args);
          };
          const playing=()=>current&&!current.paused?current:
            [...document.querySelectorAll('audio,video')].find(m=>!m.paused);
          window.elySpotifyStop=()=>{
            const media=playing();
            if(!media)return false;
            fade(media,false);
            return true;
          };
          document.addEventListener('click',e=>{
            const button=e.target.closest?.('button[data-testid="control-button-playpause"]');
            if(!button||bypass)return;
            const media=playing();
            if(!media)return;
            e.preventDefault();
            e.stopImmediatePropagation();
            if(ramp&&!ramp.up){finish();return}
            fade(media,false,()=>{
              bypass=true;
              try{button.click()}finally{bypass=false}
            });
          },true);
        })()
        """;

    readonly SemaphoreSlim musicLock=new(1,1);
    WebView2? spotify;
    CancellationTokenSource? spotifyIdle;
    void CloseSpotify(){
        spotifyIdle?.Cancel();
        spotify?.Dispose();
        spotify=null;
    }
    async void RestSpotify(WebView2 view){
        spotifyIdle?.Cancel();
        using var timer=new CancellationTokenSource();
        spotifyIdle=timer;
        try{
            await Task.Delay(12000,timer.Token);
            if(view.IsDisposed || view.Visible || view.CoreWebView2.IsDocumentPlayingAudio)return;
            if(await view.CoreWebView2.TrySuspendAsync() && !view.IsDisposed && view.Visible)view.CoreWebView2.Resume();
        }catch(Exception ex) when(ex is OperationCanceledException or InvalidOperationException or System.Runtime.InteropServices.COMException){}
        finally{if(spotifyIdle==timer)spotifyIdle=null;}
    }
    async Task<WebView2> CreateSpotify(){
        // Retain existing Spotify sign-ins. No extensions, native commands or external navigation.
        var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(home,"Browser"));
        var view=new WebView2{Visible=false,AllowExternalDrop=false,DefaultBackgroundColor=Color.Black};
        Controls.Add(view);
        try{
            await view.EnsureCoreWebView2Async(env);
            var core=view.CoreWebView2;
            core.Settings.IsWebMessageEnabled=false;
            core.Settings.AreHostObjectsAllowed=false;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.IsPasswordAutosaveEnabled=false;
            core.Settings.IsGeneralAutofillEnabled=false;
            await core.AddScriptToExecuteOnDocumentCreatedAsync(SpotifyFade);
            core.NavigationStarting+=(_,e)=>e.Cancel=!SpotifyAddress(e.Uri);
            core.NewWindowRequested+=(_,e)=>{
                e.Handled=true;
                if(view.Visible && e.IsUserInitiated && SpotifyAddress(e.Uri))core.Navigate(e.Uri);
            };
            core.LaunchingExternalUriScheme+=(_,e)=>e.Cancel=true;
            core.PermissionRequested+=(_,e)=>e.State=CoreWebView2PermissionState.Deny;
            core.DownloadStarting+=(_,e)=>e.Cancel=true;
            core.IsDocumentPlayingAudioChanged+=(_,_)=>{
                if(!view.IsDisposed && !view.Visible && !core.IsDocumentPlayingAudio)RestSpotify(view);
            };
            core.Navigate("https://open.spotify.com/");
            return view;
        }catch{view.Dispose();throw;}
    }
    async Task<object?> SpotifyCommand(JsonElement data){
        var action=Field(data,"action");
        await musicLock.WaitAsync();
        try{
            if(action=="close"){
                try{
                    if(spotify?.CoreWebView2 is {IsSuspended:false} music &&
                        await music.ExecuteScriptAsync("window.elySpotifyStop?.()").WaitAsync(TimeSpan.FromMilliseconds(150))=="true")
                        await Task.Delay(230);
                }catch(Exception ex) when(ex is TimeoutException or InvalidOperationException or System.Runtime.InteropServices.COMException){}
                CloseSpotify();
                return null;
            }
            if(action=="show"){
                var bounds=Rectangle.Intersect(ClientRectangle,new Rectangle(data.GetProperty("x").GetInt32(),data.GetProperty("y").GetInt32(),data.GetProperty("w").GetInt32(),data.GetProperty("h").GetInt32()));
                if(bounds.IsEmpty)return null;
                spotify??=await CreateSpotify();
                spotifyIdle?.Cancel();
                spotify.Bounds=bounds;
                spotify.BringToFront();
                ViewMemory(spotify.CoreWebView2,true);
                if(spotify.CoreWebView2.IsSuspended)spotify.CoreWebView2.Resume();
                spotify.Visible=true;
            }
            if(spotify is not {} view || view.IsDisposed)return null;
            var core=view.CoreWebView2;
            if(action=="hide"){
                view.Visible=false;
                ViewMemory(core,false);
                RestSpotify(view);
                return null;
            }
                if(action is "previous" or "playpause" or "next"){
                    if(core.IsSuspended)core.Resume();
                    if(!view.Visible)RestSpotify(view);
                    if(!core.Source.StartsWith("https://open.spotify.com/",StringComparison.Ordinal))throw new Exception("Open the Spotify player first.");
                    var button=action=="previous"?"skip-back":action=="next"?"skip-forward":"playpause";
                    var ok=await core.ExecuteScriptAsync($$"""
                        (()=>{if(location.origin!=='https://open.spotify.com')return false;
                        const label={{JsonSerializer.Serialize(action=="previous"?"Previous":action=="next"?"Next":"Play|Pause")}};
                        const scope=document.querySelector('[data-testid="player-controls"],[data-testid="now-playing-bar"],footer');
                        const b=document.querySelector('button[data-testid="control-button-{{button}}"], [data-testid="control-button-{{button}}"] button') ||
                          [...(scope?.querySelectorAll('button[aria-label]')||[])].find(el=>new RegExp('^('+label+')( track)?$','i').test(el.ariaLabel));
                        if(!b||b.disabled||b.getAttribute('aria-disabled')==='true')return false;
                        b.click();return true})()
                        """).WaitAsync(TimeSpan.FromSeconds(2));
                    if(ok!="true")throw new Exception("Spotify has not enabled that control. Select a track or check the playback device.");
                }
                if(action is "library" or "home" && core.IsSuspended)core.Resume();
                if(action=="library")core.Navigate("https://open.spotify.com/collection/playlists");
                if(action=="home")core.Navigate("https://open.spotify.com/");
                string[]? track=null;
                if(action is "status" or "show" && !core.IsSuspended && core.Source.StartsWith("https://open.spotify.com/")){
                    var result=await core.ExecuteScriptAsync("""
                        location.origin==='https://open.spotify.com'?['context-item-info-title','context-item-info-artist','playback-position','playback-duration'].map(k=>document.querySelector('[data-testid="'+k+'"]')?.textContent?.trim().slice(0,150)||''):null
                        """).WaitAsync(TimeSpan.FromSeconds(2));
                    track=JsonSerializer.Deserialize<string[]>(result);
                }
                return new {track,playing=core.IsDocumentPlayingAudio,title=core.DocumentTitle,site=Uri.TryCreate(core.Source,UriKind.Absolute,out var current)?current.Host:""};
        }finally{musicLock.Release();}
    }
}
