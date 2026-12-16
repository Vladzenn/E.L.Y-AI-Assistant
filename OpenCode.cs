using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Ely;

sealed partial class Desktop
{
    Process? workServer;
    WebView2? workBrowser;
    Task? workStarting;
    Rectangle workArea;
    readonly CancellationTokenSource workExit = new();
    static string OpenCodeCli()
    {
        var folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),"ai.opencode.desktop","cli");
        if (Directory.Exists(folder)) {
            var cli=Directory.EnumerateDirectories(folder)
                .OrderByDescending(d=>Version.TryParse(Path.GetFileName(d).Split('-')[0],out var version)?version:null)
                .Select(d=>Path.Combine(d,"opencode-cli.exe")).FirstOrDefault(File.Exists);
            if(cli!=null) return cli;
        }
        throw new InvalidOperationException("OpenCode Desktop CLI not found. Start OpenCode Desktop once, then retry.");
    }

    void CloseWorkServer()
    {
        openApi?.Dispose();openApi=null;
        workBrowser?.Dispose();
        workBrowser=null;
        var old=workServer;
        workServer=null;
        try { if(old is {HasExited:false}) old.Kill(true); } catch {}
        old?.Dispose();
        workStarting=null;
    }

    async Task LaunchWorkServer()
    {
        var token=workExit.Token;
        var cli=OpenCodeCli();
        // Keep the WebView origin stable so OpenCode retains its UI preferences.
        var file=Path.Combine(home,"opencode.port");
        int port=0;
        if(File.Exists(file)) int.TryParse(File.ReadAllText(file),out port);
        using(var probe=new TcpListener(IPAddress.Loopback,port is >=1024 and <=65535?port:0)){
            probe.ExclusiveAddressUse=true;
            try{probe.Start();}catch(SocketException){throw new IOException("The E.L.Y OpenCode port is in use. Close the other instance and retry.");}
            port=((IPEndPoint)probe.LocalEndpoint).Port;
            File.WriteAllText(file,port.ToString());
        }
        var origin="http://127.0.0.1:"+port;
        var password=Convert.ToHexString(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32));
        var workspace=Directory.CreateDirectory(Path.Combine(home,"OpenCodeWorkspace"));
        var info=new ProcessStartInfo(cli,"serve --hostname 127.0.0.1 --port "+port){
            UseShellExecute=false,CreateNoWindow=true,WorkingDirectory=workspace.FullName
        };
        info.Environment["OPENCODE_SERVER_PASSWORD"]=password;
        info.Environment["OPENCODE_SERVER_USERNAME"]="opencode";
        var child=workServer=Process.Start(info)??throw new IOException("Could not start OpenCode.");
        using var http=new HttpClient(new HttpClientHandler{UseProxy=false,AllowAutoRedirect=false}){Timeout=TimeSpan.FromSeconds(4)};
        using var timeout=CancellationTokenSource.CreateLinkedTokenSource(token);
        timeout.CancelAfter(TimeSpan.FromSeconds(35));
        while(true){
            if(child.HasExited) throw new IOException("OpenCode stopped during startup. Check the installed CLI.");
            try{
                using var check=await http.GetAsync(origin+"/api/info",timeout.Token);
                if(check.StatusCode!=HttpStatusCode.Unauthorized) throw new IOException("OpenCode authentication is unavailable. Update OpenCode Desktop.");
                break;
            }catch(HttpRequestException){await Task.Delay(300,timeout.Token);}
        }
        http.DefaultRequestHeaders.Authorization=new AuthenticationHeaderValue("Basic",Convert.ToBase64String(Encoding.UTF8.GetBytes("opencode:"+password)));
        using var response=await http.PostAsync(origin+"/api/pair",new StringContent("{}",Encoding.UTF8,"application/json"),timeout.Token);
        response.EnsureSuccessStatusCode();
        using var data=JsonDocument.Parse(await response.Content.ReadAsStringAsync(timeout.Token));
        var code=data.RootElement.GetProperty("code").GetString()!;
        var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(home,"OpenCodeView"));
        token.ThrowIfCancellationRequested();
        var view=workBrowser=new WebView2{Visible=false,DefaultBackgroundColor=Color.FromArgb(16,15,24)};
        Controls.Add(view);
        await view.EnsureCoreWebView2Async(env);
        token.ThrowIfCancellationRequested();
        var core=view.CoreWebView2;
        core.Settings.IsWebMessageEnabled=false;
        core.Settings.AreHostObjectsAllowed=false;
        bool Local(Uri u)=>u.GetLeftPart(UriPartial.Authority)==origin;
        void External(Uri u){
            if(!testInstance && u.Scheme=="https" && u.UserInfo=="")
                try{Process.Start(new ProcessStartInfo(u.AbsoluteUri){UseShellExecute=true});}catch{}
        }
        core.NavigationStarting+=(_,e)=>{
            if(!Uri.TryCreate(e.Uri,UriKind.Absolute,out var u)||!Local(u)){
                e.Cancel=true;
                if(e.IsUserInitiated && u!=null) External(u);
            }
        };
        core.NewWindowRequested+=(_,e)=>{
            e.Handled=true;
            if(!e.IsUserInitiated||!Uri.TryCreate(e.Uri,UriKind.Absolute,out var u))return;
            if(Local(u))core.Navigate(u.AbsoluteUri);else External(u);
        };
        core.PermissionRequested+=(_,e)=>e.State=CoreWebView2PermissionState.Deny;
        core.NavigationCompleted+=async (_,e)=>{if(e.IsSuccess)try{await WorkAccent(workAccent);}catch{}};
        openApi=new HttpClient(new HttpClientHandler{UseProxy=false,AllowAutoRedirect=false}){BaseAddress=new Uri(origin+"/api/"),Timeout=TimeSpan.FromSeconds(45)};
        openApi.DefaultRequestHeaders.Authorization=http.DefaultRequestHeaders.Authorization;
        core.Navigate(origin+"/auth/connect/"+Uri.EscapeDataString(code));
    }

    HttpClient? openApi;
    async Task EnsureOpenWork(){
        if(workStarting?.IsCompleted==true && workServer is {HasExited:true})CloseWorkServer();
        var startup=workStarting??=LaunchWorkServer();
        try{await startup;}catch{if(workStarting==startup)CloseWorkServer();throw;}
    }
    async Task<object?> OpenRequest(JsonElement request){
        await EnsureOpenWork();
        var http=openApi??throw new IOException("OpenCode is offline");
        string Field(string key)=>request.TryGetProperty(key,out var x)?x.GetString()??"":"";
        string Id(string name){
            var value=Field(name);
            if(!System.Text.RegularExpressions.Regex.IsMatch(value,@"^[a-zA-Z0-9_-]+$"))throw new ArgumentException("Invalid OpenCode identifier");
            return value;
        }
        var action=Field("action");
        string Session()=>"session/"+Id("id");
        var path=action switch{
            "projects"=>"project",
            "sessions"=>"session?limit=100&archived=false",
            "models"=>"model",
            "agents"=>"agent",
            "create"=>"session",
            "info"=>Session(),
            "messages"=>Session()+"/message?limit=50&order=desc"+(Field("cursor")==""?"":"&cursor="+Uri.EscapeDataString(Field("cursor"))),
            "permissions"=>Session()+"/permission",
            "permission"=>Session()+"/permission/"+Id("request")+"/reply",
            "model" or "agent" or "prompt" or "interrupt"=>Session()+"/"+action,
            _=>throw new ArgumentException("Unsupported OpenCode operation")
        };
        var write=action is "create" or "model" or "agent" or "prompt" or "interrupt" or "permission";
        using var message=new HttpRequestMessage(write?HttpMethod.Post:HttpMethod.Get,path);
        if(write)message.Content=new StringContent(request.TryGetProperty("body",out var body)?body.GetRawText():"{}",Encoding.UTF8,"application/json");
        using var response=await http.SendAsync(message,workExit.Token);
        var json=await response.Content.ReadAsStringAsync(workExit.Token);
        if(!response.IsSuccessStatusCode){
            string reason=response.ReasonPhrase??"Request failed";
            try{using var err=JsonDocument.Parse(json);if(err.RootElement.TryGetProperty("message",out var m))reason=m.GetString()??reason;}catch(JsonException){}
            throw new IOException($"OpenCode {action} ({(int)response.StatusCode}) {reason}");
        }
        if(string.IsNullOrWhiteSpace(json))return null;
        var result=JsonSerializer.Deserialize<JsonElement>(json);
        // Provider settings, headers and native request metadata never leave the host.
        if(action=="models")return result.GetProperty("data").EnumerateArray()
            .Where(m=>m.GetProperty("enabled").GetBoolean()&&m.GetProperty("type").GetString()=="chat")
            .Select(m=>new {id=m.GetProperty("id"),providerID=m.GetProperty("providerID"),name=m.GetProperty("name"),variants=m.GetProperty("variants").EnumerateArray().Select(v=>v.GetProperty("id")).ToArray()}).ToArray();
        if(action=="agents")return result.GetProperty("data").EnumerateArray()
            .Where(a=>!(a.TryGetProperty("hidden",out var hide)&&hide.ValueKind==JsonValueKind.True)&&a.GetProperty("mode").GetString()!="subagent")
            .Select(a=>new{id=a.GetProperty("id"),name=a.GetProperty("name")}).ToArray();
        return result;
    }
    async Task PositionOpenCode(JsonElement data)
    {
        if(data.ValueKind==JsonValueKind.Null){
            workArea=Rectangle.Empty;
            if(workBrowser!=null)workBrowser.Visible=false;
            return;
        }
        int Px(string k)=>data.GetProperty(k).GetInt32();
        workArea=Rectangle.Intersect(ClientRectangle,new Rectangle(Px("x"),Px("y"),Px("w"),Px("h")));
        await EnsureOpenWork();
        if(IsDisposed||workArea.IsEmpty||workBrowser==null)return;
        workBrowser.Bounds=workArea;
        workBrowser.BringToFront();
        workBrowser.Visible=true;
    }

    string workAccent="#bba0ff";
    async Task WorkAccent(string color)
    {
        if(!System.Text.RegularExpressions.Regex.IsMatch(color,@"^#[a-fA-F0-9]{6}$"))return;
        workAccent=color;
        if(workBrowser?.CoreWebView2 is {} browser)
            await browser.ExecuteScriptAsync($"for(const k of ['text-text-accent','icon-icon-accent','background-bg-accent','text-text-code-accent'])document.documentElement.style.setProperty('--v2-'+k,'{color}','important')");
    }
    async Task<string> OpenCodeActivity()
    {
        if(workServer is {HasExited:true})return "Disconnected";
        if(workBrowser is not {Visible:true,CoreWebView2:{} core})return "Loading";
        // Read only the state of visible controls. No prompts or project data cross into Codex.
        var status=await core.ExecuteScriptAsync("""
          (()=>{
            if(!document.body?.childElementCount)return 'Loading';
            const labels=Array.from(document.querySelectorAll('button')).filter(b=>b.getClientRects().length).map(b=>b.getAttribute('aria-label')||b.title||b.innerText.trim());
            if(labels.some(x=>/^(Allow once|Allow always|Approve)$/i.test(x)))return 'Awaiting approval';
            if(labels.some(x=>/^(stop|interrupt|cancel generation)( session| response| generation| task)?$/i.test(x)))return 'Executing';
            return 'Ready'
          })()
          """);
        return JsonSerializer.Deserialize<string>(status)??"Loading";
    }
}