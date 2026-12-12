$ErrorActionPreference='Stop'

$binary=(Resolve-Path .\portable\E.L.Y.exe).Path
Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class ElyWindow {
    delegate bool Callback(IntPtr h,IntPtr l);
    [DllImport("user32")] static extern bool EnumWindows(Callback cb,IntPtr arg);
    [DllImport("user32")] static extern uint GetWindowThreadProcessId(IntPtr h,out int id);
    [DllImport("user32")] static extern int GetWindowText(IntPtr h,StringBuilder buf,int size);
    [DllImport("user32")] static extern bool PostMessage(IntPtr h,int m,IntPtr w,IntPtr l);
    public static IntPtr Get(int pid){
        IntPtr result=IntPtr.Zero;
        EnumWindows((h,l)=>{
            int id;
            GetWindowThreadProcessId(h,out id);
            if(id==pid){
                var b=new StringBuilder(96);
                GetWindowText(h,b,96);
                if(b.ToString().StartsWith("E.L.Y")){result=h;return false;}
            }
            return true;
        },IntPtr.Zero);
        return result;
    }
    public static string Title(IntPtr h){var b=new StringBuilder(96);GetWindowText(h,b,96);return b.ToString();}
    public static void Close(IntPtr h){PostMessage(h,16,IntPtr.Zero,IntPtr.Zero);}
}
"@
$app=Start-Process -FilePath $binary -ArgumentList "--exit-on-close" -WindowStyle Hidden -PassThru
if($app.Path -ne $binary){throw "Unexpected test executable"}
try{
    $connected=$false
    for($n=0;$n -lt 40;$n++){
        Start-Sleep -Milliseconds 750
        $app.Refresh()
        if($app.HasExited){throw "Release process exited $($app.ExitCode)"}
        $window=[ElyWindow]::Get($app.Id)
        if($window -eq [IntPtr]::Zero){continue}
        $title=[ElyWindow]::Title($window)
        $connected=$title.EndsWith("Connected")
        if($connected){break}
    }
    if(!$connected){throw 'Connected status not detected in released app'}
    Start-Sleep -Seconds 5
    $app.Refresh()
    [pscustomobject]@{Connected=$connected;Responding=$app.Responding;Window=$title;HostMemoryMB=[math]::Round($app.WorkingSet64/1MB,1)}
}finally{
    if(!$app.HasExited){[ElyWindow]::Close($window);$null=$app.WaitForExit(8000)}
}

