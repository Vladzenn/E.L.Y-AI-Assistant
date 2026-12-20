using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.VisualBasic.FileIO;
using Windows.Security.Credentials.UI;

namespace Ely;
sealed partial class Desktop {
    sealed record Login(string Id,string Origin,string Username,string Password);
    string VaultPath=>Path.Combine(home,"logins.vault");
    static string LoginOrigin(string url){
        if(!Uri.TryCreate(url,UriKind.Absolute,out var u) || u.Scheme!="https" || u.UserInfo!="" ||
           u.Host=="ely.local" || u.Host.EndsWith(".invalid",StringComparison.OrdinalIgnoreCase))return "";
        return u.GetLeftPart(UriPartial.Authority);
    }
    List<Login> ReadLogins(){
        if(!File.Exists(VaultPath))return [];
        var plain=ProtectedData.Unprotect(File.ReadAllBytes(VaultPath),null,DataProtectionScope.CurrentUser);
        try{return JsonSerializer.Deserialize<List<Login>>(plain)??throw new InvalidDataException();}
        finally{CryptographicOperations.ZeroMemory(plain);}
    }
    void WriteLogins(List<Login> logins){
        var bytes=JsonSerializer.SerializeToUtf8Bytes(logins);
        var temp=VaultPath+"."+Guid.NewGuid()+".tmp";
        try{
            File.WriteAllBytes(temp,ProtectedData.Protect(bytes,null,DataProtectionScope.CurrentUser));
            File.Move(temp,VaultPath,true);
        }finally{
            CryptographicOperations.ZeroMemory(bytes);
            if(File.Exists(temp))File.Delete(temp);
        }
    }
    T WithVault<T>(Func<List<Login>,T> action){
        // Coordinate regular windows and installed web apps using this profile.
        using var access=new FileStream(VaultPath+".lock",FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None);
        return action(ReadLogins());
    }
    static (int added,int skipped) MergeCsv(Stream input,List<Login> rows){
        using var csv=new TextFieldParser(input,Encoding.UTF8,true,true){
            TextFieldType=FieldType.Delimited,HasFieldsEnclosedInQuotes=true,TrimWhiteSpace=false
        };
        csv.SetDelimiters(",");
        var header=csv.ReadFields()??[];
        int Column(string name)=>Array.FindIndex(header,h=>h.Trim().Equals(name,StringComparison.OrdinalIgnoreCase));
        int url=Column("url"),user=Column("username"),password=Column("password");
        if(url<0||user<0||password<0)throw new ArgumentException("Choose a browser CSV with url, username and password columns.");
        int added=0,skipped=0;
        var existing=rows.Select(x=>(x.Origin,x.Username)).ToHashSet();
        while(!csv.EndOfData){
            var f=csv.ReadFields();
            if(f==null || f.Length!=header.Length){skipped++;continue;}
            string origin=LoginOrigin(f[url]);
            if(origin=="" || f[password].Length is 0 or >16384 || f[user].Length>2048 ||
               !existing.Add((origin,f[user]))){skipped++;continue;}
            rows.Add(new(Guid.NewGuid().ToString("N"),origin,f[user],f[password]));
            added++;
        }
        return (added,skipped);
    }
    string AccessFile=>Path.Combine(home,"login-access.vault");
    static byte[] PassphraseHash(string phrase,byte[] salt)=>
        Rfc2898DeriveBytes.Pbkdf2(phrase,salt,600000,HashAlgorithmName.SHA256,32);
    void VerifyPassphrase(Form owner){
        bool create=!File.Exists(AccessFile);
        using var prompt=new Form{Text="E.L.Y Password Manager",ClientSize=new Size(465,create?250:185),
            AutoScaleMode=AutoScaleMode.Dpi,StartPosition=FormStartPosition.CenterParent,FormBorderStyle=FormBorderStyle.FixedDialog,
            ShowInTaskbar=false,MinimizeBox=false,MaximizeBox=false};
        var help=new Label{Left=18,Top=16,Width=425,Height=60,Text=create?
            "Create a separate passphrase for this password manager (12 or more characters). Keep it safe. It cannot be recovered.":
            "Enter your E.L.Y password manager passphrase to continue."};
        var field=new TextBox{Left=18,Top=78,Width=425,UseSystemPasswordChar=true,MaxLength=256,PlaceholderText="Password manager passphrase"};
        var again=new TextBox{Left=18,Top=120,Width=425,UseSystemPasswordChar=true,MaxLength=256,PlaceholderText="Repeat passphrase",Visible=create};
        int y=prompt.ClientSize.Height-48;
        var ok=new Button{Text=create?"Create":"Unlock",Left=339,Top=y,Width=104,Height=30,DialogResult=DialogResult.OK};
        var cancel=new Button{Text="Cancel",Left=225,Top=y,Width=104,Height=30,DialogResult=DialogResult.Cancel};
        if(create){
            ok.Enabled=false;
            void Check(object? sender,EventArgs args)=>ok.Enabled=field.Text.Trim().Length>=12 && field.Text==again.Text;
            field.TextChanged+=Check;again.TextChanged+=Check;
        }
        prompt.Controls.AddRange([help,field,again,ok,cancel]);
        prompt.AcceptButton=ok;prompt.CancelButton=cancel;
        if(prompt.ShowDialog(owner)!=DialogResult.OK)throw new InvalidOperationException("Verification canceled.");
        if(create){
            var salt=RandomNumberGenerator.GetBytes(16);
            var protectedHash=ProtectedData.Protect([..salt,..PassphraseHash(field.Text,salt)],null,DataProtectionScope.CurrentUser);
            using var file=new FileStream(AccessFile,FileMode.CreateNew,FileAccess.Write,FileShare.None);
            file.Write(protectedHash);
        }else{
            var stored=ProtectedData.Unprotect(File.ReadAllBytes(AccessFile),null,DataProtectionScope.CurrentUser);
            if(stored.Length!=48 || !CryptographicOperations.FixedTimeEquals(stored.AsSpan(16),PassphraseHash(field.Text,stored[..16])))
                throw new InvalidOperationException("Incorrect password manager passphrase.");
        }
    }
    async Task VerifyLoginAccess(Form owner){
        if(File.Exists(AccessFile) || !OperatingSystem.IsWindowsVersionAtLeast(10,0,22000)){
            VerifyPassphrase(owner);
            return;
        }
        var availability=await UserConsentVerifier.CheckAvailabilityAsync();
        if(owner.IsDisposed)throw new InvalidOperationException("Window closed.");
        if(availability is UserConsentVerifierAvailability.DeviceNotPresent or UserConsentVerifierAvailability.NotConfiguredForUser){
            VerifyPassphrase(owner);
            return;
        }
        if(availability!=UserConsentVerifierAvailability.Available)
            throw new InvalidOperationException("Windows verification unavailable. Please try again.");
        var result=await UserConsentVerifierInterop.RequestVerificationForWindowAsync(owner.Handle,"Verify access to E.L.Y saved passwords");
        if(result!=UserConsentVerificationResult.Verified || owner.IsDisposed)
            throw new InvalidOperationException("Windows verification was not completed.");
    }
    async Task<object?> VaultCommand(string op,JsonElement data,Form owner){
        await Task.Yield();
        if(owner.IsDisposed || !shells.ContainsKey(owner))throw new InvalidOperationException();
        string id=Field(data,"id");
        if(op=="vaultList")return new{
            enabled=Option("login-suggestions"),
            rows=WithVault(list=>list.Select(x=>new{id=x.Id,origin=x.Origin,username=x.Username}).ToArray())
        };
        if(op=="vaultToggle"){
            var flag=Path.Combine(home,"login-suggestions.disabled");
            if(data.GetProperty("enabled").GetBoolean())File.Delete(flag);else File.WriteAllText(flag,"off");
            return true;
        }
        if(op=="vaultImport"){
            using var picker=new OpenFileDialog{Title="Import passwords from Brave or Chrome",Filter="Password CSV (*.csv)|*.csv",CheckFileExists=true};
            if(picker.ShowDialog(owner)!=DialogResult.OK)return null;
            try{
                var selected=picker.FileName;
                return await Task.Run(()=>WithVault(rows=>{
                    using var input=File.OpenRead(selected);
                    if(input.Length>32*1024*1024)throw new InvalidDataException();
                    var result=MergeCsv(input,rows);
                    if(result.added>0)WriteLogins(rows);
                    return new{result.added,result.skipped};
                }));
            }catch(Exception ex) when(ex is MalformedLineException or IOException or UnauthorizedAccessException){
                throw new InvalidOperationException("Could not read that CSV. Check its format and size (up to 32 MB).");
            }
        }
        if(op=="vaultAdd"){
            var origin=LoginOrigin(Field(data,"origin"));
            var user=Field(data,"username");
            var secret=data.GetProperty("password").GetString()??"";
            if(origin=="" || user.Length>2048 || secret.Length is 0 or >16384)throw new ArgumentException("Enter an HTTPS site and password.");
            return WithVault(rows=>{
                if(rows.Any(x=>x.Origin==origin && x.Username==user))throw new ArgumentException("This account is already saved. Use Change password.");
                rows.Add(new(Guid.NewGuid().ToString("N"),origin,user,secret));
                WriteLogins(rows);return true;
            });
        }
        if(op is "vaultReveal" or "vaultUpdate" or "vaultExport" or "vaultDelete" or "vaultClear"){
            await VerifyLoginAccess(owner);
            if(op=="vaultExport"){
                if(MessageBox.Show(owner,"Anyone who can read the exported CSV can see your passwords. Continue?","Export passwords",MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return null;
                using var dialog=new SaveFileDialog{FileName="E.L.Y Passwords.csv",Filter="Password CSV (*.csv)|*.csv",OverwritePrompt=true};
                if(dialog.ShowDialog(owner)!=DialogResult.OK)return null;
                var all=ReadLogins();
                using var writer=new StreamWriter(dialog.FileName,false,new UTF8Encoding(false));
                static string Q(string x)=>"\""+x.Replace("\"","\"\"")+"\"";
                writer.WriteLine("name,url,username,password");
                foreach(var item in all)writer.WriteLine(string.Join(",",Q(new Uri(item.Origin).Host),Q(item.Origin),Q(item.Username),Q(item.Password)));
                return true;
            }
            if(op=="vaultReveal"){
                var login=ReadLogins().Single(x=>x.Id==id);
                using var dialog=new Form{Text=login.Origin,StartPosition=FormStartPosition.CenterParent,ClientSize=new Size(455,105),MinimizeBox=false,MaximizeBox=false,FormBorderStyle=FormBorderStyle.FixedDialog};
                var field=new TextBox{Text=login.Password,ReadOnly=true,Left=14,Top=14,Width=425};
                var close=new Button{Text="Close",DialogResult=DialogResult.OK,Left=339,Top=58,Width=100};
                dialog.Controls.AddRange([field,close]);dialog.CancelButton=close;
                using var timer=new System.Windows.Forms.Timer{Interval=30000};
                timer.Tick+=(_,_)=>dialog.Close();timer.Start();
                dialog.ShowDialog(owner);
                return true;
            }
            return WithVault(rows=>{
                if(op=="vaultClear")rows.Clear();
                else{
                    int index=rows.FindIndex(x=>x.Id==id);
                    if(index<0)throw new InvalidOperationException("Account no longer available.");
                    if(op=="vaultDelete")rows.RemoveAt(index);
                    else{
                        var next=data.GetProperty("password").GetString()??"";
                        if(next.Length is 0 or >16384)throw new ArgumentException("Enter a new password.");
                        rows[index]=rows[index] with {Password=next};
                    }
                }
                WriteLogins(rows);
                return true;
            });
        }
        throw new InvalidOperationException("Unsupported password manager action.");
    }
}
