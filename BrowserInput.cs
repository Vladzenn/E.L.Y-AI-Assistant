using System.Text.Json;
using Microsoft.Web.WebView2.WinForms;

namespace Ely;

sealed partial class Desktop {
    // This page channel accepts UI hints only. It has no desktop command dispatcher.
    async Task HookSiteInput(WebView2 view,string key){
        var core=view.CoreWebView2;
        core.Settings.IsWebMessageEnabled=true;
        var lastRequest=0L;
        ContextMenuStrip? picker=null;
        void Dismiss(){picker?.Close();picker?.Dispose();picker=null;}
        core.NavigationStarting+=(_,_)=>Dismiss();
        view.VisibleChanged+=(_,_)=>{if(!view.Visible)Dismiss();};
        view.Disposed+=(_,_)=>{Dismiss();middleClicks.Remove(view);};
        core.WebMessageReceived+=(_,e)=>{
            if(view.IsDisposed||!view.Visible||e.Source!=core.Source)return;
            try{
                string msg=e.TryGetWebMessageAsString();
                if(msg.StartsWith("ely-middle:",StringComparison.Ordinal) && msg.Length<8192){
                    middleClicks[view]=(msg[11..],Environment.TickCount64);
                    return;
                }
                if(msg!="ely-login" || !browserOnly || privateMode || !view.ContainsFocus ||
                    !Option("login-suggestions") || !File.Exists(VaultPath))return;
                var origin=LoginOrigin(core.Source);
                if(origin=="" || Environment.TickCount64-lastRequest<250)return;
                lastRequest=Environment.TickCount64;
                _=OfferLogin();
                async Task OfferLogin(){
                    try{
                        var field=await core.ExecuteScriptAsync("""
                            (()=>{
                              const input=document.activeElement;
                              if(!(input instanceof HTMLInputElement)||input.disabled||input.readOnly||!document.hasFocus())return null;
                              const box=input.getBoundingClientRect();
                              if(box.width<12||box.height<8||box.bottom<0||box.top>=innerHeight)return null;
                              return [Math.round(box.left*devicePixelRatio),Math.round(box.bottom*devicePixelRatio)];
                            })()
                            """);
                        if(view.IsDisposed || !view.Visible || !view.ContainsFocus || LoginOrigin(core.Source)!=origin)return;
                        var xy=JsonSerializer.Deserialize<int[]>(field);
                        if(xy?.Length!=2)return;
                        var accounts=ReadLogins().Where(x=>x.Origin==origin).Select(x=>(x.Id,x.Username)).ToList();
                        if(accounts.Count==0)return;
                        Dismiss();
                        var menu=picker=new ContextMenuStrip{ShowImageMargin=false,BackColor=Color.FromArgb(29,34,42),
                            ForeColor=Color.White,Font=new Font("Segoe UI",10),AutoClose=true};
                        menu.Items.Add(origin).Enabled=false;
                        foreach(var account in accounts){
                            var item=menu.Items.Add((account.Username.Length==0?"Saved login":account.Username.Replace("&","&&"))+"    \u2022\u2022\u2022\u2022\u2022\u2022");
                            item.Click+=async (_,_)=>{
                                try{
                                    if(view.IsDisposed||!view.Visible||LoginOrigin(core.Source)!=origin || !Option("login-suggestions"))return;
                                    var row=ReadLogins().FirstOrDefault(x=>x.Id==account.Id && x.Origin==origin);
                                    if(row==null)return;
                                    view.Focus();
                                    await core.ExecuteScriptAsync($$"""
                                        (()=>{
                                          if(location.origin!=={{JsonSerializer.Serialize(origin)}} || window!==top)return;
                                          const field=document.activeElement;
                                          if(!(field instanceof HTMLInputElement))return;
                                          const form=field.form;
                                          if(form && new URL(form.action,location.href).protocol!=='https:')return;
                                          const fields=[...(form?.elements || document.querySelectorAll('input'))].filter(x=>
                                            x instanceof HTMLInputElement && !x.disabled && !x.readOnly && x.getClientRects().length);
                                          if(!fields.includes(field))return;
                                          const user=x=>['email','text','tel'].includes(x.type);
                                          const pass=x=>x.type==='password' && x.autocomplete!=='new-password';
                                          if(!user(field)&&!pass(field))return;
                                          const secret=pass(field)?field:fields.find(pass);
                                          const name=user(field)?field:fields.slice(0,fields.indexOf(field)).reverse().find(user);
                                          const set=(el,value)=>{
                                            if(!el || !el.isConnected)return;
                                            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,value);
                                            el.dispatchEvent(new Event('input',{bubbles:true}));
                                            el.dispatchEvent(new Event('change',{bubbles:true}));
                                          };
                                          set(name,{{JsonSerializer.Serialize(row.Username)}});
                                          if(secret && pass(secret))set(secret,{{JsonSerializer.Serialize(row.Password)}});
                                        })()
                                        """);
                                }catch(Exception){if(!view.IsDisposed)TabEvent(key,new{browserStatus=new{key,problem="Could not fill this sign-in form."}});}
                            };
                        }
                        menu.Items.Add(new ToolStripSeparator());
                        menu.Items.Add("Manage passwords...",null,(_,_)=>TabEvent(key,new{browserStatus=new{key,managePasswords=true}}));
                        menu.Show(view,new Point(Math.Clamp(xy[0],0,Math.Max(0,view.Width-220)),Math.Clamp(xy[1],0,view.Height)));
                    }catch(Exception){/* A navigation may have removed the focused field. */}
                }
            }catch(ArgumentException){}catch(InvalidOperationException){}catch(System.Runtime.InteropServices.COMException){}
        };
        await core.AddScriptToExecuteOnDocumentCreatedAsync("""
            (()=>{
              if(window!==top || !/^https?:$/.test(location.protocol) || !window.chrome?.webview)return;
              const signal=window.chrome.webview.postMessage.bind(window.chrome.webview);
              document.addEventListener('mousedown',e=>{
                if(!e.isTrusted || !(e.button===1 || e.button===0&&e.ctrlKey))return;
                const a=e.target.closest?.('a[href]');
                if(a)signal('ely-middle:'+a.href);
              },true);
              const login=e=>{
                const f=e.target;
                if(!e.isTrusted || location.protocol!=='https:' || !(f instanceof HTMLInputElement) ||
                   f.autocomplete==='new-password' || f.readOnly || f.disabled)return;
                if(f.type==='password'||(['email','tel','text'].includes(f.type) &&
                   (f.autocomplete==='username'||f.type==='email'||(f.form||document).querySelector('input[type=password]'))))
                  signal('ely-login');
              };
              document.addEventListener('focusin',login,true);
              document.addEventListener('click',login,true);
            })()
            """);
    }
    readonly Dictionary<WebView2,(string url,long time)> middleClicks=new();
}
