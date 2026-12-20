using System.IO.Pipes;
using System.Diagnostics;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Ely;

static class Program
{
    static string BrowserPipe=>"ELY.BrowserHost."+System.Security.Principal.WindowsIdentity.GetCurrent().User!.Value+"."+Process.GetCurrentProcess().SessionId;
    static bool ValidWebLink(string url)=>url.Length<=32768 && !url.Any(char.IsControl) &&
        Uri.TryCreate(url,UriKind.Absolute,out var uri) && uri.Scheme is "https" or "http" &&
        uri.Host.Length>0 && uri.Host!="ely.local" && uri.UserInfo.Length==0;
    static void ForwardLink(string url){
        using var pipe=new NamedPipeClientStream(".",BrowserPipe,PipeDirection.Out,PipeOptions.CurrentUserOnly);
        pipe.Connect(4000);
        using var writer=new StreamWriter(pipe);
        writer.WriteLine(url);
    }
    static async Task ListenForLinks(Desktop window,CancellationToken token){
        while(!token.IsCancellationRequested){
            try{
                using var pipe=new NamedPipeServerStream(BrowserPipe,PipeDirection.In,1,
                    PipeTransmissionMode.Byte,PipeOptions.Asynchronous|PipeOptions.CurrentUserOnly);
                await pipe.WaitForConnectionAsync(token).ConfigureAwait(false);
                using var timeout=CancellationTokenSource.CreateLinkedTokenSource(token);
                timeout.CancelAfter(4000);
                using var reader=new StreamReader(pipe);
                var url=await reader.ReadLineAsync(timeout.Token).ConfigureAwait(false);
                if(url!=null && ValidWebLink(url))window.BeginInvoke(new Action(()=>window.OpenBrowserWindow(url)));
            }catch(OperationCanceledException){}catch(IOException){await Task.Delay(200).ConfigureAwait(false);}
            catch(InvalidOperationException){return;}
        }
    }
    [STAThread]
    static void Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        var url=args.Length==2 && args[0]=="--browser" && !args[1].StartsWith("--")?args[1]:null;
        string? Arg(string opt){var n=Array.IndexOf(args,opt);return n>=0&&n+1<args.Length?args[n+1]:null;}
        var app=Arg("--web-app");
        var profile=Arg("--profile")??"Default";
        var incognito=args.Contains("--private");
        if(!Desktop.ValidProfile(profile))return;
        if(app!=null)url=app;
        if(url!=null&&!ValidWebLink(url))return;
        var test = args.Contains("--exit-on-close");
#if DEBUG
        test |= Environment.GetEnvironmentVariable("ELY_VERIFY") == "1" || Environment.GetEnvironmentVariable("ELY_VOICE_TEST") == "1";
#endif
        var browser=args.Contains("--browser");
        var name=(browser ? @"Local\ELY.BrowserHost." : @"Local\ELY.Desktop.")+
            Environment.UserName + (app!=null?".app."+Environment.ProcessId:incognito?".private":profile=="Default"?"":".profile."+profile.ToLowerInvariant()) + (test ? ".test." + Environment.ProcessId : "");
        using var activate=new EventWaitHandle(false,EventResetMode.AutoReset,name,out bool first);
        using var settings=new EventWaitHandle(false,EventResetMode.AutoReset,name+".Extensions");
        if(!first){
            if(url!=null){
                try{ForwardLink(url);}
                catch(Exception e) when(e is TimeoutException or IOException or UnauthorizedAccessException){
                    MessageBox.Show("The browser did not respond. Please retry the link.","E.L.Y Browser");
                }
            }else (args.Contains("--manage-extensions")?settings:activate).Set();
            return;
        }
        using var window=new Desktop(test,browser,profile,incognito,app!=null);
        _=window.Handle;
        void Queue(Action action){
            try{window.BeginInvoke(action);}catch(InvalidOperationException){}
        }
        var registration=ThreadPool.RegisterWaitForSingleObject(activate,(_,_)=>{
            if(browser)Queue(window.OpenBrowserWindow);
            else Queue(window.RestoreWindow);
        },null,Timeout.Infinite,false);
        var preferences=ThreadPool.RegisterWaitForSingleObject(settings,(_,_)=>{
            if(!browser)Queue(window.ShowExtensions);
        },null,Timeout.Infinite,false);
        using var shutdown=new CancellationTokenSource();
        try{
            if(browser){
                if(!test&&!incognito&&profile=="Default"&&app==null)_=ListenForLinks(window,shutdown.Token);
                Queue(()=>window.StartBrowser(url));
                Application.Run();
            }else{
                if(args.Contains("--manage-extensions"))settings.Set();
                Application.Run(window);
            }
        }finally{
            shutdown.Cancel();
            preferences.Unregister(null);
            registration.Unregister(null);
        }
    }
}

record Placement(Rectangle Bounds, bool Maximized, bool Full);
sealed partial class Desktop : Form
{
    readonly WebView2 web = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(12, 15, 20) };
    readonly string home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "ELY");
    string PlacementPath => Path.Combine(home, "window.json");
    Process? server;
    StreamWriter? input;
    readonly SemaphoreSlim writes = new(1);
    bool full, maximized;
    Rectangle normal;
    [DllImport("dwmapi.dll")]
    static extern int DwmSetWindowAttribute(IntPtr hwnd, int attribute, ref int value, int size);
    readonly Dictation dictation=null!;
    PushToTalk? capture;
    readonly bool testInstance;
    Uri? previewUrl;
    DialogueModel? dialogue;
    string inferenceProfile = "Balanced";
    string? localModelPath;
    System.Speech.Recognition.SpeechRecognitionEngine? wakeListener;
    void SetWake(bool enabled){
        wakeListener?.Dispose();
        wakeListener=null;
        if(!enabled || testInstance)return;
        var recognizer=System.Speech.Recognition.SpeechRecognitionEngine.InstalledRecognizers().FirstOrDefault(x=>x.Culture.TwoLetterISOLanguageName=="en")??throw new InvalidOperationException("Install English speech recognition in Windows first.");
        var listener=new System.Speech.Recognition.SpeechRecognitionEngine(recognizer);
        try{
            var phrase=new System.Speech.Recognition.GrammarBuilder{Culture=recognizer.Culture};
            phrase.Append("hey Ellie");
            listener.LoadGrammar(new System.Speech.Recognition.Grammar(phrase));
            listener.SpeechRecognized+=(_,e)=>{
                if(e.Result.Confidence>=.83 && !IsDisposed && IsHandleCreated)
                    BeginInvoke(new Action(()=>{if(wakeListener==listener&&!exiting)RestoreWindow();}));
            };
            listener.SetInputToDefaultAudioDevice();
            listener.RecognizeAsync(System.Speech.Recognition.RecognizeMode.Multiple);
            wakeListener=listener;
        }catch{listener.Dispose();throw;}
    }
    Placement? beforeMini;
    readonly Dictionary<string,DialogueModel> dedicated = new();
    readonly Dictionary<string,string> modelPaths = new();
    void ReleaseModels(){
        foreach(var service in dedicated.Values) service.Dispose();
        dedicated.Clear();
        dialogue?.Dispose();
        dialogue=null;
    }
    async Task<DialogueModel> ForRole(string role){
        if(modelPaths.TryGetValue(role,out var path)){
            if(dedicated.TryGetValue(role,out var service)){
                if(await service.Status()=="Ready") return service;
                service.Dispose();
            }
            return dedicated[role]=new DialogueModel(home,inferenceProfile,path);
        }
        if(dialogue!=null && await dialogue.Status()!="Ready"){dialogue.Dispose();dialogue=null;}
        return dialogue??=new DialogueModel(home,inferenceProfile,localModelPath);
    }
    readonly NotifyIcon tray = new();
    readonly ContextMenuStrip menu = new();
    bool exiting, wasMax;
    readonly TaskCompletionSource browserReady=new(TaskCreationOptions.RunContinuationsAsynchronously);
    readonly bool browserOnly;
    CoreWebView2Environment? shellEnvironment;
    int opening;
    bool showExtensions;
    public void ShowExtensions(){
        showExtensions=true;
        if(web.CoreWebView2==null)return;
        RestoreWindow();
        Emit(new{manageExtensions=true});
        showExtensions=false;
    }
    public async void StartBrowser(string? url){
        try{
            shellEnvironment=await CoreWebView2Environment.CreateAsync(null,Path.Combine(home,"WebView"));
            browserReady.TrySetResult();
            OpenBrowserWindow(url??StartUrl);
        }catch(Exception ex){
            MessageBox.Show(ex.Message,"E.L.Y Browser");
            Application.ExitThread();
        }
    }
    void ExitBrowserIfIdle(){
        if(browserOnly && !exiting && opening==0 && shells.Count==0){
            exiting=true;
            Application.ExitThread();
        }
    }
    static void LaunchMode(string mode){
        Process.Start(new ProcessStartInfo(Application.ExecutablePath,mode){UseShellExecute=false});
    }
    int shortcutSerial;
    public void OpenBrowserWindow()=>OpenBrowserWindow(StartUrl);
    public void OpenBrowserWindow(string address)=>OpenBrowserWindow(address,null);
    async void OpenBrowserWindow(string address, JsonElement? snapshot){
        opening++;
        try{
            await browserReady.Task;
            if(IsDisposed||exiting)return;
            if(address!=StartUrl){
                var target=shells.Keys.LastOrDefault(w=>!w.IsDisposed&&strips.ContainsKey(w));
                if(target!=null){
                    if(target.WindowState==FormWindowState.Minimized)target.WindowState=FormWindowState.Normal;
                    target.Activate();
                    SendStrip(target,new{browserStatus=new{external=address}});
                    return;
                }
            }
            var key="w0_tab"+(++shortcutSerial);
            if(snapshot.HasValue)restoring[key]=snapshot.Value;
            await BrowserCommand(JsonSerializer.SerializeToElement(new{key,action="detach",url=address}));
        }catch(Exception e){
            if(!IsDisposed)MessageBox.Show(e.Message,"E.L.Y Browser");
        }finally{opening--;ExitBrowserIfIdle();}
    }
    public void RestoreWindow()
    {
        if (!Visible) Show();
        if (WindowState == FormWindowState.Minimized) WindowState = wasMax ? FormWindowState.Maximized : FormWindowState.Normal;
        Activate();
        web.Focus();
    }
    void Quit()
    {
        exiting = true;
        Close();
    }
    readonly OutputMeter meter=new();
    void WindowVisibility()
    {
        if (WindowState != FormWindowState.Minimized) wasMax = IsMax;
        if (!Visible || WindowState == FormWindowState.Minimized) capture?.Cancel();
        if (web.CoreWebView2 != null) Emit(new { visibility = Visible && WindowState != FormWindowState.Minimized });
    }
    public Desktop(bool exitOnClose,bool standalone=false,string profile="Default",bool incognito=false,bool app=false)
    {
        browserOnly=standalone;
        if(standalone){
            // No assistant document, tray, shortcuts, scheduled jobs or model startup.
            if(exitOnClose)home=Path.Combine(Environment.CurrentDirectory,"browser-test-profile");
            privateMode=incognito;
            appMode=app;
            profileName=incognito?"Private":profile;
            if(incognito)home=Path.Combine(home,"Private");
            else if(profile!="Default")home=Path.Combine(home,"Profiles","User-"+profile);
            Directory.CreateDirectory(home);
            web.Dispose();
            return;
        }
        testInstance = exitOnClose;
        dictation = new Dictation(() =>
        {
            if (exiting || IsDisposed || !Enabled || web.CoreWebView2 == null) return;
            RestoreWindow();
            Emit(new { dictate = true, editOnly = testInstance });
        });
        Text = "E.L.Y";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        menu.Items.Add("Open E.L.Y", null, (_, _) => RestoreWindow());
        menu.Items.Add("Quit E.L.Y", null, (_, _) => Quit());
        tray.Icon = Icon ?? SystemIcons.Application;
        tray.Text = "E.L.Y";
        tray.ContextMenuStrip = menu;
        tray.MouseClick += (_, e) => { if (e.Button == MouseButtons.Left) RestoreWindow(); };
        tray.BalloonTipClicked += (_, _) => RestoreWindow();
        tray.Visible = !exitOnClose;
#if DEBUG
        if (Environment.GetEnvironmentVariable("ELY_VERIFY") == "1") tray.Visible = true;
#endif
        FormClosing += (_, e) =>
        {
            if (!exiting && e.CloseReason == CloseReason.UserClosing && tray.Visible)
            {
                e.Cancel = true;
                Hide();
            }
        };
        void FocusState(bool active){
            if(web.CoreWebView2==null)return;
            BrowserMemory(web.CoreWebView2,active);
            Emit(new {appFocus=active});
        }
        Activated+=(_,_)=>FocusState(true);
        Deactivate+=(_,_)=>FocusState(false);
        VisibleChanged += (_, _) => WindowVisibility();
        BackColor = web.DefaultBackgroundColor;
        MinimumSize = new Size(420, 520);
        Size = new(1360, 860);
        StartPosition = FormStartPosition.CenterScreen;

#if DEBUG
        if (Environment.GetEnvironmentVariable("ELY_VOICE_TEST") == "1") home = Path.Combine(Environment.CurrentDirectory, "voice-test-profile");
        if (Environment.GetEnvironmentVariable("ELY_VERIFY") == "1") home = Path.Combine(Environment.CurrentDirectory, "profile");
#endif
        Directory.CreateDirectory(home);
        messengerTimer.Tick+=async (_,_)=>await CheckMessages();
        StartBell();
        Controls.Add(web);
        Shown += Start;
        if (!exitOnClose && Environment.GetCommandLineArgs().Contains("--background")) Shown += (_, _) => Hide();
        FormClosed += (_, _) =>
        {
            try { File.WriteAllText(PlacementPath, JsonSerializer.Serialize(beforeMini??new Placement(full ? normal : Resting, full ? maximized : IsMax, full))); } catch { }
            tray.Visible = false;
            capture?.Cancel();
            SetWake(false);
            capture?.Dispose();
            dictation.Dispose();
            CloseSessionWindow(this);
            foreach(var w in shells.Keys.ToArray())w.Close();
            foreach(var window in messengerWindows.ToArray())window.Dispose();
            messengerTimer.Dispose();
            alertPlayer?.Dispose();
            bell.Dispose();
            lock(monitorGate) if(gpuQuery!=0) PdhCloseQuery(gpuQuery);
            meter.Dispose();
            tray.Dispose();
            menu.Dispose();
            workExit.Cancel(); CloseWorkServer();
            ReleaseModels();
            Voice.Cancel(); Shutdown();
        };
        Resize += (_, _) => WindowVisibility();
    }
    int captionZone = -1;
    protected override void WndProc(ref Message m)
    {
        // Maximized Windows caption sits outside the WebView client rectangle.
        if(!browserOnly && m.Msg is 0xA0 or 0x2A2 or 0x86 && web?.CoreWebView2 != null){
            int zone=-1;
            if(m.Msg==0xA0 && IsMax && !full && ClientSize.Width>0){
                var cursor=PointToClient(Cursor.Position);
                if(cursor.Y<0)zone=Math.Clamp(cursor.X*3/ClientSize.Width,0,2);
            }
            if(zone!=captionZone){
                captionZone=zone;
                Emit(new {captionZone});
            }
        }
        base.WndProc(ref m);
    }
    bool IsMax => WindowState == FormWindowState.Maximized;
    Rectangle Resting => WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
    void Toggle()
    {
        if (!full) { maximized = IsMax; normal = Resting; }
        var screen = Screen.FromControl(this);
        WindowState = FormWindowState.Normal;
        full = !full;
        FormBorderStyle = full ? FormBorderStyle.None : FormBorderStyle.Sizable;
        Bounds = full ? screen.Bounds : normal;
        if (!full && maximized) WindowState = FormWindowState.Maximized;
    }
    async void Start(object? sender, EventArgs e)
    {
        int dark = 1;
        DwmSetWindowAttribute(Handle, 20, ref dark, 4);
        int black=0; DwmSetWindowAttribute(Handle,35,ref black,4); DwmSetWindowAttribute(Handle,34,ref black,4);
        try
        {
            if (File.Exists(PlacementPath) && JsonSerializer.Deserialize<Placement>(File.ReadAllText(PlacementPath)) is { } saved &&
               Screen.AllScreens.Any(s => s.WorkingArea.IntersectsWith(new Rectangle(saved.Bounds.Location, new Size(130, 35)))))
            {
                Bounds = saved.Bounds;
                if (saved.Maximized) WindowState = FormWindowState.Maximized;
                if (saved.Full) Toggle();
            }
        }
        catch { }
        try
        {
            var environment = await CoreWebView2Environment.CreateAsync(null, Path.Combine(home, "WebView"));
            await web.EnsureCoreWebView2Async(environment);
            var core = web.CoreWebView2;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
            core.WebResourceRequested += (_, args) =>
            {
                var uri = new Uri(args.Request.Uri);
                if (args.ResourceContext == CoreWebView2WebResourceContext.Image && previewUrl == uri && uri.Host != "ely.local")
                {
                    previewUrl = null;
                    return;
                }
                var name = uri.AbsolutePath.TrimStart('/');
                var stream = uri.Host == "ely.local" ? Assembly.GetExecutingAssembly().GetManifestResourceStream(name) : null;
                var mime = name.EndsWith(".ogg") ? "audio/ogg" : name.EndsWith(".png") ? "image/png" : name.EndsWith(".js") ? "text/javascript" : name.EndsWith(".css") ? "text/css" : "text/html";
                args.Response = environment.CreateWebResourceResponse(stream, stream == null ? 404 : 200, stream == null ? "Missing" : "OK", "Content-Type: " + mime + "; charset=utf-8\r\nCache-Control: no-store");
            };
            core.NavigationStarting += (_, a) => a.Cancel = a.Uri != "https://ely.local/index.html";
            core.NewWindowRequested += (_, a) => a.Handled = true;
            core.PermissionRequested += (_, a) => a.State = CoreWebView2PermissionState.Deny;
            core.WebMessageReceived += Receive;
            core.NavigationCompleted += (_, _) => {WindowVisibility();if(showExtensions)ShowExtensions();};
            core.DocumentTitleChanged += (_, _) => Text = core.DocumentTitle;

#if DEBUG
            if (Environment.GetEnvironmentVariable("ELY_VOICE_TEST") == "1")
                core.NavigationCompleted += async (_, _) => await VerifyDictation();
            if (Environment.GetEnvironmentVariable("ELY_VERIFY") == "1")
            {
                core.NavigationCompleted += async (_, _) =>
                {
                    string result = "null";
                    for (int i = 0; i < 460 && result == "null"; i++)
                    {
                        await Task.Delay(250);
                        result = await core.ExecuteScriptAsync("window.report");
                    }
                    File.WriteAllText("report.json", result);
                    menu.Items[1].PerformClick();
                };
                await core.AddScriptToExecuteOnDocumentCreatedAsync("window.testPath=" + JsonSerializer.Serialize(Environment.CurrentDirectory));
            }
#endif
            core.Navigate("https://ely.local/index.html");
            browserReady.TrySetResult();
        }
        catch (Exception ex) { MessageBox.Show(ex.Message, "E.L.Y · WebView2"); Quit(); }
    }
    void Emit(object obj)
    {
        if (!browserOnly && !IsDisposed && !Disposing) web.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(obj));
    }
    static string Resolve()
    {
        if (Environment.GetEnvironmentVariable("ELY_CODEX") is string path && File.Exists(path)) return path;
        var npm = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), @"npm\node_modules\@openai\codex\node_modules\@openai\codex-win32-x64\vendor\x86_64-pc-windows-msvc");
        return new[] { Path.Combine(npm, "bin"), npm }.Concat((Environment.GetEnvironmentVariable("PATH") ?? "").Split(';').Where(Path.IsPathFullyQualified))
            .Select(dir => Path.Combine(dir, "codex.exe")).FirstOrDefault(File.Exists)
            ?? throw new FileNotFoundException("Install Codex CLI or point ELY_CODEX at codex.exe.");
    }
    void Shutdown()
    {
        var old = server;
        server = null;
        input = null;
        try { if (old is { HasExited: false }) old.Kill(true); } catch { }
        old?.Dispose();
    }
    async Task Read(Process child)
    {
        try
        {
            while (await child.StandardOutput.ReadLineAsync() is string line && child == server)
                web.CoreWebView2.PostWebMessageAsJson(line);
        }
        catch (Exception) { }
        if (server == child) { Shutdown(); Emit(new { offline = "Codex disconnected. Reconnect to resume your thread." }); }
    }
    void Connect()
    {
        Shutdown();
        var info = new ProcessStartInfo(Resolve(), "app-server --listen stdio://")
        {
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            StandardInputEncoding = new UTF8Encoding(false),
            StandardOutputEncoding = Encoding.UTF8,
            UseShellExecute = false,
            CreateNoWindow = true,
            WorkingDirectory = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile)
        };
        server = Process.Start(info) ?? throw new Exception("Could not launch Codex.");
        server.BeginErrorReadLine();
        input = server.StandardInput;
        _ = Read(server);
    }
    async void Receive(object? sender, CoreWebView2WebMessageReceivedEventArgs args)
    {
        if (args.Source != "https://ely.local/index.html") return;
        string? request = null;
        try
        {
            var msg = JsonSerializer.Deserialize<JsonElement>(args.WebMessageAsJson);
            if (msg.TryGetProperty("rpc", out var packet))
            {
                var writer = input ?? throw new Exception("Codex is offline.");
                await writes.WaitAsync();
                try { await writer.WriteLineAsync(packet.GetRawText()); await writer.FlushAsync(); }
                finally { writes.Release(); }
                return;
            }
            request = msg.GetProperty("host").GetString();
            object? value = null;
            switch (msg.GetProperty("op").GetString())
            {
                case "extensionTools": value=await ExtensionTools(msg.GetProperty("data")); break;
                case "browserTools":value=await BrowserTools(msg.GetProperty("data"),this);break;
                case "session":value=BrowserSession(this,"",msg.GetProperty("data"));break;
                case "tabStrip":RegisterStrip(this,msg.GetProperty("data"));break;
                case "openBrowser":LaunchMode("--browser");break;
                case "tabPreview":DragFeedback(msg.GetProperty("data"));break;
                case "extensionPanel": ExtensionPanel(this,web,msg.GetProperty("data"));break;
                case "extensionPins":value=await InitialPins();break;
                case "defaultBrowser":Process.Start(new ProcessStartInfo("ms-settings:defaultapps?registeredAppUser=ELYBrowser"){UseShellExecute=true});break;
                case "suggestionSetting":value=GoogleEnabled;break;
                case "setSuggestionSetting":SetGoogleEnabled(msg.GetProperty("data").GetBoolean());value=GoogleEnabled;break;
                case "googleSuggestions":value=await GoogleSuggestions(msg.GetProperty("data").GetString()??"");break;
                case "browserProfiles":value=BrowserProfiles().Select(p=>p.Id).ToArray();break;
                case "importSelected":value=await ImportSelected(msg.GetProperty("data"));break;
                case "browserImport": value=await ImportedBrowserData(msg.GetProperty("data")); break;
                case "browser": value=await BrowserCommand(msg.GetProperty("data")); break;
                case "outputPeak": value=meter.Read(); break;
                case "priorityCached":value=File.Exists(PriorityPath(msg.GetProperty("data")));break;
                case "priorityVoice": await SavePriorityVoice(msg.GetProperty("data"));break;
                case "priorityPreview": PreviewPriority(msg.GetProperty("data"));break;
                case "messengerWatch": await ConfigureWatch(msg.GetProperty("data")); break;
                case "messengerTest": PlayMessageSound(msg.GetProperty("data").GetInt32()); break;
                case "messengerPoll": value=await MessengerSnapshot(msg.GetProperty("data"),true);break;
                case "messengerCallSettings": value=new{options=CallOptions,active=callView!=null,floating=callFloating};break;
                case "setMessengerCalls":value=await SetCallOptions(msg.GetProperty("data"));break;
                case "messengerCallBounds":DockCall(msg.GetProperty("data"));break;
                case "floatMessengerCall":FloatCall();break;
                case "dockMessengerCall":callFloating=false;Emit(new{messengerCall=callView!=null,floating=false});break;
                case "messengerCallClose":callWindow?.Dispose();break;
                case "messengerBounds": await PositionMessenger(msg.GetProperty("data")); break;
                case "messengerSnapshot": value=await MessengerSnapshot(msg.GetProperty("data")); break;
                case "messengerHome": messenger?.CoreWebView2?.Navigate("https://www.facebook.com/messages/"); break;
                case "webChatBounds": await PositionChat(msg.GetProperty("data")); break;
                case "webChatReply": value = await ReadChatReply(msg.GetProperty("data").GetBoolean()); break;
                case "webChatReload": chatView?.CoreWebView2?.Navigate(ChatHome); break;

#if DEBUG
                case "verifyHide":
                    if (Environment.GetEnvironmentVariable("ELY_VERIFY") != "1") break;
                    Close();
                    value = new { visible = Visible, running = server?.Id, tray = tray.Visible };
                    break;
                case "verifyRestore":
                    if (Environment.GetEnvironmentVariable("ELY_VERIFY") != "1") break;
                    menu.Items[0].PerformClick();
                    value = new { visible = Visible, running = server?.Id, tray = tray.Visible };
                    break;
#endif
                case "appVersion": value = typeof(Desktop).Assembly.GetName().Version?.ToString(3); break;
                case "backgroundRuns": value = await Task.Run(BackgroundRuns.List); break;
                case "metrics": value=await Task.Run(()=>Sample(msg.GetProperty("data").GetBoolean()));break;
                case "notebook": value=await Task.Run(()=>Notebook(msg.GetProperty("data")));break;
                case "chooseVault":
                    using(var picker=new FolderBrowserDialog{Description="Select your Obsidian vault"})
                    {
                        if(picker.ShowDialog(this)==DialogResult.OK && Directory.Exists(Path.Combine(picker.SelectedPath,".obsidian")))
                        {
                            File.WriteAllText(Path.Combine(home,"notebook.txt"),picker.SelectedPath);
                            value=true;
                        }
                    }
                    break;
                case "newWorktree":
                    var workingDir = msg.GetProperty("data").GetString() ?? "";
                    if (MessageBox.Show(this,"Create a new branch and sibling worktree from HEAD for "+workingDir+"?", "Fork conversation", MessageBoxButtons.YesNo) == DialogResult.Yes)
                        value = await NewWorktree(workingDir);
                    break;
                case "allowPicture":
                    if (!Uri.TryCreate(msg.GetProperty("data").GetString(), UriKind.Absolute, out var allowedPicture) ||
                        allowedPicture.Scheme != "https" || allowedPicture.UserInfo.Length != 0 ||
                        !System.Text.RegularExpressions.Regex.IsMatch(allowedPicture.AbsolutePath, @"(?i)\.(gif|png|jpe?g|bmp|webp|avif)$"))
                        throw new ArgumentException("Invalid picture link.");
                    previewUrl = allowedPicture;
                    break;
                case "previewPicture":
                    var picturePath = Uri.UnescapeDataString((msg.GetProperty("data").GetString() ?? "").TrimStart('/'));
                    if (!System.Text.RegularExpressions.Regex.IsMatch(picturePath, @"^[a-zA-Z]:[\\/]") ||
                        picturePath.Any(char.IsControl) || picturePath.IndexOf(':',2)>=0)
                        throw new ArgumentException("Choose an image on a local drive.");
                    picturePath = Path.GetFullPath(picturePath);
                    var pictureType = Path.GetExtension(picturePath).ToLowerInvariant() switch {
                        ".jpg" or ".jpeg" => "jpeg", ".png"=>"png", ".gif"=>"gif",
                        ".webp"=>"webp", ".bmp"=>"bmp", ".avif"=>"avif",
                        _=>throw new ArgumentException("Unsupported picture type.")
                    };
                    value = await Task.Run(() => {
                        using var stream = File.OpenRead(picturePath);
                        if(stream.Length>32*1024*1024) throw new IOException("Image exceeds the 32 MB preview limit.");
                        var buffer = new byte[(int)stream.Length];
                        stream.ReadExactly(buffer);
                        return "data:image/"+pictureType+";base64,"+Convert.ToBase64String(buffer);
                    });
                    break;
                case "previewTable":
                    using(var chooseTable=new OpenFileDialog{Filter="CSV and ZIP|*.csv;*.zip",Title="Preview local file"})
                        if(chooseTable.ShowDialog(this)==DialogResult.OK) value=await Task.Run(()=>PreviewTable(chooseTable.FileName));
                    break;
                case "reminders":
                    if(msg.TryGetProperty("data",out var reminder)){
                        var item=reminder.Deserialize<Alarm>()!;
                        if(item.time>0 && (item.title.Length>100 || string.IsNullOrWhiteSpace(item.title) || item.time<=DateTimeOffset.Now.ToUnixTimeMilliseconds()))
                            throw new ArgumentException("Enter a title and a future date.");
                        var previous=reminders.ToList();
                        reminders.RemoveAll(a=>a.id==item.id);
                        if(item.time>0)reminders.Add(item);
                        try{SaveReminders();}catch{reminders=previous;throw;}
                    }
                    value=reminders;
                    break;
                case "connect": Connect(); break;
                case "dictationKey":
                    if (!testInstance) dictation.Bind(msg.GetProperty("data").GetString() ?? "");
                    break;
                case "workFiles":{
                    var payload=msg.GetProperty("data");
                    var root=Field(payload,"folder");
                    var files=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                    foreach(var item in payload.GetProperty("paths").EnumerateArray().Take(100)){
                        var path=item.GetString();
                        if(string.IsNullOrWhiteSpace(path)||path.Any(char.IsControl)||path.Contains('"')||path.StartsWith(@"\\")||path.StartsWith("//"))continue;
                        try{
                            var full=Path.IsPathFullyQualified(path)?Path.GetFullPath(path):Path.GetFullPath(path,root);
                            if(!System.Text.RegularExpressions.Regex.IsMatch(full,@"^[A-Za-z]:[\\/]")||full.AsSpan(2).Contains(':'))continue;
                            if(File.Exists(full))files.Add(full);
                        }catch(Exception ex) when(ex is ArgumentException or IOException or NotSupportedException){}
                    }
                    value=files;
                    break;
                }
                case "openLink":
                    var link = msg.GetProperty("data").GetString() ?? "";
                    if (link.Any(char.IsControl)) throw new ArgumentException("Invalid link.");
                    if (Uri.TryCreate(link, UriKind.Absolute, out var url) && url.Scheme is "https" or "http" && url.Host.Length > 0 && url.UserInfo.Length == 0)
                    {
                        if (!testInstance) Process.Start(new ProcessStartInfo(url.AbsoluteUri) { UseShellExecute = true });
                    }
                    else
                    {
                        var file = Uri.UnescapeDataString(link.TrimStart('/'));
                        if (!System.Text.RegularExpressions.Regex.IsMatch(file, @"^[A-Za-z]:[\\/]") ||
                            file.Contains('"') || file.Any(char.IsControl) || !(File.Exists(file) || Directory.Exists(file)))
                            throw new ArgumentException("This link is unavailable. Only web links and existing local paths are supported.");
                        if (!testInstance) Process.Start(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "explorer.exe"), $"/select,\"{Path.GetFullPath(file)}\"");
                    }
                    break;
                case "openSpeechSettings":
                    if (!testInstance) Process.Start(new ProcessStartInfo("ms-settings:privacy-speech") { UseShellExecute = true });
                    break;
                case "talk":
                    if (testInstance) throw new InvalidOperationException("Audio capture disabled in tests.");
                    if (capture != null || !Visible || !Enabled || WindowState == FormWindowState.Minimized)
                        throw new InvalidOperationException("E.L.Y is not ready to listen.");
                    var source = msg.GetProperty("data").GetString();
                    if (source != "key" && source != "button" && source != "phrase") throw new ArgumentException("Unknown voice input source.");
                    capture = new PushToTalk();
                    try
                    {
                        value = await capture.Capture(source == "key" ? dictation.ShortcutHeld : null, stage => Emit(new { voiceStage = stage }), source == "phrase");
                    }
                    finally { capture.Dispose(); capture = null; }
                    break;
                case "releaseTalk": capture?.Release(); break;
                case "cancelTalk": capture?.Cancel(); break;
                case "dictate":
                    await dictation.Start(Handle, async () =>
                    {
                        if (!Visible || !Enabled || !web.ContainsFocus || web.CoreWebView2 == null) return false;
                        return await web.CoreWebView2.ExecuteScriptAsync(
                            "document.hasFocus() && document.activeElement?.id === 'draft' && !document.activeElement.disabled && !document.querySelector('.modal,.approval')") == "true";
                    });
                    break;
                case "fullscreen": Toggle(); break;
                case "notify":
                    if (tray.Visible)
                        tray.ShowBalloonTip(5000, "E.L.Y", msg.GetProperty("data").GetString()!, ToolTipIcon.Info);
                    break;
                case "copy": Clipboard.SetText(msg.GetProperty("data").GetString()!); break;
                case "folder":
                    using (var dialog = new FolderBrowserDialog { UseDescriptionForTitle = true, Description = "Choose a project folder" })
                        if (dialog.ShowDialog(this) == DialogResult.OK) value = dialog.SelectedPath;
                    break;
                case "clipboardFiles":
                    var bitmap = msg.TryGetProperty("data",out var options) && options.TryGetProperty("bitmap",out var flag) && flag.GetBoolean();
                    for(int attempt=0;attempt<3;attempt++){
                        try {
                            var dropped=Clipboard.GetFileDropList().Cast<string>().Where(path=>File.Exists(path)||Directory.Exists(path)).ToArray();
                            if(dropped.Length>0){value=dropped;break;}
                            if(bitmap && Clipboard.ContainsImage()){
                                using var picture=Clipboard.GetImage();
                                if(picture!=null){
                                    using var buffer=new MemoryStream();
                                    picture.Save(buffer,System.Drawing.Imaging.ImageFormat.Png);
                                    value=new[]{"data:image/png;base64,"+Convert.ToBase64String(buffer.GetBuffer(),0,(int)buffer.Length)};
                                }
                            }
                            break;
                        }catch(ExternalException) when(attempt<2){await Task.Delay(40);}
                    }
                    break;
                case "droppedFiles":
                    var dropPaths = args.AdditionalObjects.OfType<Microsoft.Web.WebView2.Core.CoreWebView2File>()
                        .Select(f => f.Path).Where(File.Exists).Distinct(StringComparer.OrdinalIgnoreCase).ToArray();
                    if (dropPaths.Length == 0) throw new InvalidOperationException("Drop local files, not folders.");
                    value = dropPaths;
                    break;
                case "workplaceProvider": value=await OpenRequest(msg.GetProperty("data")); break;
                case "files":
                    using (var files = new OpenFileDialog { Multiselect = true, Title = "Attach images or reference local files" })
                        if (files.ShowDialog(this) == DialogResult.OK) value = files.FileNames;
                    break;
                case "wake":
                    SetWake(msg.GetProperty("data").GetBoolean());
                    value=wakeListener!=null;
                    break;
                case "screenSnip":
                    if(!testInstance) Process.Start(new ProcessStartInfo("ms-screenclip:"){UseShellExecute=true});
                    break;
                case "checkRelease":
                    using(var client=new HttpClient{Timeout=TimeSpan.FromSeconds(12)}){
                        client.DefaultRequestHeaders.UserAgent.ParseAdd("ELY-Desktop/2.2");
                        using var response=await client.GetAsync("https://api.github.com/repos/Vladzenn/E.L.Y-AI-Assistant/releases/latest");
                        if(response.StatusCode==System.Net.HttpStatusCode.NotFound){value="No published release found.";break;}
                        response.EnsureSuccessStatusCode();
                        using var release=JsonDocument.Parse(await response.Content.ReadAsStringAsync());
                        value="Installed 2.2.0 · Latest "+release.RootElement.GetProperty("tag_name").GetString();
                    }
                    break;
                case "compact":
                    if(beforeMini==null){
                        if(full)Toggle();
                        beforeMini=new Placement(Resting,IsMax,false);
                        var area=Screen.FromControl(this).WorkingArea;
                        WindowState=FormWindowState.Normal;
                        Bounds=new Rectangle(area.Right-480,area.Top+16,460,Math.Min(830,area.Height-32));
                        TopMost=true;
                    }else{
                        TopMost=false;
                        Bounds=beforeMini.Bounds;
                        if(beforeMini.Maximized)WindowState=FormWindowState.Maximized;
                        beforeMini=null;
                    }
                    value=TopMost;
                    break;
                case "roleModel":
                    var roleOptions=msg.GetProperty("data");
                    var roleName=roleOptions.GetProperty("role").GetString()!;
                    if(roleName is not ("Chat" or "Translation"))break;
                    if(roleOptions.TryGetProperty("clear",out var clearRole)&&clearRole.GetBoolean())modelPaths.Remove(roleName);
                    else{
                        using var choice=new OpenFileDialog{Filter="GGUF model|*.gguf",Title="Choose local "+roleName+" model"};
                        if(choice.ShowDialog(this)!=DialogResult.OK)break;
                        modelPaths[roleName]=choice.FileName;
                        value=Path.GetFileName(choice.FileName);
                    }
                    if(dedicated.Remove(roleName,out var previousModel))previousModel.Dispose();
                    break;
                case "pickModel":
                    using (var picker = new OpenFileDialog { Filter = "GGUF model|*.gguf", Title = "Choose local chat and dialogue model" })
                        if (picker.ShowDialog(this) == DialogResult.OK) { localModelPath = picker.FileName; value = Path.GetFileName(localModelPath); dialogue?.Dispose(); dialogue=null; }
                    break;
                case "performance":
                    inferenceProfile=msg.GetProperty("data").GetString()!;
                    ReleaseModels();
                    break;
                case "modelInfo":
                    value=new { vision=!modelPaths.ContainsKey("Chat") && (dialogue?.Vision??false), name=dialogue?.ModelName, memory=dialogue?.MemoryMb??0 };
                    break;
                case "translateEnglish":
                case "translateVoice":
                    if(testInstance)throw new InvalidOperationException("Local translation unavailable");
                    value=await (await ForRole("Translation")).Translate(msg.GetProperty("data").GetString()??"",msg.GetProperty("op").GetString()=="translateVoice");
                    break;
                case "chatLocal":
                    if (testInstance) throw new InvalidOperationException("Local chat disabled during verification");
                    value=await (await ForRole("Chat")).Chat(msg.GetProperty("data"));
                    break;
                case "dialogueStatus":
                    if (testInstance || !msg.GetProperty("data").GetBoolean())
                    {
                        ReleaseModels();
                        value = "Off";
                    }
                    else
                    {
                        dialogue ??= new DialogueModel(home,inferenceProfile,localModelPath);
                        value = await dialogue.Status();
                    }
                    break;
                case "rewrite":
                    var data = msg.GetProperty("data");
                    if (testInstance) break;
                    if (dialogue != null && await dialogue.Status() != "Ready") { dialogue.Dispose(); dialogue=null; }
                    dialogue ??= new DialogueModel(home,inferenceProfile,localModelPath);
                    value = await dialogue.Rewrite(data.GetProperty("style").GetString()!, data.GetProperty("text").GetString()!,  data.TryGetProperty("context",out var context)?context.GetString()!:"");
                    break;
                case "hasKokoro":
                    var dir = Path.Combine(AppContext.BaseDirectory, "kokoro");
                    value = !testInstance && new[] { @"env\Scripts\python.exe", "voices-v1.0.bin", "kokoro-v1.0.int8.onnx" }
                        .All(name => File.Exists(Path.Combine(dir, name)));
                    break;
                case "voices": value = await Task.Run(Voice.List); break;
                case "speak": value = msg.GetProperty("data").GetProperty("engine").GetString()=="Voicevox"?await Voice.Voicevox(msg.GetProperty("data")):await Task.Run(() => Voice.Render(msg.GetProperty("data"))); break;
                case "cancelSpeech": Voice.Cancel(); break;
            }
            Emit(new { id = request, result = value });
        }
        catch (Exception ex)
        {
            if (request != null) Emit(new { id = request, error = new { message = ex.Message } });
            else Emit(new { offline = ex.Message });
        }
    }
}
