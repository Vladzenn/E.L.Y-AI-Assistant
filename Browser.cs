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

    // Website views are native child windows above the React surface. Cut only
    // the flyout out of each visible window without resizing the document.
    readonly Dictionary<Form,Rectangle> flyouts=new();
    readonly HashSet<Form> restoreCards=new();
    void ClipForMenu(WebView2 view){
        if(view.IsDisposed)return;
        if(view.Parent is not Form owner || !flyouts.TryGetValue(owner,out var area) || !area.IntersectsWith(view.Bounds)){
            if(view.Region!=null)view.Region=null;
            return;
        }
        area.Offset(-view.Left,-view.Top);
        var region=new Region(view.ClientRectangle);
        using var shape=new System.Drawing.Drawing2D.GraphicsPath();
        var d=Math.Min(Math.Min(area.Width,area.Height),Math.Max(2,owner.DeviceDpi*28/96));
        shape.AddArc(area.Left,area.Top,d,d,180,90);
        shape.AddArc(area.Right-d,area.Top,d,d,270,90);
        shape.AddArc(area.Right-d,area.Bottom-d,d,d,0,90);
        shape.AddArc(area.Left,area.Bottom-d,d,d,90,90);
        shape.CloseFigure();
        region.Exclude(shape);
        view.Region=region;
    }
    void ExtensionPanel(Form owner,WebView2 chrome,JsonElement data){
        if(data.ValueKind==JsonValueKind.Object && data.TryGetProperty("recovery",out var card) && card.ValueKind==JsonValueKind.True)restoreCards.Add(owner);
        else restoreCards.Remove(owner);
        if(data.ValueKind==JsonValueKind.Null)flyouts.Remove(owner);
        else flyouts[owner]=new Rectangle(data.GetProperty("x").GetInt32(),data.GetProperty("y").GetInt32(),
            data.GetProperty("w").GetInt32(),data.GetProperty("h").GetInt32());
        foreach(var v in owner.Controls.OfType<WebView2>())if(v!=chrome)ClipForMenu(v);
    }
    void MenuHooks(WebView2 view){
        view.SizeChanged+=(_,_)=>ClipForMenu(view);
        view.LocationChanged+=(_,_)=>ClipForMenu(view);
        view.ParentChanged+=(_,_)=>ClipForMenu(view);
        view.GotFocus+=(_,_)=>{
            if(view.Parent is not Form owner || !flyouts.ContainsKey(owner) || restoreCards.Contains(owner))return;
            var ui=owner==this?web:shells[owner].ui;
            ExtensionPanel(owner,ui,JsonSerializer.SerializeToElement<object?>(null));
            ui.CoreWebView2.PostWebMessageAsJson("{\"browserStatus\":{\"dismissExtensions\":true}}");
        };
    }
    async Task<string[]> InitialPins(){
        var path=Path.Combine(home,"BrowserImport","pins.json");
        return File.Exists(path)?JsonSerializer.Deserialize<string[]>(await File.ReadAllTextAsync(path))??[]:[];
    }
    static string Field(JsonElement node,params string[] keys){
        foreach(var k in keys)if(node.ValueKind!=JsonValueKind.Object || !node.TryGetProperty(k,out node))return "";
        return node.ValueKind==JsonValueKind.String?node.GetString()??"":"";
    }
    async Task<object?> ExtensionTools(JsonElement data,Form? owner=null){
        await pageLock.WaitAsync();
        try{
            using var temporary=pages.Count==0?await NewPage("tab0"):null;
            pages.Remove("tab0");
            var browser=(temporary??pages.Values.First()).CoreWebView2;
            var rows=new List<object>();
            foreach(var ext in await browser.Profile.GetBrowserExtensionsAsync()){
                var root=Path.Combine(home,"BrowserExtensions",ext.Id);
                if(!Directory.Exists(root))continue;
                var dir=Directory.GetDirectories(root).OrderByDescending(Directory.GetLastWriteTimeUtc).FirstOrDefault();
                if(dir==null)continue;
                var file=Path.Combine(dir,"manifest.json");
                if(!File.Exists(file))continue;
                var manifest=JsonSerializer.Deserialize<JsonElement>(await File.ReadAllTextAsync(file));
                var popup=Field(manifest,"action","default_popup");
                if(popup=="")popup=Field(manifest,"browser_action","default_popup");
                var options=Field(manifest,"options_ui","page");
                if(options=="")options=Field(manifest,"options_page");
                if(Field(data,"id")==ext.Id){
                    var action=Field(data,"action");
                    if(action=="remove"){await ext.RemoveAsync();continue;}
                    if(action=="enable")await ext.EnableAsync(!ext.IsEnabled);
                    else if(action=="popup" || action=="options"){
                        var path=action=="popup"?popup:options;
                        if(!ext.IsEnabled || path=="" || !Uri.TryCreate(new Uri("chrome-extension://"+ext.Id+"/"),path,out var uri)
                           || uri.Scheme!="chrome-extension" || uri.Host!=ext.Id)throw new Exception("Extension page unavailable.");
                        await ExtensionWindow(browser.Environment,ext.Name,uri,action=="popup",owner??this,data);
                        return null;
                    }
                }
                var icon="";
                foreach(var size in new[]{"32","48","64","128","16"}){
                    var path=Field(manifest,"icons",size);
                    if(path=="" || !path.EndsWith(".png",StringComparison.OrdinalIgnoreCase) || path.Contains("..") || Path.IsPathRooted(path))continue;
                    var img=new FileInfo(Path.Combine(dir,path));
                    if(!img.Exists || img.Length>131072)continue;
                    icon="data:image/png;base64,"+Convert.ToBase64String(await File.ReadAllBytesAsync(img.FullName));
                    break;
                }
                rows.Add(new{id=ext.Id,name=ext.Name,enabled=ext.IsEnabled,icon,popup=popup!="",options=options!=""});
            }
            return rows;
        }finally{pageLock.Release();}
    }

    Form? extensionPopup;
    async Task ExtensionWindow(CoreWebView2Environment env,string name,Uri uri,bool compact,Form owner,JsonElement data){
        if(owner.IsDisposed)return;
        var chrome=owner==this?web:shells[owner].ui;
        var win=new Form{Text=name,Icon=Icon,Width=900,Height=640,StartPosition=FormStartPosition.CenterParent};
        void Place(int width,int height){
            var anchor=chrome.PointToScreen(new Point(data.GetProperty("x").GetInt32(),data.GetProperty("y").GetInt32()));
            var area=Screen.FromPoint(anchor).WorkingArea;
            var w=Math.Min(width,area.Width);
            var h=Math.Min(height,Math.Max(100,area.Bottom-anchor.Y));
            win.Bounds=new Rectangle(Math.Clamp(anchor.X-w,area.Left,area.Right-w),Math.Min(anchor.Y,area.Bottom-h),w,h);
        }
        void Dismiss(object? sender,EventArgs args){
            if(!win.IsDisposed && !win.Disposing)win.Close();
        }
        if(compact){
            extensionPopup?.Close();
            extensionPopup=win;
            win.FormBorderStyle=FormBorderStyle.None;
            win.ShowInTaskbar=false;
            win.StartPosition=FormStartPosition.Manual;
            win.BackColor=Color.FromArgb(25,29,36);
            win.Padding=new Padding(1);
            win.Deactivate+=Dismiss;
            owner.LocationChanged+=Dismiss;
            owner.SizeChanged+=Dismiss;
            win.Disposed+=(_,_)=>{
                owner.LocationChanged-=Dismiss;
                owner.SizeChanged-=Dismiss;
                if(extensionPopup==win)extensionPopup=null;
            };
        }
        var view=new WebView2{Dock=DockStyle.Fill,AllowExternalDrop=false};
        win.Controls.Add(view);
        try{
            await view.EnsureCoreWebView2Async(env);
            var core=view.CoreWebView2;
            core.Settings.AreHostObjectsAllowed=false;
            core.Settings.IsWebMessageEnabled=false;
            core.NavigationStarting+=(_,e)=>e.Cancel=!Uri.TryCreate(e.Uri,UriKind.Absolute,out var u)||u.Scheme!=uri.Scheme||u.Host!=uri.Host;
            core.NewWindowRequested+=(_,e)=>e.Handled=true;
            core.LaunchingExternalUriScheme+=(_,e)=>e.Cancel=true;
            core.NavigationCompleted+=(_,e)=>{
                if(!e.IsSuccess && !win.IsDisposed){
                    view.Visible=false;
                    win.Controls.Add(new Label{Dock=DockStyle.Fill,TextAlign=ContentAlignment.MiddleCenter,
                        Text="WebView2 could not open this extension page. "+e.WebErrorStatus});
                }
            };
            if(owner.IsDisposed||win.IsDisposed){win.Dispose();return;}
            if(compact){
                view.KeyDown+=(_,e)=>{
                    if(e.KeyCode==Keys.Escape){e.Handled=true;win.BeginInvoke(new Action(win.Close));}
                };
                Place(owner.DeviceDpi*400/96,owner.DeviceDpi*540/96);
                core.NavigationCompleted+=async (_,e)=>{
                    if(!e.IsSuccess||win.IsDisposed)return;
                    try{
                        // Only read layout dimensions. Extension pages have no desktop bridge.
                        var json=await core.ExecuteScriptAsync("""
                            (()=>{
                              const body=document.body, box=body.getBoundingClientRect()
                              const scale=devicePixelRatio
                              return [Math.ceil(Math.max(body.scrollWidth,box.width)*scale),
                                Math.ceil(Math.max(body.scrollHeight,box.height)*scale)]
                            })()
                            """);
                        if(!win.IsDisposed && JsonSerializer.Deserialize<int[]>(json) is [var w,var h]){
                            var dpi=owner.DeviceDpi;
                            Place(Math.Clamp(w,dpi*240/96,dpi*800/96)+2,
                                Math.Clamp(h+16,dpi*96/96,dpi*600/96)+2);
                        }
                    }catch(Exception ex){System.Diagnostics.Debug.WriteLine(ex);}
                };
            }
            core.Navigate(uri.AbsoluteUri);
            win.Show(owner);
            if(compact)view.Focus();
        }catch{win.Dispose();throw;}
    }
    // Read only from the current user's local E.L.Y import. No browsing
    // records are sent to web content or to an AI provider.
    async Task<object?> ImportedBrowserData(JsonElement data)
    {
        var root=Path.Combine(home,"BrowserImport");
        var history=HistoryPath(root);
        if(!File.Exists(Path.Combine(root,"summary.json"))){
            if(data.ValueKind==JsonValueKind.Null)return File.Exists(history)?new{id="",total=1,bookmarks=Array.Empty<object>()}:null;
        }
        if(data.ValueKind!=JsonValueKind.Null&&!File.Exists(history))return Array.Empty<object>();
        if(data.ValueKind==JsonValueKind.Null)
            return JsonSerializer.Deserialize<JsonElement>(await File.ReadAllTextAsync(Path.Combine(root,"summary.json")));
        var query=(data.GetProperty("query").GetString()??"").Trim();
        var offset=Math.Max(0,data.GetProperty("offset").GetInt32());
        if(query.Length>200)throw new ArgumentException("Search text is too long.");
        return await Task.Run(()=>{
            var rows=new List<JsonElement>();
            foreach(var line in File.ReadLines(history)){
                if(!line.Contains(query,StringComparison.OrdinalIgnoreCase))continue;
                if(offset-->0)continue;
                rows.Add(JsonSerializer.Deserialize<JsonElement>(line));
                if(rows.Count==51)break;
            }
            return rows;
        });
    }
    static void BrowserMemory(CoreWebView2 core,bool active)
    {
        try {
            core.MemoryUsageTargetLevel=active ? CoreWebView2MemoryUsageTargetLevel.Normal : CoreWebView2MemoryUsageTargetLevel.Low;
        } catch(NotImplementedException) { } // Older WebView2 runtime
    }

    // Coordinates are in physical client pixels so monitors can use different scales.
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern IntPtr WindowFromPoint(Point point);
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern IntPtr GetAncestor(IntPtr window,uint flags);
    readonly Dictionary<Form,JsonElement> strips=new();
    (Form? win,bool video,int index) indicator;
    void RegisterStrip(Form owner,JsonElement data){
        if(data.ValueKind==JsonValueKind.Null)strips.Remove(owner);
        else strips[owner]=data.Clone();
    }
    (Form? win,bool video,int index) FindSlot(Point cursor,Form? moving=null){
        var handle=GetAncestor(WindowFromPoint(cursor),2);
        // The dragged window obscures the destination. Walk down in Z order.
        if(moving!=null && handle==moving.Handle){
            var seen=new HashSet<IntPtr>();
            while(handle!=IntPtr.Zero && seen.Add(handle)){
                handle=GetWindow(handle,2);
                if(IsWindowVisible(handle) && GetWindowRect(handle,out var r) &&
                    Rectangle.FromLTRB(r.Left,r.Top,r.Right,r.Bottom).Contains(cursor))break;
            }
        }
        foreach(var (win,layout) in strips){
            if(win.IsDisposed||!win.Visible||win.WindowState==FormWindowState.Minimized||win.Handle!=handle)continue;
            var p=win.PointToClient(cursor);
            if(p.Y<layout.GetProperty("top").GetInt32()-9||p.Y>layout.GetProperty("bottom").GetInt32()+10)continue;
            int best=int.MaxValue,index=0;
            bool video=false;
            foreach(var group in layout.GetProperty("groups").EnumerateArray()){
                var distance=Math.Abs(p.Y-group.GetProperty("y").GetInt32())*3+
                    Math.Max(0,Math.Max(group.GetProperty("left").GetInt32()-p.X,p.X-group.GetProperty("right").GetInt32()));
                if(distance>=best)continue;
                best=distance;
                video=group.GetProperty("video").GetBoolean();
                index=group.GetProperty("centers").EnumerateArray().Count(x=>x.GetInt32()<p.X);
            }
            if(best!=int.MaxValue)return(win,video,index);
        }
        return default;
    }
    void SendStrip(Form win,object message){
        if(win.IsDisposed)return;
        if(win==this)Emit(message);
        else if(shells.TryGetValue(win,out var shell))shell.ui.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(message));
    }
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern IntPtr GetWindow(IntPtr window,uint relation);
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern bool IsWindowVisible(IntPtr window);
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern bool GetWindowRect(IntPtr window,out FrameRect rect);
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern bool ReleaseCapture();
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern IntPtr SendMessage(IntPtr window,int message,IntPtr wParam,IntPtr lParam);
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern int GetSystemMetricsForDpi(int index,int dpi);
    struct FrameRect { public int Left,Top,Right,Bottom; }

    // Keep WS_THICKFRAME and the system resize loop, with tabs in the caption space.
    sealed class BrowserFrame:Form{
        public Action? Moving;
        protected override void WndProc(ref Message m){
            if(FormBorderStyle==FormBorderStyle.None){base.WndProc(ref m);return;}
            if(m.Msg==0x83){ // WM_NCCALCSIZE
                var rect=System.Runtime.InteropServices.Marshal.PtrToStructure<FrameRect>(m.LParam);
                var edge=WindowState==FormWindowState.Maximized
                    ?GetSystemMetricsForDpi(32,DeviceDpi)+GetSystemMetricsForDpi(92,DeviceDpi)
                    :Math.Max(3,DeviceDpi/24);
                rect.Left+=edge;rect.Top+=edge;rect.Right-=edge;rect.Bottom-=edge;
                System.Runtime.InteropServices.Marshal.StructureToPtr(rect,m.LParam,false);
                m.Result=IntPtr.Zero;
                return;
            }
            if(m.Msg==0x84 && WindowState==FormWindowState.Normal){ // WM_NCHITTEST
                var p=PointToClient(new Point(unchecked((int)m.LParam.ToInt64())));
                var x=p.X<0 ? -1 : p.X>=ClientSize.Width ? 1 : 0;
                var y=p.Y<0 ? -1 : p.Y>=ClientSize.Height ? 1 : 0;
                m.Result=(IntPtr)(y<0 ? x<0?13:x>0?14:12 :
                    y>0 ? x<0?16:x>0?17:15 : x<0?10:x>0?11:1);
                return;
            }
            if(m.Msg==0x216)Moving?.Invoke();
            base.WndProc(ref m);
        }
    }
    record DragTab(string Key,string Group,string Url,string GroupName="");
    void BeginWindowDrag(BrowserFrame win,DragTab[] tabs){
        // Enter the modal Windows move loop outside WebView2's message callback.
        win.BeginInvoke(new Action(async ()=>{
            if(win.IsDisposed || !MouseButtons.HasFlag(MouseButtons.Left))return;
            var start=Cursor.Position;
            bool moved=false;
            win.Moving=()=>{moved=true;PreviewSlot(false,win);};
            ReleaseCapture();
            SendMessage(win.Handle,0xA1,2,(IntPtr)((start.X&65535)|(start.Y<<16)));
            win.Moving=null;
            var target=FindSlot(Cursor.Position,win);
            PreviewSlot(true);
            if(!moved || win.IsDisposed || MouseButtons.HasFlag(MouseButtons.Left) ||
                target.win==null || target.win==win)return;
            await pageLock.WaitAsync();
            try{
                var index=target.index;
                foreach(var tab in tabs){
                    var key=tab.Key;
                    if(target.win.IsDisposed || win.IsDisposed)break;
                    // A background link may not have created a WebView yet.
                    if(!pages.TryGetValue(key,out var view)){
                        if(!shells.TryGetValue(win,out var source) ||
                            !key.StartsWith(source.prefix,StringComparison.Ordinal))continue;
                        view=await NewPage(key);
                        if(win.IsDisposed || target.win.IsDisposed){ClosePage(key);break;}
                        floating[key]=win;
                        win.Controls.Add(view);
                        view.CoreWebView2.Navigate(SiteAddress(tab.Url,key)?tab.Url:StartUrl);
                    }
                    if(floating.GetValueOrDefault(key)!=win)continue;
                    MovePage(key,view,target.win,target.video,index++,tab.Group,tab.GroupName);
                    SendStrip(win,new{browserStatus=new{transferred=key}});
                }
                if(!win.IsDisposed && !floating.ContainsValue(win) && tabs.Length==1)win.Close();
            }catch(Exception ex){
                SendStrip(win,new{browserStatus=new{problem=ex.Message}});
            }finally{pageLock.Release();}
        }));
    }
    void DragFeedback(JsonElement value)=>PreviewSlot(value.ValueKind==JsonValueKind.True);
    void PreviewSlot(bool clear,Form? moving=null){
        var slot=clear?default:FindSlot(Cursor.Position,moving);
        if(slot==indicator)return;
        if(indicator.win!=null && indicator.win!=slot.win)
            SendStrip(indicator.win,new{browserStatus=new{slot=-1}});
        indicator=slot;
        if(slot.win!=null)SendStrip(slot.win,new{browserStatus=new{slot=slot.index,slot.video}});
    }
    void MovePage(string key,WebView2 view,Form target,bool video,int index,string group="",string groupName=""){
        view.Visible=false;
        if(target==this)floating.Remove(key);else floating[key]=target;
        target.Controls.Add(view);
        SleepLater(key,view);
        var page=view.CoreWebView2;
        SendStrip(target,new{browserStatus=new{key,redock=true,index,video,group,groupName,loading=loadingPages.ContainsKey(view),favicon=favicons.GetValueOrDefault(view),url=page.Source,title=page.DocumentTitle,
            playing=page.IsDocumentPlayingAudio,muted=page.IsMuted,back=page.CanGoBack,forward=page.CanGoForward}});
        target.Activate();
    }
    readonly Dictionary<string,Form> floating=new();
    readonly Dictionary<string,CancellationTokenSource> naps=new();
    readonly Dictionary<WebView2,ulong> loadingPages=new();

    void WakePage(string key,WebView2 view){
        if(naps.Remove(key,out var old))old.Cancel();
        var core=view.CoreWebView2;
        if(core.IsSuspended)core.Resume();
    }
    async void SleepLater(string key,WebView2 view){
        if(naps.Remove(key,out var old))old.Cancel();
        using var timer=new CancellationTokenSource();
        naps[key]=timer;
        try{
            // Allow navigation, buffering and gaps between tracks to complete.
            await Task.Delay(!browserOnly && view.Parent==this && key!="spotify"?5000:20000,timer.Token);
            // Never hold the browser-wide lock while waiting for a background renderer.
            bool Idle()=>!timer.IsCancellationRequested && !view.IsDisposed && !view.Visible &&
                pages.GetValueOrDefault(key)==view && !loadingPages.ContainsKey(view);
            if(!Idle())return;
            var core=view.CoreWebView2;
            if(core.IsDocumentPlayingAudio || core.IsSuspended)return;
            var playing=await core.ExecuteScriptAsync("Array.from(document.querySelectorAll('video,audio')).some(m=>!m.paused&&!m.ended)")
                .WaitAsync(TimeSpan.FromSeconds(2),timer.Token);
            if(playing!="false" || !Idle() || core.IsDocumentPlayingAudio)return;
            // A tab can be selected again before suspension has finished.
            if(await core.TrySuspendAsync() && !view.IsDisposed && view.Visible && core.IsSuspended)core.Resume();
        }catch(OperationCanceledException){}catch(TimeoutException){}catch(InvalidOperationException){}catch(System.Runtime.InteropServices.COMException){}
        finally{if(naps.GetValueOrDefault(key)==timer)naps.Remove(key);}
    }
    const string StartUrl="https://start.ely.invalid/";
    static Stream? BrowserAsset(string name)=>typeof(Desktop).Assembly.GetManifestResourceStream(name);
    void InstallStartPage(CoreWebView2 core){
        core.AddWebResourceRequestedFilter(StartUrl+"*",CoreWebView2WebResourceContext.All);
        core.WebResourceRequested+=(_,e)=>{
            if(!e.Request.Uri.StartsWith(StartUrl,StringComparison.Ordinal))return;
            Stream? stream=null;
            var mime="text/html";
            if(e.Request.Uri==StartUrl && e.ResourceContext==CoreWebView2WebResourceContext.Document){
                var file=Path.Combine(home,"BrowserImport","dial.json");
                var links="[]";
                try{if(File.Exists(file))links=JsonSerializer.Serialize(JsonSerializer.Deserialize<JsonElement>(File.ReadAllText(file)));}catch(IOException){}catch(JsonException){}
                var html="<!doctype html><html><head><meta charset=utf-8><title>New tab</title><link rel=stylesheet href=/start.css></head><body><div id=root></div><script type=application/json id=dial>"+links+"</script><script src=/start.js></script></body></html>";
                stream=new MemoryStream(System.Text.Encoding.UTF8.GetBytes(html));
            }else if(e.Request.Uri==StartUrl+"start.js"){stream=BrowserAsset("start.js");mime="text/javascript";}
            else if(e.Request.Uri==StartUrl+"start.css"){stream=BrowserAsset("start.css");mime="text/css";}
            e.Response=core.Environment.CreateWebResourceResponse(stream,stream==null?404:200,stream==null?"Missing":"OK",
                "Content-Type: "+mime+"; charset=utf-8\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nContent-Security-Policy: default-src 'none'; img-src data:; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
        };
    }

    readonly Dictionary<Form,(WebView2 ui,string prefix)> shells=new();
    int nextShell;
    static readonly Lazy<Icon?> browserIcon=new(()=>{
        using var icon=BrowserAsset("Browser.ico");
        return icon==null?null:new Icon(icon,32,32);
    });
    void TabEvent(string key,object msg){
        if(!floating.TryGetValue(key,out var win)){Emit(msg);return;}
        if(shells.TryGetValue(win,out var shell)&&!shell.ui.IsDisposed)
            shell.ui.CoreWebView2?.PostWebMessageAsJson(JsonSerializer.Serialize(msg));
    }
    void ClosePage(string key){
        floating.Remove(key);
        if(naps.Remove(key,out var nap))nap.Cancel();
        if(pages.Remove(key,out var page))page.Dispose();
    }
    async Task FloatPage(string key,WebView2 view,bool follow=false){
        var cursor=Cursor.Position;
        var area=Screen.FromPoint(cursor).WorkingArea;
        var previous=view.Parent;
        var win=new BrowserFrame{StartPosition=FormStartPosition.Manual,Text="E.L.Y Browser",Icon=browserIcon.Value??Icon,
            Width=Math.Min(1200,area.Width),Height=Math.Min(800,area.Height),MinimumSize=new Size(390,300),BackColor=Color.Black};
        win.Location=new Point(Math.Clamp(cursor.X-win.Width/2,area.Left,Math.Max(area.Left,area.Right-win.Width)),
            Math.Clamp(cursor.Y-20,area.Top,Math.Max(area.Top,area.Bottom-win.Height)));
        int dark=1,black=0;
        DwmSetWindowAttribute(win.Handle,20,ref dark,4);
        DwmSetWindowAttribute(win.Handle,35,ref black,4);
        DwmSetWindowAttribute(win.Handle,34,ref black,4);
        var ui=new WebView2{Dock=DockStyle.Fill,DefaultBackgroundColor=Color.Black,AllowExternalDrop=false};
        win.Controls.Add(ui);
        var prefix="w"+(++nextShell)+"_";
        var url="https://ely.local/detached.html?first="+key+"&prefix="+prefix+"&profile="+Uri.EscapeDataString(profileName)+(privateMode?"&private=1":"")+(appMode?"&app=1":"");
        try{
            await InitView(ui,shellEnvironment??web.CoreWebView2.Environment);
            var chrome=ui.CoreWebView2;
            chrome.Settings.AreDefaultContextMenusEnabled=true;
            chrome.ContextMenuRequested+=(_,e)=>{
                if(!e.ContextMenuTarget.IsEditable)e.Handled=true;
            };
            chrome.Settings.AreHostObjectsAllowed=false;
            chrome.Settings.AreDevToolsEnabled=false;
            chrome.Settings.IsZoomControlEnabled=false;
            chrome.Settings.IsStatusBarEnabled=false;
            chrome.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
            chrome.WebResourceRequested+=(_,e)=>{
                var uri=new Uri(e.Request.Uri);
                var asset=uri.AbsolutePath.TrimStart('/');
                var stream=uri.Host=="ely.local" && asset is "detached.html" or "detached.js" or "detached.css"?BrowserAsset(asset):null;
                var mime=asset.EndsWith(".js")?"text/javascript":asset.EndsWith(".css")?"text/css":"text/html";
                e.Response=chrome.Environment.CreateWebResourceResponse(stream,stream==null?404:200,stream==null?"Missing":"OK","Content-Type: "+mime+"; charset=utf-8\r\nCache-Control: no-store");
            };
            chrome.NavigationStarting+=(_,e)=>e.Cancel=e.Uri!=url;
            chrome.NewWindowRequested+=(_,e)=>e.Handled=true;
            chrome.PermissionRequested+=(_,e)=>e.State=CoreWebView2PermissionState.Deny;
            // Keep the source page in place until React has laid out the new window.
            var layoutReady=new TaskCompletionSource<int>(TaskCreationOptions.RunContinuationsAsynchronously);
            chrome.WebMessageReceived+=async (_,e)=>{
                if(e.Source!=url || win.IsDisposed)return;
                string? id=null;
                try{
                    var msg=JsonSerializer.Deserialize<JsonElement>(e.WebMessageAsJson);
                    id=msg.GetProperty("host").GetString();
                    var data=msg.TryGetProperty("data",out var args)?args:default;
                    object? result=null;
                    switch(Field(msg,"op")){
                        case "browser":result=await BrowserCommand(data,win);break;
                        case "suggestionSetting":result=GoogleEnabled;break;
                        case "setSuggestionSetting":SetGoogleEnabled(data.GetBoolean());result=GoogleEnabled;break;
                        case "googleSuggestions":result=await GoogleSuggestions(data.GetString()??"");break;
                        case "browserProfiles" when !privateMode:result=BrowserProfiles().Select(p=>p.Id).ToArray();break;
                        case "importSelected" when !privateMode:result=await ImportSelected(data);break;
                        case "browserImport":result=await ImportedBrowserData(data);break;
                        case "extensionTools":result=await ExtensionTools(data,win);break;
                        case "windowDrag":BeginWindowDrag(win,data.EnumerateArray().Select(x=>new DragTab(Field(x,"id"),Field(x,"group"),Field(x,"url"),Field(x,"groupName"))).ToArray());break;
                        case "minimize":win.WindowState=FormWindowState.Minimized;break;
                        case "maximize":win.WindowState=win.WindowState==FormWindowState.Maximized?FormWindowState.Normal:FormWindowState.Maximized;break;
                        case "browserTools":result=await BrowserTools(data,win);break;
                        case "session":result=BrowserSession(win,key,data);break;
                        case "tabStrip":
                            RegisterStrip(win,data);
                            if(data.ValueKind==JsonValueKind.Object && data.TryGetProperty("contentTop",out var top))
                                layoutReady.TrySetResult(top.GetInt32());
                            break;
                        case "tabPreview":DragFeedback(data);break;
                        case "extensionPanel":ExtensionPanel(win,ui,data);break;
                        case "extensionPins":result=await InitialPins();break;
                        case "manageExtensions":if(browserOnly)LaunchMode("--manage-extensions");else ShowExtensions();break;
                        case "closeBrowser":chrome.PostWebMessageAsJson(JsonSerializer.Serialize(new{id,result=true}));win.BeginInvoke(new Action(win.Close));return;
                        default:throw new Exception("Unsupported browser command.");
                    }
                    if(!win.IsDisposed)chrome.PostWebMessageAsJson(JsonSerializer.Serialize(new{id,result}));
                }catch(Exception ex){
                    if(!win.IsDisposed)chrome.PostWebMessageAsJson(JsonSerializer.Serialize(new{id,error=new{message=ex.Message}}));
                }
            };
            chrome.Navigate(url);
            var contentTop=0;
            if(follow){
                contentTop=await layoutReady.Task.WaitAsync(TimeSpan.FromSeconds(5));
                if(view.IsDisposed || previous?.IsDisposed==true)throw new InvalidOperationException("Tab closed during drag.");
            }
            shells[win]=(ui,prefix);
            floating[key]=win;
            view.Visible=false;
            win.Controls.Add(view);
            win.FormClosed+=(_,_)=>{
                CloseSessionWindow(win);
                PreviewSlot(true);strips.Remove(win);flyouts.Remove(win);restoreCards.Remove(win);shells.Remove(win);
                foreach(var k in floating.Where(p=>p.Value==win).Select(p=>p.Key).ToArray())ClosePage(k);
                if(browserOnly)BeginInvoke(new Action(ExitBrowserIfIdle));
            };
            if(follow){
                var mouse=Cursor.Position;
                win.Location=new Point(mouse.X-90,mouse.Y-24);
                view.Bounds=new Rectangle(0,contentTop,win.ClientSize.Width,win.ClientSize.Height-contentTop);
                view.BringToFront();
                WakePage(key,view);
                view.Visible=true;
            }
            win.Show();
            if(follow)BeginWindowDrag(win,[new DragTab(key,"","")]);
        }catch{
            floating.Remove(key);shells.Remove(win);strips.Remove(win);
            if(previous is Form old && shells.ContainsKey(old))floating[key]=old;
            if(view.Parent==win && previous!=null)previous.Controls.Add(view);
            win.Dispose();throw;
        }
    }
    readonly Dictionary<WebView2,string> favicons=new();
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

    async Task<WebView2> NewPage(string key)
    {
        var env=await (browserEnvironment??=CoreWebView2Environment.CreateAsync(null,Path.Combine(home,"Browser"),new CoreWebView2EnvironmentOptions { AreBrowserExtensionsEnabled=true,AdditionalBrowserArguments=Option("gpu")?"":"--disable-gpu" }));
        var view=new WebView2 {Visible=false,DefaultBackgroundColor=Color.FromArgb(9,17,28),AllowExternalDrop=key!="spotify"};
        Controls.Add(view);
        try {
            await InitView(view,env);
            var core=view.CoreWebView2;
            core.Settings.IsWebMessageEnabled=false;
            core.Settings.AreHostObjectsAllowed=false;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.IsPasswordAutosaveEnabled=false;
            core.Settings.IsGeneralAutofillEnabled=false;
            if(key=="spotify")await core.AddScriptToExecuteOnDocumentCreatedAsync(SpotifyFade);
            if(key!="spotify"){
                MenuHooks(view);
                await HookSiteInput(view,key);
                InstallStartPage(core);
                var searchItem=env.CreateContextMenuItem("Search in Google",null,CoreWebView2ContextMenuItemKind.Command);
                string selection="";
                searchItem.CustomItemSelected+=(_,_)=>{
                    if(!view.IsDisposed && view.Visible && selection.Length>0)
                        TabEvent(key,new{browserStatus=new{key,external="https://www.google.com/search?q="+Uri.EscapeDataString(selection)}});
                };
                core.ContextMenuRequested+=(_,e)=>{
                    var target=e.ContextMenuTarget;
                    selection=target.HasSelection ? target.SelectionText?.Trim()??"" : "";
                    if(selection.Length is >0 and <=4096)e.MenuItems.Insert(Math.Min(1,e.MenuItems.Count),searchItem);
                };
                core.NavigationCompleted+=(_,e)=>{
                    if(!view.IsDisposed && e.IsSuccess && core.Source!=StartUrl && SiteAddress(core.Source,key))
                        TabEvent(key,new{browserStatus=new{visited=core.Source,title=core.DocumentTitle}});
                };
                core.Profile.PreferredTrackingPreventionLevel=CoreWebView2TrackingPreventionLevel.Strict;
                HookDisplay(view,key);
                FilterPage(core,env);
            }
            core.NavigationStarting+=(_,e)=>{
                if(!SiteAddress(e.Uri,key) && !(e.Uri=="about:blank"&&key!="spotify")) e.Cancel=true;
            };
            core.NewWindowRequested+=async (_,e)=>{
                e.Handled=true;
                if(!view.Visible||!e.IsUserInitiated)return;
                if(key=="spotify"){if(SiteAddress(e.Uri,key))core.Navigate(e.Uri);return;}
                if(e.Uri!="about:blank" && !SiteAddress(e.Uri,key))return;
                if(middleClicks.Remove(view,out var click) && click.url==e.Uri && Environment.TickCount64-click.time<2000){
                    TabEvent(key,new{browserStatus=new{key,newTab=e.Uri}});
                    return;
                }
                // Give script-opened windows a real opener so OAuth can post its result back.
                var deferral=e.GetDeferral();
                var childKey="w0_tab"+(++shortcutSerial);
                await pageLock.WaitAsync();
                try{
                    if(view.IsDisposed||view.Parent is not Form owner)return;
                    var child=await NewPage(childKey);
                    if(owner.IsDisposed||view.IsDisposed){ClosePage(childKey);return;}
                    if(owner!=this)floating[childKey]=owner;
                    owner.Controls.Add(child);
                    void FocusPopup(object? sender,EventArgs args){
                        if(!child.Visible)return;
                        child.VisibleChanged-=FocusPopup;
                        if(owner.ContainsFocus)child.Focus();
                    }
                    child.VisibleChanged+=FocusPopup;
                    child.CoreWebView2.WindowCloseRequested+=(_,_)=>{
                        if(!child.IsDisposed)TabEvent(childKey,new{browserStatus=new{closePopup=childKey,opener=key}});
                    };
                    e.NewWindow=child.CoreWebView2;
                    TabEvent(key,new{browserStatus=new{popupKey=childKey,key,urlHint=e.Uri}});
                }catch(Exception ex){ClosePage(childKey);System.Diagnostics.Debug.WriteLine(ex);}
                finally{pageLock.Release();deferral.Complete();}
            };
            core.LaunchingExternalUriScheme+=(_,e)=>e.Cancel=true;
            core.PermissionRequested+=(_,e)=>{
                e.SavesInProfile=!privateMode;
                if(!view.Visible || (e.PermissionKind==CoreWebView2PermissionKind.Notifications && !e.IsUserInitiated) || !Permissions.Contains(e.PermissionKind.ToString()))
                    e.State=CoreWebView2PermissionState.Deny;
            };
            core.DownloadStarting+=(_,e)=>{
                if(!view.Visible || key=="spotify"){e.Cancel=true;return;}
                using var choose=new SaveFileDialog{FileName=Path.GetFileName(e.ResultFilePath),OverwritePrompt=true};
                if(choose.ShowDialog(view.FindForm()??this)!=DialogResult.OK)e.Cancel=true;
                else {
                    e.ResultFilePath=choose.FileName;
                    e.Handled=true;
                    downloads[Guid.NewGuid().ToString()]=e.DownloadOperation;
                    TabEvent(key,new{browserStatus=new{downloadStarted=true}});
                }
            };
            void Publish(){
                if(view.IsDisposed || IsDisposed || key=="spotify")return;
                TabEvent(key,new {browserStatus=new { key,loading=loadingPages.ContainsKey(view),favicon=favicons.GetValueOrDefault(view),playing=core.IsDocumentPlayingAudio,muted=core.IsMuted,url=core.Source,title=core.DocumentTitle,back=core.CanGoBack,forward=core.CanGoForward }});
            }
            // Recover once per minute without putting a broken page in a reload loop.
            long lastRecovery=-60000;
            core.ProcessFailed+=(_,e)=>{
                if(view.IsDisposed || IsDisposed || key=="spotify" ||
                   e.ProcessFailedKind!=CoreWebView2ProcessFailedKind.RenderProcessExited)return;
                loadingPages.Remove(view);
                Publish();
                if(Environment.TickCount64-lastRecovery<60000){
                    TabEvent(key,new {browserStatus=new {key,problem="Tab stopped responding. Reload it or close the tab."}});
                    return;
                }
                lastRecovery=Environment.TickCount64;
                BeginInvoke(new Action(()=>{
                    if(!view.IsDisposed && view.CoreWebView2!=null)core.Reload();
                }));
            };
            core.IsDocumentPlayingAudioChanged+=(_,_)=>{
                Publish();
                if(!view.Visible && !core.IsDocumentPlayingAudio)SleepLater(key,view);
            };
            core.IsMutedChanged+=(_,_)=>Publish();
            if(key!="spotify"){
                // Use the current page's own icon. Only pass PNG data to the toolbar.
                int iconVersion=0;
                async void ReadIcon(){
                    var version=++iconVersion;
                    try{
                        if(string.IsNullOrEmpty(core.FaviconUri))return;
                        using var stream=await core.GetFaviconAsync(CoreWebView2FaviconImageFormat.Png);
                        if(stream==null || version!=iconVersion || view.IsDisposed)return;
                        using var bytes=new MemoryStream();
                        await stream.CopyToAsync(bytes);
                        if(version!=iconVersion || view.IsDisposed || bytes.Length is 0 or >262144)return;
                        favicons[view]="data:image/png;base64,"+Convert.ToBase64String(bytes.GetBuffer(),0,(int)bytes.Length);
                        Publish();
                    }catch(Exception e) when(e is InvalidOperationException or IOException or NotImplementedException or System.Runtime.InteropServices.COMException){}
                }
                view.Disposed+=(_,_)=>{iconVersion++;favicons.Remove(view);};
                core.SourceChanged+=(_,e)=>{
                    if(e.IsNewDocument){iconVersion++;favicons.Remove(view);}
                    Publish();
                };
                core.FaviconChanged+=(_,_)=>ReadIcon();
                core.NavigationCompleted+=(_,_)=>ReadIcon();
            }
            core.HistoryChanged+=(_,_)=>Publish();
            core.DocumentTitleChanged+=(_,_)=>Publish();
            core.NavigationStarting+=(_,e)=>{
                if(view.IsDisposed || e.Cancel || key=="spotify")return;
                loadingPages[view]=e.NavigationId;
                Publish();
            };
            core.NavigationCompleted+=(_,e)=>{
                if(view.IsDisposed)return;
                if(loadingPages.TryGetValue(view,out var id) && id==e.NavigationId){
                    loadingPages.Remove(view);
                    if(!view.Visible && !core.IsDocumentPlayingAudio)SleepLater(key,view);
                }
                Publish();
            };
            view.Disposed+=(_,_)=>loadingPages.Remove(view);
            core.DOMContentLoaded+=(_,_)=>Publish();
            view.GotFocus+=(_,_)=>{
                if(key!="spotify" && view.Visible) TabEvent(key,new {browserStatus=new {key,focused=true}});
            };
            view.KeyDown+=(_,e)=>{
                if(e.Control && (e.KeyCode is Keys.L or Keys.T or Keys.W or Keys.N or Keys.J or Keys.H or Keys.Tab || e.Shift&&e.KeyCode==Keys.A) && key!="spotify"){
                    e.SuppressKeyPress=true;
                    (floating.TryGetValue(key,out var parent)?shells[parent].ui:web).Focus();
                    TabEvent(key,new {browserStatus=new {key,shortcut=e.Shift&&e.KeyCode==Keys.N?"Private":e.Shift&&e.KeyCode==Keys.A?"FindTab":e.KeyCode==Keys.T&&e.Shift?"Reopen":e.KeyCode==Keys.Tab&&e.Shift?"PrevTab":e.KeyCode.ToString()}});
                }
            };
            pages[key]=view;
            return view;
        } catch {view.Dispose();browserEnvironment=null;throw;}
    }

    async Task<object?> BrowserCommand(JsonElement data,Form? owner=null)
    {
        var key=data.GetProperty("key").GetString()??"";
        var action=data.GetProperty("action").GetString();
        if(key is not ("spotify" or "youtube") && !System.Text.RegularExpressions.Regex.IsMatch(key,@"^(?:w[0-9]{1,8}_)?(?:tab|youtube)[0-9]{1,8}$"))
            throw new Exception("Unknown page");
        if(key=="spotify" && action=="close" && owner==null && pages.TryGetValue(key,out var player)){
            try{
                if(player.CoreWebView2 is {IsSuspended:false} music &&
                    await music.ExecuteScriptAsync("window.elySpotifyStop?.()").WaitAsync(TimeSpan.FromMilliseconds(150))=="true")
                    await Task.Delay(230);
            }catch(Exception ex) when(ex is TimeoutException or InvalidOperationException or System.Runtime.InteropServices.COMException){}
            if(pages.GetValueOrDefault(key)!=player)return null;
        }
        await pageLock.WaitAsync();
        try {
            pages.TryGetValue(key,out var view);
            floating.TryGetValue(key,out var currentOwner);
            if(currentOwner!=owner && (currentOwner!=null || view!=null))return null;
            if(owner!=null && (!shells.TryGetValue(owner,out var shell) || (view==null&&!key.StartsWith(shell.prefix,StringComparison.Ordinal))))return null;
            if((action=="drop"||action=="detach") && key!="spotify"){
                var target=action=="drop"?FindSlot(Cursor.Position):default;
                PreviewSlot(true);
                if(target.win==(owner??this)){
                    SendStrip(target.win,new{browserStatus=new{key,reorder=true,target.index,target.video}});
                    return false;
                }
                if(view==null){
                    var initial=data.TryGetProperty("url",out var value)?value.GetString():null;
                    view=await NewPage(key);
                    view.CoreWebView2.Navigate(initial!=null && SiteAddress(initial,key)?initial:
                        key.StartsWith("youtube")?"https://www.youtube.com/":StartUrl);
                }
                if(target.win!=null&&!target.win.IsDisposed)MovePage(key,view,target.win,target.video,target.index);
                else await FloatPage(key,view,action=="drop");
                return true;
            }
            if(action=="mute" && view!=null && key!="spotify"){
                view.CoreWebView2.IsMuted=data.GetProperty("muted").GetBoolean();
                return view.CoreWebView2.IsMuted;
            }
            if(action=="close"){
                if(naps.Remove(key,out var timer))timer.Cancel();
                floating.Remove(key);
                if(pages.Remove(key))view!.Dispose();
                return null;
            }
            if(action=="hide"){
                if(view!=null){
                    if(view.Dock==DockStyle.Fill)exitFullscreen.GetValueOrDefault(owner??this)?.Invoke();
                    view.Visible=false;
                    SleepLater(key,view);
                }
                return null;
            }
            if(action=="show"){
                if(exitFullscreen.ContainsKey(owner??this))return null;
                var bounds=Rectangle.Intersect((owner??this).ClientRectangle,new Rectangle(data.GetProperty("x").GetInt32(),data.GetProperty("y").GetInt32(),
                    data.GetProperty("w").GetInt32(),data.GetProperty("h").GetInt32()));
                if(bounds.Width<1||bounds.Height<1)return null;
                bool fresh=view==null;
                view??=await NewPage(key);
                if(owner!=null){
                    if(owner.IsDisposed){ClosePage(key);return null;}
                    floating[key]=owner;
                    if(view.Parent!=owner)owner.Controls.Add(view);
                }
                if(view.Dock!=DockStyle.Fill)view.Bounds=bounds;
                view.BringToFront();
                WakePage(key,view);
                view.Visible=true;
                if(fresh && key!="spotify" && data.TryGetProperty("initialUrl",out var initial) && initial.GetString() is string start && SiteAddress(start,key))
                    view.CoreWebView2.Navigate(start);
                else if(fresh)view.CoreWebView2.Navigate(key switch{
                    "spotify"=>"https://open.spotify.com/",
                    _ when key.StartsWith("youtube")=>"https://www.youtube.com/",
                    _=>StartUrl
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
            if(!view.Visible && action!="go")return null;
            switch(action){
                case "back" when core.CanGoBack:core.GoBack();break;
                case "forward" when core.CanGoForward:core.GoForward();break;
                case "reload":core.Reload();break;
                case "stop":core.Stop();break;
                case "go":
                    var url=data.GetProperty("url").GetString()??"";
                    if(!SiteAddress(url,key))throw new Exception("Enter an HTTP or HTTPS address.");
                    core.Navigate(url);view.Focus();break;
            }
            return new {key,loading=loadingPages.ContainsKey(view),favicon=favicons.GetValueOrDefault(view),playing=core.IsDocumentPlayingAudio,muted=core.IsMuted,url=core.Source,title=core.DocumentTitle,back=core.CanGoBack,forward=core.CanGoForward};
        } finally {pageLock.Release();}
    }
}