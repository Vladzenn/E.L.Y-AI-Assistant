using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;

namespace Ely;
sealed partial class Desktop {
    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    delegate IntPtr CreateFilter();
    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    delegate int BlockRequest(IntPtr engine,[MarshalAs(UnmanagedType.LPUTF8Str)] string url,
        [MarshalAs(UnmanagedType.LPUTF8Str)] string source,[MarshalAs(UnmanagedType.LPUTF8Str)] string kind,
        [MarshalAs(UnmanagedType.LPUTF8Str)] string method);
    IntPtr filterEngine;
    BlockRequest? blockRequest;
    bool blockAds=true,filterLoaded;
    void LoadFilter(){
        if(filterLoaded)return;
        filterLoaded=true;
        blockAds=Option("ads");
        try{
            using var binary=typeof(Desktop).Assembly.GetManifestResourceStream("ely_filter.dll")!;
            var hash=Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(binary));
            binary.Position=0;
            var dir=Path.Combine(home,"BrowserFilters");
            Directory.CreateDirectory(dir);
            var file=Path.Combine(dir,hash+".dll");
            if(!File.Exists(file)){
                var temp=file+"."+Guid.NewGuid()+".tmp";
                using(var output=File.Create(temp))binary.CopyTo(output);
                try{File.Move(temp,file);}catch(IOException)when(File.Exists(file)){File.Delete(temp);}
            }
            using var verify=File.OpenRead(file);
            if(Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(verify))!=hash)return;
            var lib=NativeLibrary.Load(file);
            blockRequest=Marshal.GetDelegateForFunctionPointer<BlockRequest>(NativeLibrary.GetExport(lib,"block_request"));
            filterEngine=Marshal.GetDelegateForFunctionPointer<CreateFilter>(NativeLibrary.GetExport(lib,"create_filter"))();
        }catch(Exception e){System.Diagnostics.Debug.WriteLine(e);}
    }
    void FilterPage(CoreWebView2 core,CoreWebView2Environment env){
        LoadFilter();
        core.AddWebResourceRequestedFilter("https://*",CoreWebView2WebResourceContext.All,CoreWebView2WebResourceRequestSourceKinds.All);
        core.AddWebResourceRequestedFilter("http://*",CoreWebView2WebResourceContext.All,CoreWebView2WebResourceRequestSourceKinds.All);
        core.WebResourceRequested+=(_,e)=>{
            if(!blockAds||e.Response!=null)return;
            var url=e.Request.Uri;
            if(url.StartsWith(StartUrl,StringComparison.Ordinal))return;
            var kind=e.ResourceContext switch{
                CoreWebView2WebResourceContext.XmlHttpRequest or CoreWebView2WebResourceContext.Fetch=>"xmlhttprequest",
                CoreWebView2WebResourceContext.Document=>e.Request.Headers.Contains("Sec-Fetch-Dest")&&e.Request.Headers.GetHeader("Sec-Fetch-Dest")=="iframe"?"subdocument":"document",
                _=>e.ResourceContext.ToString().ToLowerInvariant()
            };
            if(kind=="document")return;
            bool blocked=false;
            if(filterEngine!=IntPtr.Zero)blocked=blockRequest!(filterEngine,url,core.Source??"",kind,e.Request.Method)!=0;
            else if(Uri.TryCreate(url,UriKind.Absolute,out var uri)){
                var host=uri.Host;
                while(host.Length>0){
                    if(BlockedHosts.Contains(host)){blocked=true;break;}
                    var dot=host.IndexOf('.');
                    if(dot<0)break;
                    host=host[(dot+1)..];
                }
            }
            if(blocked)e.Response=env.CreateWebResourceResponse(null,403,"Blocked","");
        };
    }
}
