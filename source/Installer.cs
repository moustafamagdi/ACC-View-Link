using System;using System.IO;using System.IO.Compression;using System.Linq;using System.Reflection;using System.Security.Cryptography;using System.Web.Script.Serialization;using System.Windows.Forms;using System.Drawing;using System.Xml;using System.Collections.Generic;using System.Text.RegularExpressions;
internal static class InstallerEngine {
 public const string Version="1.6.2";public static readonly string[] Names={"MMTools.AccViewLink.bundle","MMTools.FloatingTools.bundle"};
 public static string Hash(string path){using(var sha=SHA256.Create())using(var f=File.OpenRead(path))return Convert.ToBase64String(sha.ComputeHash(f));}
 public static string[] Modules(string path){var xml=new XmlDocument();xml.XmlResolver=null;xml.Load(path);return xml.SelectNodes("/ApplicationPackage/Components/ComponentEntry").Cast<XmlNode>().Select(n=>n.Attributes["ModuleName"].Value).ToArray();}
 public static bool Known(string module,int i){string dll=i==0?"MMTools.AccViewLink.dll":"MMTools.FloatingTools.dll";
  if(Regex.IsMatch(module,@"^\./Contents/(?:1\.3\.0|1\.4\.0|1\.4\.1|1\.5\.0|1\.5\.1|1\.5\.2|1\.5\.3|1\.5\.4|1\.6\.0|1\.6\.1|"+Regex.Escape(Version)+@")-[a-f0-9]{32}/202[4-7]/"+Regex.Escape(dll)+"$"))return true;
  string[] versions=i==0?new[]{"1.0.0","1.1.0","1.1.1","1.2.0","1.2.1","1.2.2","1.2.3","1.2.4"}:new[]{"Align1.1.0","AccLink1.0.0","AccLink1.1.0","AccLink1.1.1","AccLink1.2.0","AccLink1.2.1","AccLink1.2.2","AccLink1.2.3","AccLink1.2.4"};return versions.Any(v=>module=="./Contents/"+v+"/"+dll);
 }
 public static string Extract(){string root=Path.Combine(Path.GetTempPath(),"AccViewLinkSetup",Guid.NewGuid().ToString("N"));Directory.CreateDirectory(root);using(var input=Assembly.GetExecutingAssembly().GetManifestResourceStream("Payload.zip"))ExtractZip(input,root);return root;}
 public static void ExtractZip(Stream input,string root){string prefix=Path.GetFullPath(root)+Path.DirectorySeparatorChar;using(var zip=new ZipArchive(input,ZipArchiveMode.Read,true))foreach(var entry in zip.Entries){string destination=Path.GetFullPath(Path.Combine(root,entry.FullName.Replace('/',Path.DirectorySeparatorChar)));if(!destination.StartsWith(prefix,StringComparison.OrdinalIgnoreCase))throw new Exception("Invalid payload path");if(String.IsNullOrEmpty(entry.Name)){Directory.CreateDirectory(destination);continue;}Directory.CreateDirectory(Path.GetDirectoryName(destination));entry.ExtractToFile(destination,false);}}
 public sealed class Record{public string Name;public bool Existed;public string InstalledHash;}
 public static string Install(string source,string root,string data,Action<int,string> progress){
  var records=new List<Record>();
  for(int i=0;i<Names.Length;i++){
   string manifest=Path.Combine(source,Names[i],"PackageContents.xml"),current=Path.Combine(root,Names[i],"PackageContents.xml");var modules=Modules(manifest);
   if(modules.Length==0||modules.Length>4||modules.Any(m=>!Known(m,i)||!m.StartsWith("./Contents/1.6.2-")))throw new Exception("Invalid multi-version package");
   foreach(string m in modules)if(!File.Exists(Path.Combine(source,Names[i],m.Substring(2))))throw new Exception("Missing version binary");
   if(File.Exists(current)){var existing=Modules(current);if(existing.Length==0||existing.Any(m=>!Known(m,i)))throw new Exception("A different My Navis Tools revision is installed. Merge its changes first.");}
   foreach(string dir in Directory.GetDirectories(Path.Combine(source,Names[i],"Contents"))){string to=Path.Combine(root,Names[i],"Contents",Path.GetFileName(dir));if(Directory.Exists(to))foreach(string file in Directory.GetFiles(dir,"*",SearchOption.AllDirectories)){string target=Path.Combine(to,file.Substring(dir.Length+1));if(!File.Exists(target)||Hash(file)!=Hash(target))throw new Exception("Existing deployment files differ; no files overwritten.");}}
   records.Add(new Record{Name=Names[i],Existed=File.Exists(current),InstalledHash=Hash(manifest)});
  }
  Directory.CreateDirectory(root);string backup=Path.Combine(data,"Backups",DateTime.Now.ToString("yyyyMMdd-HHmmss-fff")+"-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(backup);
  foreach(var r in records)if(r.Existed)File.Copy(Path.Combine(root,r.Name,"PackageContents.xml"),Path.Combine(backup,r.Name+".xml"));File.WriteAllText(Path.Combine(backup,"Installed.json"),new JavaScriptSerializer().Serialize(records));
  try{
   for(int i=0;i<Names.Length;i++){progress(40+i*20,"Installing "+Names[i]);string from=Path.Combine(source,Names[i],"Contents"),to=Path.Combine(root,Names[i],"Contents");Directory.CreateDirectory(to);foreach(string dir in Directory.GetDirectories(from)){string dest=Path.Combine(to,Path.GetFileName(dir));if(!Directory.Exists(dest))MultiBuild.Copy(dir,dest);}}
   foreach(var r in records)File.Copy(Path.Combine(source,r.Name,"PackageContents.xml"),Path.Combine(root,r.Name,"PackageContents.xml"),true);
   progress(100,"Installation complete");File.WriteAllText(Path.Combine(data,"LastBackup.txt"),backup);return backup;
  }catch{Restore(root,backup,records.ToArray());throw;}
 }
 static void Restore(string root,string backup,Record[] records){foreach(var r in records){string manifest=Path.Combine(root,r.Name,"PackageContents.xml");if(r.Existed)File.Copy(Path.Combine(backup,r.Name+".xml"),manifest,true);else if(File.Exists(manifest))File.Move(manifest,manifest+".disabled-"+Guid.NewGuid().ToString("N"));}}
 public static void Rollback(string root,string data){string backup=Path.GetFullPath(File.ReadAllText(Path.Combine(data,"LastBackup.txt")).Trim());if(!backup.StartsWith(Path.GetFullPath(Path.Combine(data,"Backups"))+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new Exception("Invalid backup path");var records=new JavaScriptSerializer().Deserialize<Record[]>(File.ReadAllText(Path.Combine(backup,"Installed.json")));if(records.Length!=2||records.Select(r=>r.Name).Distinct().Count()!=2||records.Any(r=>!Names.Contains(r.Name)))throw new Exception("Invalid backup receipt");
  foreach(var r in records){if(String.IsNullOrEmpty(r.InstalledHash)||Hash(Path.Combine(root,r.Name,"PackageContents.xml"))!=r.InstalledHash)throw new Exception("Installation changed. Use the matching installer to restore it.");if(r.Existed&&!File.Exists(Path.Combine(backup,r.Name+".xml")))throw new Exception("Incomplete backup");}Restore(root,backup,records);
 }
}
internal sealed class SetupForm:Form {
 bool finished;readonly Label status;readonly ProgressBar progress;readonly Button install,rollback;readonly string source,root,data;
 public SetupForm(string payload){
  source=payload;root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),"Autodesk","ApplicationPlugins");data=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"MMTools","AccViewLink");
  Text="ACC View Link Setup";ClientSize=new Size(540,355);StartPosition=FormStartPosition.CenterScreen;FormBorderStyle=FormBorderStyle.FixedDialog;MaximizeBox=false;Font=new Font("Segoe UI",10);BackColor=Color.FromArgb(246,249,252);
  var logo=new PictureBox{Left=25,Top=25,Width=52,Height=52,SizeMode=PictureBoxSizeMode.Zoom};using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("Logo.png")){logo.Image=new Bitmap(stream);}Controls.Add(logo);
  Controls.Add(new Label{Left=92,Top=24,Width=420,Height=35,Text="ACC View Link",Font=new Font("Segoe UI",20,FontStyle.Bold),ForeColor=Color.FromArgb(20,60,80)});
  Controls.Add(new Label{Left=94,Top=64,Width=410,Height=25,Text="Version 1.6.2  ·  Navisworks Manage 2024–2027"});
  Controls.Add(new Label{Left=26,Top=111,Width=490,Height=57,Text="Install or update for your Windows account.\nDetected Manage versions: "+String.Join(", ",MultiBuild.Detect().Keys)+""});
  status=new Label{Left=26,Top=179,Width=490,Height=70,Text="After installation, restart Navisworks and replace your browser favorite from Browser setup."};Controls.Add(status);
  progress=new ProgressBar{Left=26,Top=253,Width=488,Height=8};Controls.Add(progress);
  install=new Button{Left=26,Top=282,Width=210,Height=43,Text="Install / Update",BackColor=Color.FromArgb(16,113,145),ForeColor=Color.White,FlatStyle=FlatStyle.Flat};Controls.Add(install);
  rollback=new Button{Left=250,Top=282,Width=264,Height=43,Text="Restore previous installation",Enabled=File.Exists(Path.Combine(data,"LastBackup.txt"))};Controls.Add(rollback);
  install.Click+=(s,e)=>{if(finished)Close();else Run(false);};rollback.Click+=(s,e)=>{if(MessageBox.Show(this,"Restore the installation from the last backup? Restart Navisworks afterward.","Restore previous installation",MessageBoxButtons.YesNo,MessageBoxIcon.Question)==DialogResult.Yes)Run(true);};
  FormClosed+=(s,e)=>logo.Image.Dispose();
 }
 void Run(bool restore){
  install.Enabled=rollback.Enabled=false;UseWaitCursor=true;
  try{
   if(restore){InstallerEngine.Rollback(root,data);status.Text="Previous installation restored. Restart Navisworks and recreate the matching browser favorite.";}
   else{InstallerEngine.Install(MultiBuild.Prepare(source,MultiBuild.Detect(),(n,message)=>{status.Text=message;status.Refresh();}),root,data,(n,message)=>{progress.Value=n;status.Text=message;status.Refresh();});status.Text="Installed successfully.\nRestart Navisworks > My Navis Tools > ACC View Link > Browser setup, then replace your favorite.";}
   progress.Value=100;install.Text="Close";finished=true;install.Enabled=true;
  }catch(Exception ex){status.Text="No update completed: "+ex.Message;install.Enabled=true;rollback.Enabled=File.Exists(Path.Combine(data,"LastBackup.txt"));}
  finally{UseWaitCursor=false;}
 }
}

internal static class SetupProgram {
 [STAThread]static int Main(string[] args){try{string payload=InstallerEngine.Extract();if(args.Length==2&&args[0]=="--self-test"){SelfTest(payload,args[1]);return 0;}if(args.Length==2&&args[0]=="--build-only"){string output=MultiBuild.Prepare(payload,MultiBuild.Detect(),(n,m)=>{});File.WriteAllText(args[1],output);return 0;}Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);Application.Run(new SetupForm(payload));return 0;}catch(Exception e){if(args.Length==2)File.WriteAllText(args[1],"FAIL: "+e);else MessageBox.Show(e.Message,"ACC View Link Setup",MessageBoxButtons.OK,MessageBoxIcon.Error);return 1;}}
 static void SelfTest(string source,string report){string test=Path.Combine(Path.GetTempPath(),"AccViewLinkSetupTest",Guid.NewGuid().ToString("N")),root=Path.Combine(test,"Plugins"),data=Path.Combine(test,"Data");var versions=MultiBuild.Detect();string built=MultiBuild.Prepare(source,versions,(n,m)=>{});
  InstallerEngine.Install(built,root,data,(n,m)=>{});foreach(var name in InstallerEngine.Names)if(InstallerEngine.Modules(Path.Combine(root,name,"PackageContents.xml")).Length!=versions.Count)throw new Exception("Missing year in manifest");
  InstallerEngine.Rollback(root,data);if(InstallerEngine.Names.Any(n=>File.Exists(Path.Combine(root,n,"PackageContents.xml"))))throw new Exception("Fresh rollback failed");
  InstallerEngine.Install(built,root,data,(n,m)=>{});InstallerEngine.Install(built,root,data,(n,m)=>{});InstallerEngine.Rollback(root,data);
  string ribbon=Path.Combine(root,InstallerEngine.Names[1],"PackageContents.xml"),original=File.ReadAllText(ribbon);bool blocked=false;try{InstallerEngine.Install(built,root,data,(n,m)=>{if(n==100)throw new Exception("injected");});}catch(Exception e){if(e.Message!="injected")throw;blocked=true;}if(!blocked||File.ReadAllText(ribbon)!=original)throw new Exception("Failed installation rollback");
  File.WriteAllText(ribbon,original.Replace("1.6.2-","unknown-"));blocked=false;try{InstallerEngine.Install(built,root,data,(n,m)=>{});}catch{blocked=true;}if(!blocked)throw new Exception("Unknown revision accepted");
  using(var stream=new MemoryStream()){using(var zip=new ZipArchive(stream,ZipArchiveMode.Create,true)){using(var w=new StreamWriter(zip.CreateEntry("../escape").Open()))w.Write("test");}stream.Position=0;blocked=false;try{InstallerEngine.ExtractZip(stream,Path.Combine(test,"extract"));}catch{blocked=true;}if(!blocked)throw new Exception("ZIP traversal allowed");}
  File.WriteAllText(report,"PASS: separate binaries built against installed Manage APIs: "+String.Join(", ",versions.Keys)+". Per-version manifests, fresh install, repeat install, rollback, failure recovery after manifest switch, unknown revision rejection and ZIP traversal protection. All installation mutations were isolated in a temporary directory.");
 }
}
