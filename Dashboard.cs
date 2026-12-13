using System.Runtime.InteropServices;
using System.Text.Json;
using System.Text;

namespace Ely;

sealed partial class Desktop
{
    [DllImport("kernel32.dll")] static extern bool GetSystemTimes(out long idle, out long kernel, out long user);
    [DllImport("kernel32.dll")] static extern bool GlobalMemoryStatusEx([In, Out] ulong[] memory);
    [DllImport("pdh.dll")] static extern uint PdhOpenQueryW(nint source, nint user, out nint query);
    [DllImport("pdh.dll",CharSet=CharSet.Unicode,ExactSpelling=true)] static extern uint PdhAddEnglishCounterW(nint query, string path, nint user, out nint counter);
    [DllImport("pdh.dll")] static extern uint PdhCollectQueryData(nint query);
    [DllImport("pdh.dll")] static extern uint PdhGetFormattedCounterArrayW(nint counter,uint format,ref uint size,out uint count,nint buffer);
    [DllImport("pdh.dll")] static extern uint PdhCloseQuery(nint query);

    long priorIdle, priorTotal;
    nint gpuQuery,gpuCounter;
    readonly object monitorGate = new();
    double? Gpu()
    {
        if (gpuQuery == 0 && PdhOpenQueryW(0,0,out gpuQuery)==0)
            PdhAddEnglishCounterW(gpuQuery,@"\GPU Engine(*)\Utilization Percentage",0,out gpuCounter);
        if(gpuCounter==0 || PdhCollectQueryData(gpuQuery)!=0) return null;
        uint size=0;
        PdhGetFormattedCounterArrayW(gpuCounter,512,ref size,out _,0);
        if(size==0 || size>16000000) return null;
        var buffer=Marshal.AllocHGlobal((int)size);
        try {
            if(PdhGetFormattedCounterArrayW(gpuCounter,512,ref size,out var count,buffer)!=0)return null;
            var engines=new Dictionary<string,double>();
            // x64 PDH_FMT_COUNTERVALUE_ITEM_W contains a name pointer and an aligned value.
            for(int i=0;i<count;i++){
                var item=buffer+i*24;
                if(Marshal.ReadInt32(item,8)>1)continue;
                var name=Marshal.PtrToStringUni(Marshal.ReadIntPtr(item))??"";
                var start=name.IndexOf("luid_",StringComparison.Ordinal);
                if(start<0)continue;
                var engine=name[start..];
                engines[engine]=engines.GetValueOrDefault(engine)+BitConverter.Int64BitsToDouble(Marshal.ReadInt64(item,16));
            }
            return engines.Count==0?null:Math.Clamp(Math.Round(engines.Values.Max()),0,100);
        } finally {Marshal.FreeHGlobal(buffer);}
    }

    object Sample(bool disks)
    {
        lock(monitorGate){
            GetSystemTimes(out var idle,out var kernel,out var user);
            long total=kernel+user;
            double? cpu=priorTotal==0 || total<=priorTotal?null:Math.Clamp(Math.Round(100-100d*(idle-priorIdle)/(total-priorTotal)),0,100);
            priorIdle=idle;
            priorTotal=total;
            ulong[] memory=new ulong[8];
            memory[0]=64;
            double? ram=GlobalMemoryStatusEx(memory)?memory[0]>>32:null;
            var drives=new List<object>();
            if(disks)foreach(var disk in DriveInfo.GetDrives()){
                try{if(disk.DriveType==DriveType.Fixed && disk.IsReady)
                    drives.Add(new{name=disk.Name[..2],free=disk.AvailableFreeSpace,total=disk.TotalSize});}
                catch(IOException){} catch(UnauthorizedAccessException){}
            }
            return new{cpu,ram,gpu=Gpu(),drives=disks?drives:null};
        }
    }

    string Vault=>File.ReadAllText(Path.Combine(home,"notebook.txt")).Trim();
    readonly object vaultGate=new();
    static bool IsNote(string file)=>Path.GetExtension(file).ToLowerInvariant() is ".md" or ".canvas";
    object Notebook(JsonElement data)
    {
        lock(vaultGate){
            var root=Path.TrimEndingDirectorySeparator(Path.GetFullPath(Vault));
            if(!Directory.Exists(root))throw new DirectoryNotFoundException("Connect the notebook drive.");
            if(!data.TryGetProperty("file",out var file)){
                var opts=new EnumerationOptions{RecurseSubdirectories=true,AttributesToSkip=FileAttributes.ReparsePoint|FileAttributes.Hidden,IgnoreInaccessible=true};
                return new{title=Path.GetFileName(root),files=Directory.EnumerateFiles(root,"*",opts).Where(p=>IsNote(p))
                    .Select(p=>Path.GetRelativePath(root,p)).Where(p=>!p.StartsWith('.') && !p.Contains(@"\.")).Order().ToArray()};
            }
            var relative=file.GetString()??"";
            if(relative.Contains(':')||Path.IsPathRooted(relative)||!IsNote(relative))throw new IOException("Invalid note.");
            string path=root;
            foreach(string part in relative.Split('/','\\')){
                if(string.IsNullOrWhiteSpace(part)||part.StartsWith('.')||part.EndsWith('.')||part.Trim()!=part)throw new IOException("Invalid note path.");
                path=Path.Combine(path,part);
                if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)throw new IOException("Linked paths are unsupported.");
            }
            if(new FileInfo(path).Length>4*1024*1024)throw new IOException("Note exceeds 4 MB.");
            var bytes=File.ReadAllBytes(path);
            string Hash(byte[] b)=>Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(b));
            var hash=Hash(bytes);
            var utf=new UTF8Encoding(false,true);
            bool bom=bytes.AsSpan().StartsWith(Encoding.UTF8.Preamble);
            string text=utf.GetString(bytes,bom?3:0,bytes.Length-(bom?3:0));
            if(data.TryGetProperty("text",out var update)){
                if(hash!=data.GetProperty("hash").GetString())throw new IOException("Changed on disk. Copy your edits and reopen the note.");
                var next=update.GetString()!.ReplaceLineEndings(text.Contains("\r\n")?"\r\n":"\n");
                if(utf.GetByteCount(next)>4*1024*1024-3)throw new IOException("Note exceeds 4 MB.");
                if(path.EndsWith(".canvas",StringComparison.OrdinalIgnoreCase)){
                    using var canvas=JsonDocument.Parse(next);
                    if(canvas.RootElement.ValueKind!=JsonValueKind.Object)throw new IOException("Invalid canvas.");
                }
                string tmp=path+"."+Guid.NewGuid()+".tmp";
                var backup=Directory.CreateDirectory(Path.Combine(home,"Notebook backups"));
                File.WriteAllBytes(Path.Combine(backup.FullName,hash+Path.GetExtension(path)),bytes);
                try {
                    File.WriteAllText(tmp,next,new UTF8Encoding(bom,true));
                    if(Hash(File.ReadAllBytes(path))!=hash)throw new IOException("External edits detected. Save cancelled.");
                    File.Replace(tmp,path,null);
                } finally {if(File.Exists(tmp))File.Delete(tmp);}
                return new{hash=Hash(File.ReadAllBytes(path))};
            }
            return new{text,hash};
        }
    }

    record Alarm(string id,string title,long time,string repeat);
    string AlarmFile=>Path.Combine(home,"reminders.json");
    readonly System.Windows.Forms.Timer bell=new(){Interval=5000};
    List<Alarm> reminders=new();
    void SaveReminders(){
        File.WriteAllText(AlarmFile+".tmp",JsonSerializer.Serialize(reminders));
        File.Move(AlarmFile+".tmp",AlarmFile,true);
    }
    void StartBell(){
        if(testInstance)return;
        if(File.Exists(AlarmFile)){
            try{reminders=JsonSerializer.Deserialize<List<Alarm>>(File.ReadAllText(AlarmFile))??new();}
            catch(JsonException){return;}
        }
        bell.Tick+=(_,_)=>{
            var now=DateTimeOffset.Now;
            var due=reminders.Where(a=>a.time<=now.ToUnixTimeMilliseconds()).ToList();
            if(due.Count==0)return;
            foreach(var a in due){
                reminders.Remove(a);
                if(a.repeat is "Daily" or "Weekly"){
                    var next=DateTimeOffset.FromUnixTimeMilliseconds(a.time).LocalDateTime;
                    do {next=next.AddDays(a.repeat=="Weekly"?7:1);}while(next<=now.LocalDateTime);
                    reminders.Add(a with{time=new DateTimeOffset(next).ToUnixTimeMilliseconds()});
                }
            }
            try{SaveReminders();}catch(IOException){}
            System.Media.SystemSounds.Exclamation.Play();
            tray.ShowBalloonTip(10000,"E.L.Y",string.Join(" • ",due.Select(a=>a.title)),ToolTipIcon.Info);
            Emit(new{alarm=due,reminders});
        };
        bell.Start();
    }
}
