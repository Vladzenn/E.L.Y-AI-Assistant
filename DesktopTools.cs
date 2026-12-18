using System.Diagnostics;
using System.IO.Compression;
using System.Text;
using Microsoft.VisualBasic.FileIO;
namespace Ely;
sealed partial class Desktop
{
    static async Task<string> NewWorktree(string cwd)
    {
        if (!Path.IsPathFullyQualified(cwd) || !Directory.Exists(cwd)) throw new IOException("Choose a local Git project first.");
        var git = new [] { Environment.SpecialFolder.ProgramFiles, Environment.SpecialFolder.LocalApplicationData }
            .Select(folder => Path.Combine(Environment.GetFolderPath(folder), folder == Environment.SpecialFolder.ProgramFiles ? "Git" : @"Programs\Git", "cmd", "git.exe"))
            .Concat((Environment.GetEnvironmentVariable("PATH")??"").Split(';').Where(Path.IsPathFullyQualified).Select(dir=>Path.Combine(dir,"git.exe")))
            .FirstOrDefault(File.Exists) ?? throw new IOException("Git for Windows was not found.");
        async Task<string> RunGit(params string[] arguments)
        {
            var info = new ProcessStartInfo(git) { WorkingDirectory=cwd, UseShellExecute=false, CreateNoWindow=true, RedirectStandardError=true, RedirectStandardOutput=true };
            info.Environment["GIT_TERMINAL_PROMPT"]="0";
            foreach(var arg in arguments) info.ArgumentList.Add(arg);
            using var process = Process.Start(info) ?? throw new IOException("Cannot start Git.");
            var err=process.StandardError.ReadToEndAsync();
            var output=process.StandardOutput.ReadToEndAsync();
            using var timer=new CancellationTokenSource(TimeSpan.FromSeconds(60));
            try { await process.WaitForExitAsync(timer.Token); }
            catch(OperationCanceledException) { process.Kill(true); throw new IOException("Git timed out. Check git worktree list before retrying."); }
            if(process.ExitCode!=0) throw new IOException(await err);
            return (await output).Trim();
        }
        var root = Path.GetFullPath(await RunGit("rev-parse","--show-toplevel"));
        var branch = "ely-" + Guid.NewGuid().ToString("N")[..10];
        var path = root + "-" + branch;
        await RunGit("-c","core.hooksPath=NUL","worktree","add","-b",branch,path,"HEAD");
        return path;
    }

    static object PreviewTable(string file)
    {
        var info = new FileInfo(file);
        if (!info.Exists || info.Length > 64*1024*1024) throw new IOException("Choose a file under 64 MB.");
        if (info.Extension.Equals(".zip",StringComparison.OrdinalIgnoreCase))
        {
            using var zip = ZipFile.OpenRead(file);
            return new { name=info.Name, rows=zip.Entries.Take(500).Select(e=>new[]{e.FullName,e.Length.ToString("N0")}).Prepend(new[]{"Path","Bytes"}).ToArray(), truncated=zip.Entries.Count>500 };
        }
        if (!info.Extension.Equals(".csv",StringComparison.OrdinalIgnoreCase) || info.Length>4*1024*1024) throw new IOException("Choose a CSV under 4 MB.");
        using var parser = new TextFieldParser(file,Encoding.UTF8,true) { HasFieldsEnclosedInQuotes=true, TrimWhiteSpace=false };
        parser.SetDelimiters(",");
        List<string[]> rows=new();
        int cells=0;
        while(!parser.EndOfData && rows.Count<500 && cells<12000){
            var row=parser.ReadFields()??[];
            if(row.Length>256) throw new IOException("CSV exceeds 256 columns.");
            cells+=row.Length; rows.Add(row);
        }
        return new { name=info.Name,rows,truncated=!parser.EndOfData,source=File.ReadAllText(file) };
    }
}
