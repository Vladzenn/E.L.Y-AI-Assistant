using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Ely;
sealed partial class Desktop {
    readonly bool privateMode, appMode;
    readonly string profileName="Default";
    string ProfileRoot=>Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ELY","Profiles");
    internal static bool ValidProfile(string name)=>System.Text.RegularExpressions.Regex.IsMatch(name,@"^[A-Za-z0-9][A-Za-z0-9 _-]{0,31}$") && name==name.Trim();
    async Task InitView(WebView2 view,CoreWebView2Environment env){
        if(!privateMode){await view.EnsureCoreWebView2Async(env);return;}
        var opts=env.CreateCoreWebView2ControllerOptions();
        opts.IsInPrivateModeEnabled=true;
        await view.EnsureCoreWebView2Async(env,opts);
    }
    readonly Dictionary<string,double> zoomLevels=new();
    readonly Dictionary<string,CoreWebView2DownloadOperation> downloads=new();
    string ZoomFile=>Path.Combine(home,"site-zoom.json");
    bool zoomLoaded;
    bool Option(string name)=>!File.Exists(Path.Combine(home,name+".disabled"));
    void PageOptions(WebView2 v){
        var settings=v.CoreWebView2.Settings;
        settings.IsPasswordAutosaveEnabled=!privateMode && Option("passwords");
        settings.IsGeneralAutofillEnabled=!privateMode && Option("autofill");
    }
    static string Origin(string url)=>Uri.TryCreate(url,UriKind.Absolute,out var u)&&u.Scheme is "https" or "http"?u.GetLeftPart(UriPartial.Authority):"";
    readonly Dictionary<Form,Action> exitFullscreen=new();
    void RememberZoom(WebView2 view,string key){
        var origin=Origin(view.CoreWebView2.Source);
        if(origin=="")return;
        var level=view.ZoomFactor;
        if(Math.Abs(level-zoomLevels.GetValueOrDefault(origin,1d))<0.001)return;
        zoomLevels[origin]=level;
        try{if(!privateMode)File.WriteAllText(ZoomFile,JsonSerializer.Serialize(zoomLevels));}catch(IOException){}
        TabEvent(key,new{browserStatus=new{key,zoom=(int)Math.Round(level*100)}});
    }
    void HookDisplay(WebView2 view,string key){
        var core=view.CoreWebView2;
        PageOptions(view);
        if(!zoomLoaded){
            zoomLoaded=true;
            try{if(!privateMode&&File.Exists(ZoomFile))
                foreach(var pair in JsonSerializer.Deserialize<Dictionary<string,double>>(File.ReadAllText(ZoomFile))!)
                    zoomLevels[pair.Key]=Math.Clamp(pair.Value,.25,5);
            }catch(Exception ex){Debug.WriteLine(ex);}
        }
        string origin="";
        bool applying=false;
        core.SourceChanged+=(_,_)=>{
            var next=Origin(core.Source);
            if(next==origin)return;
            origin=next;
            applying=true;
            try{view.ZoomFactor=zoomLevels.GetValueOrDefault(origin,1d);}
            finally{applying=false;}
            TabEvent(key,new{browserStatus=new{key,zoom=(int)Math.Round(view.ZoomFactor*100),quiet=true}});
        };
        view.ZoomFactorChanged+=(_,_)=>{
            if(applying||origin==""||view.IsDisposed||!view.Visible)return;
            RememberZoom(view,key);
        };
        Action? exit=null;
        core.ContainsFullScreenElementChanged+=(_,_)=>{
            if(!core.ContainsFullScreenElement){exit?.Invoke();return;}
            if(!view.Visible||view.Parent is not Form win||exit!=null)return;
            exitFullscreen.GetValueOrDefault(win)?.Invoke();
            var state=win.WindowState;
            var old=state==FormWindowState.Normal?win.Bounds:win.RestoreBounds;
            var style=win.FormBorderStyle;
            var bounds=view.Bounds;
            var screen=Screen.FromControl(win);
            exit=()=>{
                if(!exitFullscreen.Remove(win))return;
                exit=null;
                if(win.IsDisposed||win.Disposing)return;
                if(!view.IsDisposed){view.Dock=DockStyle.None;view.Bounds=bounds;}
                win.FormBorderStyle=style;
                win.Bounds=old;
                win.WindowState=state;
            };
            exitFullscreen[win]=exit;
            win.WindowState=FormWindowState.Normal;
            win.FormBorderStyle=FormBorderStyle.None;
            win.Bounds=screen.Bounds;
            view.Dock=DockStyle.Fill;
            view.BringToFront();
            view.Focus();
        };
        view.Disposed+=(_,_)=>exit?.Invoke();
        core.NavigationStarting+=(_,_)=>exit?.Invoke();
        view.KeyDown+=(_,e)=>{
            if(e.KeyCode==Keys.Escape && exit!=null)exit();
            if(e.Control&&e.KeyCode is Keys.D0 or Keys.NumPad0){view.ZoomFactor=1;RememberZoom(view,key);e.SuppressKeyPress=true;}
        };
    }
    static readonly HashSet<string> Permissions=["Camera","Microphone","Geolocation","Notifications"];
    async Task<object?> BrowserTools(JsonElement data,Form owner){
        string Get(string name)=>Field(data,name);
        var op=Get("action");
        var id=Get("id");
        var key=Get("key");
        var page=pages.GetValueOrDefault(key);
        if(page!=null && (page.Parent!=owner || key=="spotify"))throw new Exception("Select a browser tab.");
        if(op.StartsWith("vault",StringComparison.Ordinal) && browserOnly && !privateMode)return await VaultCommand(op,data,owner);
        if(op=="private"){LaunchMode("--browser --private");return true;}
        if(op=="profile"){
            if(!ValidProfile(id))throw new Exception("Use a name of up to 32 letters, numbers, spaces or dashes.");
            LaunchMode(id=="Default"?"--browser":"--browser --profile \""+id+"\"");
            return true;
        }
        if(op=="downloads"){
            return downloads.Reverse().Select(p=>new{id=p.Key,name=Path.GetFileName(p.Value.ResultFilePath),
                state=p.Value.State.ToString(),paused=p.Value.InterruptReason==CoreWebView2DownloadInterruptReason.UserPaused,resumable=p.Value.CanResume,
                received=p.Value.BytesReceived,total=p.Value.TotalBytesToReceive}).ToArray();
        }
        if(op=="download"&&downloads.TryGetValue(id,out var download)){
            switch(Get("command")){
                case "pause": download.Pause();break;
                case "resume": if(download.CanResume||download.InterruptReason==CoreWebView2DownloadInterruptReason.UserPaused)download.Resume();break;
                case "cancel":download.Cancel();break;
                case "show": if(File.Exists(download.ResultFilePath))Process.Start(new ProcessStartInfo("explorer.exe","/select,\""+download.ResultFilePath+"\""){UseShellExecute=true});break;
            }
            return true;
        }
        if(op=="options")return new{profile=profileName,privateMode,gpu=Option("gpu"),ads=blockAds,engine=filterEngine!=IntPtr.Zero,
            passwords=!privateMode&&Option("passwords"),autofill=!privateMode&&Option("autofill"),
            profiles=Directory.Exists(ProfileRoot)?Directory.GetDirectories(ProfileRoot,"User-*").Select(x=>Path.GetFileName(x)[5..]).ToArray():[]};
        if(op=="option" && id is "passwords" or "autofill" or "ads" or "gpu"){
            var enabled=data.GetProperty("enabled").GetBoolean();
            if(!privateMode){
                var file=Path.Combine(home,id+".disabled");
                if(enabled)File.Delete(file);else File.WriteAllText(file,"off");
            }
            if(id=="ads")blockAds=enabled;
            foreach(var pair in pages)if(pair.Key!="spotify"&&!pair.Value.IsDisposed)PageOptions(pair.Value);
            return true;
        }
        if(op is "permission" or "clear" or "permissions" or "cookies"){
            await pageLock.WaitAsync();
            try{
                var existing=pages.FirstOrDefault(p=>p.Key!="spotify").Value;
                using var temp=existing==null?await NewPage("tab0"):null;
                if(temp!=null)pages.Remove("tab0");
                var core=(existing??temp!).CoreWebView2;
                var profile=core.Profile;
                if(op=="permissions")return (await profile.GetNonDefaultPermissionSettingsAsync()).Where(p=>Permissions.Contains(p.PermissionKind.ToString())).Select(p=>new{origin=p.PermissionOrigin,kind=p.PermissionKind.ToString(),state=p.PermissionState.ToString()}).ToArray();
                if(op=="permission"&&Permissions.Contains(id)&&Get("state") is "Default" or "Allow" or "Deny"){
                    var origin=Origin(Get("origin"));
                    if(origin=="")throw new Exception("Enter a site address.");
                    await profile.SetPermissionStateAsync(Enum.Parse<CoreWebView2PermissionKind>(id),origin,Enum.Parse<CoreWebView2PermissionState>(Get("state")));
                    return true;
                }
                if(op=="cookies"){
                    var site=Origin(Get("origin"));
                    if(site=="")throw new Exception("Enter a site address.");
                    var host=new Uri(site).IdnHost;
                    foreach(var cookie in await core.CookieManager.GetCookiesAsync(null)){
                        if(host.Equals(cookie.Domain.TrimStart('.'),StringComparison.OrdinalIgnoreCase) ||
                            (cookie.Domain.StartsWith('.') && host.EndsWith(cookie.Domain,StringComparison.OrdinalIgnoreCase)))
                            core.CookieManager.DeleteCookie(cookie);
                    }
                    return true;
                }
                if(op=="clear"){
                    var kinds=id switch{
                        "history"=>CoreWebView2BrowsingDataKinds.BrowsingHistory,
                        "cache"=>CoreWebView2BrowsingDataKinds.DiskCache|CoreWebView2BrowsingDataKinds.CacheStorage,
                        "site"=>CoreWebView2BrowsingDataKinds.AllSite,
                        "passwords"=>CoreWebView2BrowsingDataKinds.PasswordAutosave,
                        "autofill"=>CoreWebView2BrowsingDataKinds.GeneralAutofill,
                        _=>throw new Exception("Unknown data type.")
                    };
                    await profile.ClearBrowsingDataAsync(kinds);
                    if(id=="history"&&!privateMode){
                        foreach(var file in new[]{"history.jsonl","merged-history.jsonl","summary.json"})File.Delete(Path.Combine(home,"BrowserImport",file));
                        previous=null;closedWindows.Clear();
                    }
                    return true;
                }
            }finally{pageLock.Release();}
        }
        if(page==null || !page.Visible)throw new Exception("Select an open website first.");
        var siteCore=page.CoreWebView2;
        if(op=="zoom"){page.ZoomFactor=Math.Clamp(data.GetProperty("factor").GetDouble(),.25,5);RememberZoom(page,key);return (int)Math.Round(page.ZoomFactor*100);}
        if(op=="pip"){
            var result=await siteCore.ExecuteScriptAsync("""
                (()=>{const v=[...document.querySelectorAll('video')].find(x=>x.readyState&&!x.paused);
                if(!v||!document.pictureInPictureEnabled||v.disablePictureInPicture)return false;
                if(document.pictureInPictureElement){document.exitPictureInPicture();return true;}
                v.requestPictureInPicture().catch(()=>{
                    const d=document.createElement('dialog'),b=document.createElement('button');
                    b.textContent='Start picture-in-picture';
                    b.onclick=async()=>{try{await v.requestPictureInPicture();d.close()}
                    catch{b.textContent='Video unavailable. Close';b.onclick=()=>d.close()}};
                    d.onclose=()=>d.remove();d.append(b);document.body.append(d);d.showModal();
                });return true})()
                """);
            if(result!="true")throw new Exception("Play a video on a page that allows picture-in-picture.");
            return true;
        }
        if(op=="reader"){
            var result=await siteCore.ExecuteScriptAsync("""
                (()=>{const d=document.getElementById('ely-reading-view');
                if(d){d.remove();return true;}
                const article=document.querySelector('article,main,[role=main]')||document.body;
                const text=[...article.querySelectorAll('h1,h2,h3,p,li,blockquote')].filter(x=>x.offsetHeight&&x.innerText.trim()).map(x=>x.innerText.trim());
                if(!text.length)return false;
                const box=document.createElement('dialog');box.id='ely-reading-view';
                box.style.cssText='inset:0;width:100vw;height:100vh;max-width:none;max-height:none;box-sizing:border-box;background:#15191e;color:#ecede8;border:none;padding:4vh max(6vw,(100vw - 700px)/2);font:20px/1.75 Georgia;white-space:pre-wrap';
                const close=document.createElement('button');close.textContent='Close reader';close.style.cssText='position:sticky;top:0;padding:8px 16px;color:white;background:#34495c;border-radius:9px';
                close.onclick=()=>box.remove();box.onclose=()=>box.remove();
                box.append(close,document.createTextNode('\n\n'+text.join('\n\n')));document.body.append(box);box.showModal();return true})()
                """);
            if(result!="true")throw new Exception("No article text found.");
            return true;
        }
        if(op=="install"&&!privateMode&&siteCore.Source.StartsWith("https://")&&siteCore.Source!=StartUrl){
            var site=new Uri(siteCore.Source);
            var target=site.GetLeftPart(UriPartial.Path);
            var path=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),site.IdnHost+" - E.L.Y.lnk");
            if(File.Exists(path))throw new Exception("A shortcut for this site already exists.");
            if(MessageBox.Show(owner,"Create a desktop app shortcut for "+target+"?","Install web app",MessageBoxButtons.YesNo)!=DialogResult.Yes)return false;
            dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell")!)!;
            dynamic shortcut=shell.CreateShortcut(path);
            shortcut.TargetPath=Application.ExecutablePath;
            shortcut.Arguments="--browser --web-app \""+target+"\" --profile \""+profileName+"\"";
            shortcut.Save();
            return true;
        }
        throw new Exception("This action is unavailable here.");
    }
}
