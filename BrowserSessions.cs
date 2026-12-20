using System.Text.Json;

namespace Ely;

sealed partial class Desktop
{
    // One journal per process mode. Only trusted browser chrome can post snapshots.
    sealed record Journal(bool Clean, JsonElement[] Windows);
    readonly Dictionary<Form,JsonElement> sessionWindows = new();
    readonly Dictionary<string,JsonElement> restoring = new();
    readonly List<JsonElement> closedWindows = new();
    Journal? previous;
    bool sessionStarted, sessionEnded, savedWork;
    string SessionPath => Path.Combine(home, browserOnly ? "browser-session.json" : "embedded-session.json");

    object BrowserSession(Form window, string key, JsonElement data)
    {
        if(privateMode||appMode)return new{available=false,startup=false};
        var op = Field(data,"action");
        var first = !sessionStarted;
        if(first){
            if(File.Exists(SessionPath)){
                try { previous = JsonSerializer.Deserialize<Journal>(File.ReadAllBytes(SessionPath)); }
                catch(JsonException) { previous = null; }
            }
            sessionStarted = true;
        }
        if(op=="dismiss")savedWork=true;
        if(op=="reopenWindow" && closedWindows.Count>0){
            var state=closedWindows[0];
            closedWindows.RemoveAt(0);
            OpenBrowserWindow(StartUrl,state);
        }
        if(op=="save"){
            sessionWindows[window] = data.GetProperty("state").Clone();
            SaveSession(false);
            return true;
        }
        if(op=="restore" && previous?.Windows is {Length:>0} windows){
            previous = null;
            foreach(var state in windows.Skip(1)) OpenBrowserWindow(StartUrl,state);
            return new { state=windows[0] };
        }
        if(op=="init" && restoring.Remove(key,out var pending)) return new {state=pending};
        return new { closed=closedWindows.Count, available=previous?.Windows is {Length:>0}, crashed=first && previous?.Clean==false,
            startup=first, external=pages.TryGetValue(key,out var page) && page.Source is Uri uri && uri.AbsoluteUri!=StartUrl };
    }

    void SaveSession(bool clean)
    {
        if(sessionEnded || !sessionStarted)return;
        var windows=sessionWindows.OrderByDescending(pair=>pair.Key==this).Select(pair=>pair.Value).ToArray();
        if(windows.Length==0)return;
        // A fresh start page must not erase an unclaimed session during launch.
        if(windows.All(w=>!w.GetProperty("useful").GetBoolean())){
            if(!savedWork && previous?.Windows is {Length:>0})return;
            windows=[];
        }else savedWork=true;
        File.WriteAllBytes(SessionPath+".tmp",JsonSerializer.SerializeToUtf8Bytes(new Journal(clean,windows)));
        File.Move(SessionPath+".tmp",SessionPath,true);
    }

    void CloseSessionWindow(Form window)
    {
        if(sessionEnded)return;
        var last=window==this || (browserOnly && shells.Count==1 && opening==0);
        if(!last && sessionWindows.Remove(window,out var closed) &&
            closed.GetProperty("useful").GetBoolean() && floating.ContainsValue(window)){
            closedWindows.Insert(0,closed);
            if(closedWindows.Count>10)closedWindows.RemoveAt(10);
        }
        try {
            SaveSession(last);
        } catch(Exception e){ System.Diagnostics.Debug.WriteLine(e); }
        finally {sessionEnded=last;}
    }
}
