using System.Runtime.InteropServices;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Ely;

sealed partial class Desktop
{
    // The renderer sends a profile id, never an arbitrary database or file path.
    record ImportProfile(string Id,string Folder,bool Firefox);
    static IEnumerable<ImportProfile> BrowserProfiles(){
        var local=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        var roaming=Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
        foreach(var (name,path) in new[]{
            ("Brave",Path.Combine(local,@"BraveSoftware\Brave-Browser\User Data")),
            ("Chrome",Path.Combine(local,@"Google\Chrome\User Data")),
            ("Edge",Path.Combine(local,@"Microsoft\Edge\User Data")),
            ("Firefox",Path.Combine(roaming,@"Mozilla\Firefox\Profiles"))
        }){
            if(!Directory.Exists(path))continue;
            foreach(var folder in Directory.GetDirectories(path).Order()){
                var profile=Path.GetFileName(folder);
                if(name=="Firefox" ? !File.Exists(Path.Combine(folder,"places.sqlite")) :
                    !Regex.IsMatch(profile,@"^(Default|Profile \d+)$"))continue;
                yield return new(name+" / "+profile,folder,name=="Firefox");
            }
        }
    }

    record ImportVisit(string url,string title,long last,long visits);
    static bool Importable(string url)=>url.Length<=2048 && SiteAddress(url,"tab") &&
        !Regex.IsMatch(url,@"[?&#][^=&]*(token|password|secret|code|session|state)=",RegexOptions.IgnoreCase);

    // Windows ships SQLite. Both queries use a read-only connection and fixed SQL.
    [DllImport("winsqlite3.dll")] static extern int sqlite3_open_v2([MarshalAs(UnmanagedType.LPUTF8Str)]string file,out IntPtr db,int flags,IntPtr vfs);
    [DllImport("winsqlite3.dll")] static extern int sqlite3_prepare_v2(IntPtr db,[MarshalAs(UnmanagedType.LPUTF8Str)]string sql,int length,out IntPtr stmt,IntPtr tail);
    [DllImport("winsqlite3.dll")] static extern int sqlite3_step(IntPtr stmt);
    [DllImport("winsqlite3.dll")] static extern IntPtr sqlite3_column_text(IntPtr stmt,int column);
    [DllImport("winsqlite3.dll")] static extern long sqlite3_column_int64(IntPtr stmt,int column);
    [DllImport("winsqlite3.dll")] static extern int sqlite3_finalize(IntPtr stmt);
    [DllImport("winsqlite3.dll")] static extern int sqlite3_close(IntPtr db);

    static IEnumerable<ImportVisit> ReadPlaces(ImportProfile profile,bool bookmarks){
        var file=Path.Combine(profile.Folder,profile.Firefox?"places.sqlite":"History");
        var query=bookmarks
            ? "SELECT p.url,coalesce(b.title,p.title),0,0 FROM moz_bookmarks b JOIN moz_places p ON p.id=b.fk WHERE b.type=1 ORDER BY b.dateAdded DESC"
            : profile.Firefox
            ? "SELECT url,title,last_visit_date/1000,visit_count FROM moz_places WHERE last_visit_date>0 ORDER BY last_visit_date DESC"
            : "SELECT url,title,last_visit_time/1000-11644473600000,visit_count FROM urls WHERE last_visit_time>0 ORDER BY last_visit_time DESC";
        const string error="Could not read the profile database. Close the source browser and retry.";
        var result=sqlite3_open_v2(file,out var db,1,IntPtr.Zero);
        try{
            if(result!=0)throw new IOException(error);
            if(sqlite3_prepare_v2(db,query,-1,out var stmt,IntPtr.Zero)!=0)throw new IOException(error);
            try{
                while((result=sqlite3_step(stmt))==100){
                    var url=Marshal.PtrToStringUTF8(sqlite3_column_text(stmt,0))??"";
                    if(!Importable(url))continue;
                    var title=Marshal.PtrToStringUTF8(sqlite3_column_text(stmt,1))??"";
                    yield return new(url,title.Length==0?url:title,sqlite3_column_int64(stmt,2),sqlite3_column_int64(stmt,3));
                }
                if(result!=101)throw new IOException(error);
            }finally{sqlite3_finalize(stmt);}
        }finally{if(db!=IntPtr.Zero)sqlite3_close(db);}
    }

    static void ReadBookmarkTree(JsonElement node,Dictionary<string,string> links){
        if(node.ValueKind!=JsonValueKind.Object)return;
        if(node.TryGetProperty("children",out var children)){
            foreach(var child in children.EnumerateArray())ReadBookmarkTree(child,links);
        }else if(Field(node,"url") is {Length:>0} url && Importable(url))
            links.TryAdd(url,Field(node,"name") is {Length:>0} title?title:url);
    }

    static string ReadHomepage(ImportProfile profile){
        if(profile.Firefox){
            var path=Path.Combine(profile.Folder,"prefs.js");
            if(!File.Exists(path))return "";
            foreach(var line in File.ReadLines(path)){
                const string prefix="user_pref(\"browser.startup.homepage\", ";
                if(line.StartsWith(prefix,StringComparison.Ordinal)&&line.EndsWith(");"))
                    return JsonSerializer.Deserialize<string>(line[prefix.Length..^2])?.Split('|')[0]??"";
            }
            return "";
        }
        var file=Path.Combine(profile.Folder,"Preferences");
        if(!File.Exists(file))return "";
        using var prefs=JsonDocument.Parse(File.ReadAllBytes(file));
        return Field(prefs.RootElement,"homepage");
    }

    static string HistoryPath(string root){
        var merged=Path.Combine(root,"merged-history.jsonl");
        return File.Exists(merged)?merged:Path.Combine(root,"history.jsonl");
    }
    static int MergeHistory(string root,ImportProfile source){
        Directory.CreateDirectory(root);
        using var guard=new FileStream(Path.Combine(root,"import.lock"),FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None);
        var files=new Dictionary<string,ImportVisit>();
        var existing=HistoryPath(root);
        if(File.Exists(existing)){
            foreach(var line in File.ReadLines(existing))
                if(JsonSerializer.Deserialize<ImportVisit>(line) is {} row)files[row.url]=row;
        }
        int changed=0;
        foreach(var row in ReadPlaces(source,false)){
            if(files.TryGetValue(row.url,out var previous)&&previous.last>=row.last)continue;
            files[row.url]=row;
            changed++;
        }
        if(changed==0)return 0;
        var temp=Path.Combine(root,"merged-history.tmp");
        File.WriteAllLines(temp,files.Values.OrderByDescending(v=>v.last).Select(v=>JsonSerializer.Serialize(v)));
        File.Move(temp,Path.Combine(root,"merged-history.jsonl"),true);
        return changed;
    }

    Task<object> ImportSelected(JsonElement data)=>Task.Run<object>(()=>{
        var profile=BrowserProfiles().FirstOrDefault(p=>p.Id==Field(data,"profile"))??
            throw new ArgumentException("Select an available browser profile.");
        var bookmarks=new Dictionary<string,string>();
        string homepage="";
        int visits=0;
        if(data.GetProperty("bookmarks").GetBoolean()){
            if(profile.Firefox){
                foreach(var item in ReadPlaces(profile,true))bookmarks.TryAdd(item.url,item.title);
            }else{
                var path=Path.Combine(profile.Folder,"Bookmarks");
                if(File.Exists(path)){
                    using var tree=JsonDocument.Parse(File.ReadAllBytes(path),new JsonDocumentOptions{MaxDepth=256});
                    foreach(var root in tree.RootElement.GetProperty("roots").EnumerateObject())ReadBookmarkTree(root.Value,bookmarks);
                }
            }
        }
        if(data.GetProperty("preferences").GetBoolean()){
            var raw=ReadHomepage(profile);
            if(Importable(raw))homepage=raw;
        }
        if(data.GetProperty("history").GetBoolean())visits=MergeHistory(Path.Combine(home,"BrowserImport"),profile);
        return new{bookmarks=bookmarks.Select(b=>new{url=b.Key,title=b.Value}),homepage,visits};
    });
}
