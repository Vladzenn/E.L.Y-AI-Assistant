using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Text.Json;

namespace Ely;
sealed partial class Desktop
{
    readonly HashSet<Form> messengerWindows=new();
    static bool MessengerSite(string url)=>FacebookPage(url) ||
        (Uri.TryCreate(url,UriKind.Absolute,out var u) && u.Scheme=="https" &&
         u.UserInfo=="" && u.IsDefaultPort &&
         (u.Host=="messenger.com" || u.Host.EndsWith(".messenger.com",StringComparison.Ordinal)));

    static bool CanAskForCallMedia(string page,string requester,CoreWebView2PermissionKind kind)=>
        kind is CoreWebView2PermissionKind.Camera or CoreWebView2PermissionKind.Microphone &&
        (page=="about:blank" || MessengerSite(page)) && MessengerSite(requester);

    sealed record CallPreferences(string microphone="ask",string camera="ask",bool background=false);
    string CallsPath=>Path.Combine(home,"messenger-calls.json");
    CallPreferences? savedCalls;
    CallPreferences CallOptions=>savedCalls??=ReadCalls();
    CallPreferences ReadCalls(){
        try{return JsonSerializer.Deserialize<CallPreferences>(File.ReadAllText(CallsPath))??new();}
        catch(Exception e) when(e is IOException or JsonException or UnauthorizedAccessException){return new();}
    }
    async Task<object> SetCallOptions(JsonElement data){
        var next=data.Deserialize<CallPreferences>()??throw new ArgumentException();
        if(next.microphone is not ("ask" or "allow" or "block") || next.camera is not ("ask" or "allow" or "block"))
            throw new ArgumentException("Invalid device permission");
        File.WriteAllText(CallsPath,JsonSerializer.Serialize(next));
        savedCalls=next;
        await UpdateMessenger();
        return CallOptions;
    }
    static bool CallHost(string url)=>MessengerSite(url) && new Uri(url).IdnHost is
        "www.facebook.com" or "facebook.com" or "www.messenger.com" or "messenger.com";
    CoreWebView2PermissionState CallPermission(bool visible,string page,string requester,CoreWebView2PermissionKind kind){
        if(!visible || !CanAskForCallMedia(page,requester,kind))return CoreWebView2PermissionState.Deny;
        var choice=kind==CoreWebView2PermissionKind.Camera?CallOptions.camera:CallOptions.microphone;
        if(choice=="block")return CoreWebView2PermissionState.Deny;
        if(choice=="allow" && CallHost(requester) && CallHost(page)){
            var uri=new Uri(page);
            if(uri.AbsolutePath.StartsWith("/messages/",StringComparison.OrdinalIgnoreCase) ||
               uri.AbsolutePath.Equals("/messages",StringComparison.OrdinalIgnoreCase) ||
               uri.AbsolutePath.StartsWith("/videocall",StringComparison.OrdinalIgnoreCase) ||
               uri.AbsolutePath.StartsWith("/calls/",StringComparison.OrdinalIgnoreCase) ||
               uri.IdnHost.EndsWith("messenger.com",StringComparison.Ordinal))
                return CoreWebView2PermissionState.Allow;
        }
        return CoreWebView2PermissionState.Default;
    }
    Form CreateMessengerWindow(){
        var win=new CallFrame{Text="Messenger",Icon=Icon,Width=640,Height=510,
            MinimumSize=new Size(340,260),StartPosition=FormStartPosition.Manual,
            BackColor=Color.FromArgb(10,18,27)};
        var area=Screen.FromControl(this).WorkingArea;
        win.Location=new Point(Math.Clamp(Left+18,area.Left,Math.Max(area.Left,area.Right-win.Width)),
                               Math.Clamp(Top+85,area.Top,Math.Max(area.Top,area.Bottom-win.Height)));
        int dark=1,edge=0x695332;
        DwmSetWindowAttribute(win.Handle,20,ref dark,4);
        DwmSetWindowAttribute(win.Handle,34,ref edge,4);
        var header=new Panel{Dock=DockStyle.Top,Height=40*win.DeviceDpi/96,BackColor=Color.FromArgb(13,26,37)};
        var label=new Label{Dock=DockStyle.Fill,Padding=new Padding(12,0,0,0),AutoEllipsis=true,
            ForeColor=Color.FromArgb(149,227,246),TextAlign=ContentAlignment.MiddleLeft,Text="Messenger"};
        win.TextChanged+=(_,_)=>label.Text=win.Text;
        header.Controls.Add(label);
        void Expand()=>win.WindowState=win.WindowState==FormWindowState.Maximized?FormWindowState.Normal:FormWindowState.Maximized;
        label.MouseDown+=(_,e)=>{
            if(e.Button!=MouseButtons.Left)return;
            if(e.Clicks==2){Expand();return;}
            var pos=Cursor.Position;
            ReleaseCapture();
            SendMessage(win.Handle,0xA1,2,(IntPtr)((pos.X&65535)|(pos.Y<<16)));
        };
        Button Tool(string glyph,string name,Action click){
            var b=new Button{Text=glyph,AccessibleName=name,Dock=DockStyle.Right,Width=header.Height+4,
                ForeColor=Color.White,FlatStyle=FlatStyle.Flat,Font=new Font("Segoe Fluent Icons",11)};
            b.FlatAppearance.BorderSize=0;
            b.FlatAppearance.MouseOverBackColor=name=="Close"?Color.Firebrick:Color.FromArgb(37,65,80);
            b.Click+=(_,_)=>click();
            header.Controls.Add(b);
            return b;
        }
        Tool("\uE921","Minimize",()=>win.WindowState=FormWindowState.Minimized);
        var expand=Tool("\uE922","Expand or restore",Expand);
        win.Resize+=(_,_)=>expand.Text=win.WindowState==FormWindowState.Maximized?"\uE923":"\uE922";
        Tool("\uE8BB","Close",win.Close);
        win.Controls.Add(header);
        return win;
    }
    bool callFloating;
    Form? callWindow;
    WebView2? callView;
    void FloatCall(){
        if(callWindow is not {IsDisposed:false} win || callView is not {IsDisposed:false} child)return;
        if(child.Parent!=win){
            win.Controls.Add(child);
            child.Dock=DockStyle.Fill;
            child.BringToFront();
        }
        callFloating=true;
        if(!win.Visible)win.Show();
        Emit(new{messengerCall=true,floating=true});
    }
    void DockCall(JsonElement data){
        if(callView is not {IsDisposed:false} child || callWindow is not {IsDisposed:false} win)return;
        int Px(string key)=>data.GetProperty(key).GetInt32();
        var bounds=Rectangle.Intersect(ClientRectangle,new Rectangle(Px("x"),Px("y"),Px("w"),Px("h")));
        if(messengerBounds.IsEmpty || bounds.Width<100 || bounds.Height<80){FloatCall();return;}
        if(callFloating)return;
        if(child.Parent!=this){
            child.Dock=DockStyle.None;
            Controls.Add(child);
            win.Hide();
        }
        child.Bounds=bounds;
        child.Visible=true;
        child.BringToFront();
    }

    void ConfigureMessengerView(WebView2 view,bool popup){
        var core=view.CoreWebView2;
        core.Settings.IsWebMessageEnabled=false;
        core.Settings.AreHostObjectsAllowed=false;
        core.Settings.AreDevToolsEnabled=false;
        core.NavigationStarting+=(_,e)=>{
            if(!(popup ? e.Uri=="about:blank" || MessengerSite(e.Uri) : FacebookPage(e.Uri)))e.Cancel=true;
        };
        core.PermissionRequested+=(_,e)=>{
            e.SavesInProfile=false;
            e.State=CallPermission(view.Visible,core.Source,e.Uri,e.PermissionKind);
        };
        core.NewWindowRequested+=async (_,e)=>{
            e.Handled=true;
            if(!view.Visible || !e.IsUserInitiated || !MessengerSite(core.Source) ||
                !(e.Uri=="about:blank" || MessengerSite(e.Uri)))return;
            var pending=e.GetDeferral();
            Form? window=null;
            try{
                window=CreateMessengerWindow();
                var child=new WebView2{Dock=DockStyle.Fill,DefaultBackgroundColor=Color.Black,AllowExternalDrop=false};
                window.Controls.Add(child);
                child.BringToFront();
                await child.EnsureCoreWebView2Async(core.Environment);
                if(IsDisposed || view.IsDisposed){window.Dispose();return;}
                ConfigureMessengerView(child,true);
                var site=child.CoreWebView2;
                site.WindowCloseRequested+=(_,_)=>{
                    if(!window.IsDisposed)window.BeginInvoke(new Action(window.Close));
                };
                site.SourceChanged+=(_,_)=>{
                    if(!window.IsDisposed && MessengerSite(site.Source))
                        window.Text="Messenger - "+new Uri(site.Source).IdnHost;
                };
                window.Disposed+=(_,_)=>{
                    if(callWindow==window){
                        callWindow=null;callView=null;callFloating=false;
                        if(!child.IsDisposed)child.Dispose();
                        Emit(new{messengerCall=false});
                    }
                    if(messengerWindows.Remove(window) && !exiting && !IsDisposed && !Disposing && messengerBounds.IsEmpty)
                        _=UpdateMessenger();
                };
                e.NewWindow=site;
                messengerWindows.Add(window);
                if(!popup && callWindow==null && !messengerBounds.IsEmpty){
                    callWindow=window;callView=child;callFloating=false;
                    Emit(new{messengerCall=true});
                    _=EnsureCallVisible(window);
                }else window.Show();
            }catch(Exception ex){
                window?.Dispose();
                System.Diagnostics.Debug.WriteLine(ex);
            }finally{pending.Complete();}
        };
    }

    async Task EnsureCallVisible(Form window){
        await Task.Delay(750);
        if(callWindow==window && callView?.Parent==window && !window.IsDisposed && !IsDisposed)FloatCall();
    }
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern bool ReleaseCapture();
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern IntPtr SendMessage(IntPtr window,int message,IntPtr wParam,IntPtr lParam);
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern int GetSystemMetricsForDpi(int index,int dpi);
    struct FrameRect { public int Left,Top,Right,Bottom; }

    // Keep WS_THICKFRAME and the system resize loop, with call controls in the caption space.
    sealed class CallFrame:Form{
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
            base.WndProc(ref m);
        }
    }
}
