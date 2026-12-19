using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Ely;

sealed partial class Desktop
{
    // Share Chromium processes between unprivileged browsing surfaces. Never
    // share a profile, command bridge or request interception with the desktop UI.
    Task<CoreWebView2Environment>? browserEnvironment;
    readonly Dictionary<string, WebView2> pages = new();
    readonly SemaphoreSlim pageLock = new(1,1);
    static readonly HashSet<string> BlockedHosts = new(
        ("doubleclick.net googlesyndication.com googleadservices.com googletagservices.com google-analytics.com "+
         "adservice.google.com adnxs.com adsrvr.org amazon-adsystem.com scorecardresearch.com "+
         "criteo.com criteo.net hotjar.com hotjar.io quantserve.com taboola.com outbrain.com "+
         "adform.net adroll.com rubiconproject.com pubmatic.com openx.net casaleMedia.com "+
         "moatads.com demdex.net ads-twitter.com pixel.facebook.com bat.bing.com clarity.ms "+
         "chartbeat.com mixpanel.com fullstory.com smartadserver.com 2mdn.net media.net "+
         "yieldmo.com lijit.com bidswitch.net adition.com teads.tv doubleverify.com "+
         "ads.linkedin.com rlcdn.com mathtag.com indexww.com sharethrough.com").Split(' '),StringComparer.OrdinalIgnoreCase);
    static bool SiteAddress(string raw, string page)
    {
        if (!Uri.TryCreate(raw,UriKind.Absolute,out var uri) || uri.UserInfo.Length!=0 ||
            uri.Scheme is not ("https" or "http") || uri.Host == "ely.local") return false;
        return page!="spotify" || (uri.Scheme=="https" && uri.IsDefaultPort &&
            (uri.Host=="spotify.com" || uri.Host.EndsWith(".spotify.com",StringComparison.Ordinal) ||
             uri.Host is "accounts.google.com" or "appleid.apple.com" or "account.apple.com" or "www.facebook.com"));
    }

    // Enumerate package directories only. Browser profile data stays in Brave.
    IEnumerable<(string id,string path,string name)> BravePackages()
    {
        var root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "BraveSoftware","Brave-Browser","User Data","Profile 1","Extensions");
        if(!Directory.Exists(root))yield break;
        var options=new EnumerationOptions{AttributesToSkip=FileAttributes.ReparsePoint};
        foreach(var folder in Directory.EnumerateDirectories(root,"*",options)){
            var id=Path.GetFileName(folder);
            if(!System.Text.RegularExpressions.Regex.IsMatch(id,"^[a-p]{32}$"))continue;
            var path=Directory.EnumerateDirectories(folder,"*",options).OrderByDescending(Directory.GetLastWriteTimeUtc).FirstOrDefault();
            if(path==null)continue;
            string name;
            try{
                using var manifest=JsonDocument.Parse(File.ReadAllText(Path.Combine(path,"manifest.json")));
                if(manifest.RootElement.TryGetProperty("theme",out _))continue;
                name=manifest.RootElement.GetProperty("name").GetString()??id;
                if(name.StartsWith("__MSG_")){
                    var locale=manifest.RootElement.GetProperty("default_locale").GetString()??"en";
                    if(!System.Text.RegularExpressions.Regex.IsMatch(locale,"^[a-zA-Z_-]+$"))continue;
                    using var messages=JsonDocument.Parse(File.ReadAllText(Path.Combine(path,"_locales",locale,"messages.json")));
                    name=messages.RootElement.EnumerateObject().First(m=>m.Name.Equals(name[6..^2],StringComparison.OrdinalIgnoreCase)).Value.GetProperty("message").GetString()??id;
                }
            }catch{continue;}
            yield return (id,path,name);
        }
    }
    async Task<object> BrowserExtensions(JsonElement data)
    {
        await pageLock.WaitAsync();
        try{
            using var temporary=pages.Count==0?await NewPage("tab0"):null;
            pages.Remove("tab0");
            var profile=(temporary??pages.Values.First()).CoreWebView2.Profile;
            var packages=BravePackages().ToArray();
            var installed=await profile.GetBrowserExtensionsAsync();
            if(data.ValueKind==JsonValueKind.String){
                var id=data.GetString();
                var current=installed.FirstOrDefault(e=>e.Id==id);
                if(current!=null)await current.RemoveAsync();
                else {
                    var item=packages.Single(p=>p.id==id);
                    var dest=Path.Combine(home,"BrowserExtensions",item.id,Path.GetFileName(item.path));
                    var options=new EnumerationOptions{RecurseSubdirectories=true,AttributesToSkip=FileAttributes.ReparsePoint};
                    await Task.Run(()=>{
                        foreach(var file in Directory.EnumerateFiles(item.path,"*",options)){
                            var relative=Path.GetRelativePath(item.path,file);
                            if(relative.StartsWith("_metadata\\"))continue;
                            var copy=Path.Combine(dest,relative);
                            Directory.CreateDirectory(Path.GetDirectoryName(copy)!);
                            File.Copy(file,copy,true);
                        }
                    });
                    await profile.AddBrowserExtensionAsync(dest);
                }
                installed=await profile.GetBrowserExtensionsAsync();
            }
            return installed.Select(e=>new{id=e.Id,name=e.Name,added=true})
                .Concat(packages.Where(p=>!installed.Any(e=>e.Id==p.id||e.Name==p.name)).Select(p=>new{p.id,p.name,added=false})).ToArray();
        }finally{pageLock.Release();}
    }
    // Read only from the current user's local E.L.Y import. No browsing
    // records are sent to web content or to an AI provider.
    async Task<object?> ImportedBrowserData(JsonElement data)
    {
        var root=Path.Combine(home,"BrowserImport");
        if(!File.Exists(Path.Combine(root,"summary.json")))return null;
        if(data.ValueKind==JsonValueKind.Null)
            return JsonSerializer.Deserialize<JsonElement>(await File.ReadAllTextAsync(Path.Combine(root,"summary.json")));
        var query=(data.GetProperty("query").GetString()??"").Trim();
        var offset=Math.Max(0,data.GetProperty("offset").GetInt32());
        if(query.Length>200)throw new ArgumentException("Search text is too long.");
        return await Task.Run(()=>{
            var rows=new List<JsonElement>();
            foreach(var line in File.ReadLines(Path.Combine(root,"history.jsonl"))){
                if(!line.Contains(query,StringComparison.OrdinalIgnoreCase))continue;
                if(offset-->0)continue;
                rows.Add(JsonSerializer.Deserialize<JsonElement>(line));
                if(rows.Count==51)break;
            }
            return rows;
        });
    }
    void OpenBrave(string raw)
    {
        if(!SiteAddress(raw,"tab1"))throw new ArgumentException("Choose a web address.");
        var path=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"BraveSoftware","Brave-Browser","Application","brave.exe");
        if(!File.Exists(path))throw new FileNotFoundException("Brave is unavailable.");
        var launch=new System.Diagnostics.ProcessStartInfo(path){UseShellExecute=false};
        launch.ArgumentList.Add("--profile-directory=Profile 1");
        launch.ArgumentList.Add(new Uri(raw).AbsoluteUri);
        if(!testInstance)System.Diagnostics.Process.Start(launch)?.Dispose();
    }

    static void BrowserMemory(CoreWebView2 core,bool active)
    {
        try {
            core.MemoryUsageTargetLevel=active ? CoreWebView2MemoryUsageTargetLevel.Normal : CoreWebView2MemoryUsageTargetLevel.Low;
        } catch(NotImplementedException) { } // Older WebView2 runtime
    }

    async Task<WebView2> NewPage(string key)
    {
        var env=await (browserEnvironment??=CoreWebView2Environment.CreateAsync(null,Path.Combine(home,"Browser"),new CoreWebView2EnvironmentOptions { AreBrowserExtensionsEnabled=true }));
        var view=new WebView2 {Visible=false,DefaultBackgroundColor=Color.FromArgb(9,17,28),AllowExternalDrop=false};
        Controls.Add(view);
        try {
            await view.EnsureCoreWebView2Async(env);
            var core=view.CoreWebView2;
            core.Settings.IsWebMessageEnabled=false;
            core.Settings.AreHostObjectsAllowed=false;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.IsPasswordAutosaveEnabled=false;
            core.Settings.IsGeneralAutofillEnabled=false;
            if(key!="spotify"){
                core.Profile.PreferredTrackingPreventionLevel=CoreWebView2TrackingPreventionLevel.Strict;
                foreach(var domain in BlockedHosts){
                    core.AddWebResourceRequestedFilter("*://"+domain+"/*",CoreWebView2WebResourceContext.All);
                    core.AddWebResourceRequestedFilter("*://*."+domain+"/*",CoreWebView2WebResourceContext.All);
                }
                core.WebResourceRequested+=(_,e)=>{
                    if(!Uri.TryCreate(e.Request.Uri,UriKind.Absolute,out var uri))return;
                    var host=uri.Host;
                    while(host.Length>0){
                        if(BlockedHosts.Contains(host)){
                            e.Response=env.CreateWebResourceResponse(null,403,"Blocked","");
                            return;
                        }
                        var dot=host.IndexOf('.');
                        if(dot<0)break;
                        host=host[(dot+1)..];
                    }
                };
            }
            core.NavigationStarting+=(_,e)=>{
                if(!SiteAddress(e.Uri,key)) e.Cancel=true;
            };
            core.NewWindowRequested+=(_,e)=>{
                e.Handled=true;
                if(!view.Visible || !e.IsUserInitiated || !SiteAddress(e.Uri,key))return;
                if(key=="spotify")core.Navigate(e.Uri);
                else Emit(new {browserStatus=new {key,newTab=e.Uri}});
            };
            core.LaunchingExternalUriScheme+=(_,e)=>e.Cancel=true;
            core.PermissionRequested+=(_,e)=>{
                e.SavesInProfile=false;
                if(!view.Visible || !e.IsUserInitiated || e.PermissionKind==CoreWebView2PermissionKind.Notifications)
                    e.State=CoreWebView2PermissionState.Deny;
            };
            core.DownloadStarting+=(_,e)=>{
                if(!view.Visible || key=="spotify"){e.Cancel=true;return;}
                using var choose=new SaveFileDialog{FileName=Path.GetFileName(e.ResultFilePath),OverwritePrompt=true};
                if(choose.ShowDialog(this)!=DialogResult.OK)e.Cancel=true;
                else e.ResultFilePath=choose.FileName;
            };
            void Publish(){
                if(!view.Visible || IsDisposed || key=="spotify")return;
                Emit(new {browserStatus=new { key,url=core.Source,title=core.DocumentTitle,back=core.CanGoBack,forward=core.CanGoForward }});
            }
            core.SourceChanged+=(_,_)=>Publish();
            core.HistoryChanged+=(_,_)=>Publish();
            core.DocumentTitleChanged+=(_,_)=>Publish();
            core.NavigationCompleted+=(_,_)=>Publish();
            core.DOMContentLoaded+=(_,_)=>Publish();
            view.GotFocus+=(_,_)=>{
                if(key!="spotify" && view.Visible) Emit(new {browserStatus=new {key,focused=true}});
            };
            view.KeyDown+=(_,e)=>{
                if(e.Control && (e.KeyCode is Keys.L or Keys.T or Keys.W) && key!="spotify"){
                    e.SuppressKeyPress=true;
                    web.Focus();
                    Emit(new {browserStatus=new {key,shortcut=e.KeyCode.ToString()}});
                }
            };
            pages[key]=view;
            return view;
        } catch {view.Dispose();browserEnvironment=null;throw;}
    }

    async Task<object?> BrowserCommand(JsonElement data)
    {
        var key=data.GetProperty("key").GetString()??"";
        var action=data.GetProperty("action").GetString();
        if(key is not ("spotify" or "youtube") && !System.Text.RegularExpressions.Regex.IsMatch(key,@"^(?:tab|youtube)[0-9]{1,8}$"))
            throw new Exception("Unknown page");
        await pageLock.WaitAsync();
        try {
            pages.TryGetValue(key,out var view);
            if(action=="close"){
                if(pages.Remove(key))view!.Dispose();
                return null;
            }
            if(action=="hide"){
                if(view!=null){
                    view.Visible=false;
                    if(key!="spotify" || !view.CoreWebView2.IsDocumentPlayingAudio){
                        var hidden=view.CoreWebView2;
                        BrowserMemory(hidden,false);
                        if(key!="spotify")hidden.IsMuted=true;
                        await hidden.TrySuspendAsync();
                    }
                }
                return null;
            }
            if(action=="show"){
                var bounds=Rectangle.Intersect(ClientRectangle,new Rectangle(data.GetProperty("x").GetInt32(),data.GetProperty("y").GetInt32(),
                    data.GetProperty("w").GetInt32(),data.GetProperty("h").GetInt32()));
                if(bounds.Width<1||bounds.Height<1)return null;
                bool fresh=view==null;
                view??=await NewPage(key);
                view.Bounds=bounds;
                view.BringToFront();
                if(!view.Visible){
                    view.CoreWebView2.Resume();
                    BrowserMemory(view.CoreWebView2,true);
                    view.Visible=true;
                    view.CoreWebView2.IsMuted=false;
                }
                if(fresh && key!="spotify" && data.TryGetProperty("initialUrl",out var initial) && initial.GetString() is string start && SiteAddress(start,key))
                    view.CoreWebView2.Navigate(start);
                else if(fresh)view.CoreWebView2.Navigate(key switch{
                    "spotify"=>"https://open.spotify.com/",
                    _ when key.StartsWith("youtube")=>"https://www.youtube.com/",
                    _=>"https://www.google.com/"
                });
            }
            if(view==null)return null;
            var core=view.CoreWebView2;
            if(key=="spotify"){
                if(action is "previous" or "playpause" or "next"){
                    core.Resume();
                    if(!core.Source.StartsWith("https://open.spotify.com/",StringComparison.Ordinal))throw new Exception("Open the Spotify player first.");
                    var button=action=="previous"?"skip-back":action=="next"?"skip-forward":"playpause";
                    var ok=await core.ExecuteScriptAsync($$"""
                        (()=>{if(location.origin!=='https://open.spotify.com')return false;
                        const b=document.querySelector('button[data-testid="control-button-{{button}}"]');
                        if(!b||b.disabled)return false;b.click();return true})()
                        """);
                    if(ok!="true")throw new Exception("Choose a track in Spotify first.");
                }
                if(action=="library")core.Navigate("https://open.spotify.com/collection/playlists");
                if(action=="home")core.Navigate("https://open.spotify.com/");
                string[]? track=null;
                if(action=="status" && !core.IsSuspended && core.Source.StartsWith("https://open.spotify.com/")){
                    var result=await core.ExecuteScriptAsync("""
                        location.origin==='https://open.spotify.com'?['context-item-info-title','context-item-info-artist','playback-position','playback-duration'].map(k=>document.querySelector('[data-testid="'+k+'"]')?.textContent?.trim().slice(0,150)||''):null
                        """);
                    track=JsonSerializer.Deserialize<string[]>(result);
                }
                return new {track,playing=core.IsDocumentPlayingAudio,title=core.DocumentTitle,site=Uri.TryCreate(core.Source,UriKind.Absolute,out var current)?current.Host:""};
            }
            if(!view.Visible)return null;
            switch(action){
                case "back" when core.CanGoBack:core.GoBack();break;
                case "forward" when core.CanGoForward:core.GoForward();break;
                case "reload":core.Reload();break;
                case "go":
                    var url=data.GetProperty("url").GetString()??"";
                    if(!SiteAddress(url,key))throw new Exception("Enter an HTTP or HTTPS address.");
                    core.Navigate(url);view.Focus();break;
            }
            return new {key,url=core.Source,title=core.DocumentTitle,back=core.CanGoBack,forward=core.CanGoForward};
        } finally {pageLock.Release();}
    }
}