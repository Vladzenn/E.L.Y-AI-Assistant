using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace Ely;

sealed partial class Desktop
{
    Process? workServer;
    Task? workStarting;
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

        // Prefer the installed service. Its provider registry includes user-defined models.
        var config=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),".config","opencode","service.json");
        if(File.Exists(config)){
            using var status=Process.Start(new ProcessStartInfo(cli,"service status"){
                UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,WorkingDirectory=home
            });
            if(status!=null){
                var output=await status.StandardOutput.ReadToEndAsync(token);
                await status.WaitForExitAsync(token);
                var endpoint=System.Text.RegularExpressions.Regex.Match(output,@"127\.0\.0\.1:\d{1,5}\b");
                if(status.ExitCode==0 && endpoint.Success){
                    using var settings=JsonDocument.Parse(await File.ReadAllTextAsync(config,token));
                    var secret=settings.RootElement.GetProperty("password").GetString();
                    if(string.IsNullOrEmpty(secret))throw new IOException("OpenCode service authentication unavailable.");
                    openApi=new HttpClient(new HttpClientHandler{UseProxy=false,AllowAutoRedirect=false}){
                        BaseAddress=new Uri("http://"+endpoint.Value+"/api/"), Timeout=TimeSpan.FromSeconds(45)};
                    openApi.DefaultRequestHeaders.Authorization=new AuthenticationHeaderValue("Basic",Convert.ToBase64String(Encoding.UTF8.GetBytes("opencode:"+secret)));
                    return;
                }
            }
        }
        int port;
        using(var probe=new TcpListener(IPAddress.Loopback,0)){
            probe.ExclusiveAddressUse=true;
            try{probe.Start();}catch(SocketException){throw new IOException("The E.L.Y OpenCode port is in use. Close the other instance and retry.");}
            port=((IPEndPoint)probe.LocalEndpoint).Port;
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
        WorkerLifetime.Track(child);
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
        openApi=new HttpClient(new HttpClientHandler{UseProxy=false,AllowAutoRedirect=false}){BaseAddress=new Uri(origin+"/api/"),Timeout=TimeSpan.FromSeconds(45)};
        openApi.DefaultRequestHeaders.Authorization=http.DefaultRequestHeaders.Authorization;
    }

    HttpClient? openApi;
    async Task EnsureOpenWork(){
        if(workStarting?.IsCompleted==true && workServer is {HasExited:true})CloseWorkServer();
        var startup=workStarting??=LaunchWorkServer();
        try{await startup;}catch{if(workStarting==startup)CloseWorkServer();throw;}
    }

    static bool ZeroCost(JsonElement model){
        static bool Zero(JsonElement v)=>v.ValueKind switch {
           JsonValueKind.Number=>v.GetDouble()==0,
           JsonValueKind.Object=>v.EnumerateObject().All(p=>Zero(p.Value)),
           _=>false
        };
        return model.TryGetProperty("cost",out var costs) && costs.ValueKind==JsonValueKind.Array && costs.GetArrayLength()>0 &&
           costs.EnumerateArray().All(c=>c.TryGetProperty("input",out _) && c.TryGetProperty("output",out _) && Zero(c));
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
            "models"=>"model",
            "chat"=>"experimental/generate/text",
            "create"=>"session",
            "info"=>Session(),
            "messages"=>Session()+"/message?limit=50&order=desc"+(Field("cursor")==""?"":"&cursor="+Uri.EscapeDataString(Field("cursor"))),
            "diff"=>Session()+"/diff",
            "permissions"=>Session()+"/permission",
            "permission"=>Session()+"/permission/"+Id("request")+"/reply",
            "model" or "agent" or "prompt" or "interrupt"=>Session()+"/"+action,
            _=>throw new ArgumentException("Unsupported OpenCode operation")
        };
        var write=action is "chat" or "create" or "model" or "agent" or "prompt" or "interrupt" or "permission";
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
        if(action=="diff")return result.GetProperty("data").EnumerateArray().Take(100).Select(m=>new {
            file=m.GetProperty("file").GetString(),status=m.GetProperty("status").GetString(),
            additions=m.GetProperty("additions").GetInt32(),deletions=m.GetProperty("deletions").GetInt32()
        }).ToArray();
        if(action=="models")return result.GetProperty("data").EnumerateArray()
            .Where(m=>m.GetProperty("enabled").GetBoolean()&&(!m.TryGetProperty("type",out var kind)||kind.GetString()=="chat"))
            .Select(m=>new {id=m.GetProperty("id"),providerID=m.GetProperty("providerID"),name=m.TryGetProperty("name",out var n)?n:m.GetProperty("id"),zeroCost=ZeroCost(m)}).ToArray();
        return result;
    }
}
