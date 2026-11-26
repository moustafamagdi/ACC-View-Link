using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Net;
using System.Threading;
using System.Threading.Tasks;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Security.Cryptography;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using System.Drawing;
using Color = System.Drawing.Color;
using Autodesk.Navisworks.Api;
using Autodesk.Navisworks.Api.Plugins;
using App = Autodesk.Navisworks.Api.Application;

namespace MMTools.AccViewLink {
 public sealed class CameraPacket {
  public string schema;
  public double[] eye, target, up;
  public bool orthographic;
  public double fov, height;
  public string source;
  public SectionPacket section;
 }

 [Plugin("MMTools.AccViewLink", "MHTL", DisplayName="ACC View Link", ToolTip="Transfer the current camera between Navisworks and ACC.")]
 public sealed class LinkPlugin : AddInPlugin {
  static LinkServer server;
  static LinkForm form;
  public override int Execute(params string[] args) {
   try {
    if(args.Length>0 && args[0]=="stop") {if(server!=null)server.Stop();return 0;}
    if(server==null)server=new LinkServer();
    server.Start();
    if(args.Length>0 && args[0]=="start")return 0;
    if(form==null||form.IsDisposed)form=new LinkForm(server);
    form.RefreshStatus();form.Show();form.BringToFront();return 0;
   }catch(Exception ex){LinkServer.Log(ex.ToString());if(args.Length>0)throw;MessageBox.Show(ex.Message,"ACC View Link",MessageBoxButtons.OK,MessageBoxIcon.Warning);return -1;}
  }
 }

 public sealed class LinkServer {
  public static readonly string DataDir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"MMTools","AccViewLink");
  public static readonly string BinDir=Path.GetDirectoryName(typeof(LinkServer).Assembly.Location);
  public static readonly JavaScriptSerializer Json=new JavaScriptSerializer();
  readonly ConcurrentQueue<Work> queue=new ConcurrentQueue<Work>();
  HttpListener listener;
  System.Windows.Forms.Timer timer;
  Document document;
  Viewpoint previous;
#if LEGACY_SECTION
  string previousSection;
#endif
  bool previousIncludesSection;
  readonly SyncLease sync=new SyncLease();
  string binding, token;
  int pending;
  public int Port {get;private set;}
  public bool Running {get {return listener!=null && listener.IsListening;}}
  public string DocumentName {get{return document==null||document.IsClear?"No model open":Path.GetFileName(document.FileName);}}
  public event EventHandler StateChanged;
  sealed class Work {public HttpListenerContext Context;public string Body;public DateTime Deadline;}
  public LinkServer() {
   Directory.CreateDirectory(DataDir);token=GetToken();
   App.ActiveDocumentChanged+=(s,e)=>BindDocument();
   App.GuiDestroying+=(s,e)=>Stop();
   BindDocument();
  }
  static string GetToken() {
   using(var mutex=new Mutex(false,"Local\\MMTools.AccViewLink.Pairing")) {
    try {mutex.WaitOne();}catch(AbandonedMutexException){}
    try {
     string path=Path.Combine(DataDir,"pairing.dat");
     if(File.Exists(path))return Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(path),null,DataProtectionScope.CurrentUser));
     byte[] bytes=new byte[32];using(var rng=RandomNumberGenerator.Create())rng.GetBytes(bytes);
     string value=BitConverter.ToString(bytes).Replace("-","");
     File.WriteAllBytes(path,ProtectedData.Protect(Encoding.UTF8.GetBytes(value),null,DataProtectionScope.CurrentUser));return value;
    }finally{mutex.ReleaseMutex();}
   }
  }
  void BindDocument() {
   if(document!=null){document.FileNameChanged-=Changed;document.Models.SceneLoaded-=Changed;document.Models.CollectionChanged-=Changed;}
   document=App.ActiveDocument;
   if(document!=null){document.FileNameChanged+=Changed;document.Models.SceneLoaded+=Changed;document.Models.CollectionChanged+=Changed;}
   Changed(this,EventArgs.Empty);
  }
  void Changed(object s,EventArgs e){SelectionBridge.Invalidate();binding=Guid.NewGuid().ToString("N");previous=null;sync.Clear();Notify();}
  void Notify(){if(StateChanged!=null)StateChanged(this,EventArgs.Empty);}
  public void Start() {
   if(Running)return;
   Exception last=null;
   for(int p=18762;p<=18766;p++) {
    var candidate=new HttpListener();candidate.Prefixes.Add("http://localhost:"+p+"/");
    try {candidate.Start();listener=candidate;Port=p;break;}catch(HttpListenerException ex){last=ex;candidate.Close();}
   }
   if(!Running)throw new Exception("Cannot start the local connection. Ports 18762–18766 may be busy or blocked. "+(last==null?"":last.Message));
   binding=Guid.NewGuid().ToString("N");previous=null;sync.Clear();
   timer=new System.Windows.Forms.Timer{Interval=100};
   timer.Tick+=(s,e)=>{Work w;int count=0;while(count++<8 && queue.TryDequeue(out w)){Interlocked.Decrement(ref pending);if(DateTime.UtcNow>w.Deadline)Reply(w.Context,408,new{error="Navisworks was busy. Click again when it is ready."});else Handle(w);}};
   timer.Start();var current=listener;
   ThreadPool.QueueUserWorkItem(_=>{while(current.IsListening){try{var c=current.GetContext();ThreadPool.QueueUserWorkItem(__=>Receive(c));}catch(HttpListenerException){break;}catch(ObjectDisposedException){break;}}});
   WriteSetup();Log("Started on port "+Port);Notify();
  }
  public void Stop() {
   if(timer!=null){timer.Stop();timer.Dispose();timer=null;}
   var old=listener;listener=null;if(old!=null)old.Close();
   Work w;while(queue.TryDequeue(out w)){Interlocked.Decrement(ref pending);Reply(w.Context,503,new{error="Connection stopped"});}
   previous=null;sync.Clear();binding=Guid.NewGuid().ToString("N");Notify();
  }
  void Receive(HttpListenerContext c) {
   bool counted=false;
   try {
    var r=c.Request;
    if(!IPAddress.IsLoopback(r.RemoteEndPoint.Address)||r.Url.Host!="localhost"){Reply(c,403,new{error="Local connection only"});return;}
    string origin=r.Headers["Origin"];
    if(origin!=null && origin!="https://acc.autodesk.com" && origin!="https://model.acc.autodesk.com"){Reply(c,403,new{error="Origin rejected"});return;}
    if(origin!=null)c.Response.Headers["Access-Control-Allow-Origin"]=origin;
    c.Response.Headers["Vary"]="Origin";
    c.Response.Headers["Access-Control-Allow-Methods"]="GET, POST, OPTIONS";
    c.Response.Headers["Access-Control-Allow-Headers"]="Content-Type, X-MHT-Token, X-MHT-Binding, X-MHT-Sync";
    c.Response.Headers["Access-Control-Allow-Private-Network"]="true";
    if(r.HttpMethod=="OPTIONS"){Reply(c,200,new{ok=true});return;}
    if(r.Headers["X-MHT-Token"]!=token){Reply(c,403,new{error="Pairing key differs. Open Browser setup in Navisworks and replace the favorite."});return;}
    string path=r.Url.AbsolutePath;
    if(!((r.HttpMethod=="GET"&&(path=="/status"||path=="/camera"||path=="/selection"))||(r.HttpMethod=="POST"&&(path=="/camera"||path=="/selection"||path=="/selection/find"||path=="/undo"||path=="/sync/start"||path=="/sync/stop"||path=="/sync/options"||path=="/sync/heartbeat")))){Reply(c,404,new{error="Unknown command"});return;}
    if(Interlocked.Increment(ref pending)>24){Interlocked.Decrement(ref pending);Reply(c,429,new{error="Connection busy"});return;}counted=true;
    string body=null;
    if(r.HttpMethod=="POST"){
     if(r.ContentLength64<1||r.ContentLength64>(path.StartsWith("/selection")?65536:8192))throw new Exception("Invalid request size");
     var read=Task.Run(()=>{using(var sr=new StreamReader(r.InputStream))return sr.ReadToEnd();});
     if(!read.Wait(3000))throw new Exception("Request body timed out");body=read.Result;
    }
    queue.Enqueue(new Work{Context=c,Body=body,Deadline=DateTime.UtcNow.AddSeconds(8)});counted=false;
   }catch(Exception ex){Reply(c,400,new{error=ex.Message});}
   finally{if(counted)Interlocked.Decrement(ref pending);}
  }
  static void Reply(HttpListenerContext c,int code,object value){try{byte[] b=Encoding.UTF8.GetBytes(new JavaScriptSerializer().Serialize(value));c.Response.StatusCode=code;c.Response.ContentType="application/json; charset=utf-8";c.Response.Headers["Cache-Control"]="no-store";c.Response.ContentLength64=b.Length;c.Response.OutputStream.Write(b,0,b.Length);c.Response.Close();}catch{}}
  void Handle(Work w) {
   var c=w.Context;
   try {
    if(!Running)throw new Exception("Connection stopped");
    if(App.ActiveDocument!=document)BindDocument();
    string path=c.Request.Url.AbsolutePath;
    if(path=="/status"){Reply(c,200,new{ok=true,version="1.6.0",documentKey=SelectionBridge.DocumentKey(document),revision=SelectionBridge.Revision(document),selectionTransfer=true,automaticSelection=true,navisVersion=typeof(Viewpoint).Assembly.GetName().Version.Major+2003,sectionTransfer=true,orthographic=true,liveSync=true,liveSectionToggle=true,syncActive=sync.Active,name=DocumentName,process=System.Diagnostics.Process.GetCurrentProcess().Id,binding=binding,ready=document!=null&&!document.IsClear});return;}
    if(c.Request.Headers["X-MHT-Binding"]!=binding){Reply(c,409,new{error="Navisworks model or session changed. Click Refresh sessions and choose it again."});return;}
    if(document==null||document.IsClear)throw new Exception("Open the matching model in Navisworks first.");
    if(path=="/sync/start"){var request=Json.Deserialize<SyncRequest>(w.Body);if(sync.Active){Reply(c,409,new{error="Another panel controls this session. Stop its sync first."});return;}string id=sync.Start(request.direction,request.includeSection);Reply(c,200,new{id=id});return;}
    if(path=="/sync/options"){var request=Json.Deserialize<SyncRequest>(w.Body);string id=sync.Update(request.id,request.includeSection);Reply(c,200,new{id=id});return;}
    if(path=="/sync/stop"){var request=Json.Deserialize<SyncRequest>(w.Body);sync.Stop(request.id);Reply(c,200,new{ok=true});return;}
    if(path=="/sync/heartbeat"){var request=Json.Deserialize<SyncRequest>(w.Body);if(!sync.Accept(request.id,sync.Direction)){Reply(c,409,new{error="Sync ownership changed."});return;}Reply(c,200,new{ok=true});return;}
    string liveId=c.Request.Headers["X-MHT-Sync"];bool live=!String.IsNullOrEmpty(liveId);
    if(live&&!sync.Accept(liveId,c.Request.HttpMethod=="GET"?"navis":"acc")){Reply(c,409,new{error="Sync stopped or controller changed."});return;}
    if(!live&&sync.Active&&(c.Request.HttpMethod=="POST")){Reply(c,409,new{error="Stop live sync before manual transfer or undo."});return;}
    if(path=="/selection/find"){try{Reply(c,200,SelectionBridge.Find(document,Json.Deserialize<FindSelectionRequest>(w.Body)));}finally{if(live)sync.CompleteWork(liveId);}return;}
    if(path=="/selection"){if(c.Request.HttpMethod=="GET")Reply(c,200,SelectionBridge.Read(document));else{SelectionBridge.Apply(document,Json.Deserialize<SelectionPacket>(w.Body));Reply(c,200,new{ok=true});}return;}
    if(path=="/camera"&&c.Request.HttpMethod=="GET"){var packet=ReadCamera();if(live?sync.IncludeSection:c.Request.QueryString["includeSection"]=="1")packet.section=SectionTransfer.Read(document.CurrentViewpoint.Value,UnitConversion.ScaleFactor(document.Units,Units.Meters));Reply(c,200,packet);return;}
    if(path=="/camera") {var packet=Json.Deserialize<CameraPacket>(w.Body);if(live&&(packet==null||(packet.section!=null)!=sync.IncludeSection))throw new Exception("Sync section setting changed. Restart sync.");ApplyCamera(packet,live);Reply(c,200,new{ok=true});return;}
    if(previous==null)throw new Exception("No transferred Navisworks view to undo.");
#if LEGACY_SECTION
    var now=document.CurrentViewpoint.CreateCopy();var nowSection=document.ActiveView.GetClippingPlanes();
    try{document.CurrentViewpoint.CopyFrom(previous);document.ActiveView.SetClippingPlanes(previousIncludesSection?previousSection:nowSection);}catch{document.CurrentViewpoint.CopyFrom(now);document.ActiveView.SetClippingPlanes(nowSection);throw;}
    previous=now;previousSection=nowSection;Reply(c,200,new{ok=true});
#else
    var now=document.CurrentViewpoint.CreateCopy();if(!previousIncludesSection)previous.ClipPlanes.CopyFrom(now.ClipPlanes);document.CurrentViewpoint.CopyFrom(previous);previous=now;Reply(c,200,new{ok=true});
#endif
   }catch(Exception ex){Log(ex.Message);Reply(c,400,new{error=ex.Message});}
  }
  static double[] Vector(object o){return ((System.Collections.IEnumerable)o).Cast<object>().Select(Convert.ToDouble).ToArray();}
  CameraPacket ReadCamera() {
   var v=document.CurrentViewpoint.Value;
   bool ortho=v.Projection==ViewpointProjection.Orthographic;
   var d=(Dictionary<string,object>)Json.DeserializeObject(v.GetCamera());double scale=Convert.ToDouble(d["UnitsToMetersScaleFactor"]);
   var eye=Vector(d["Position"]).Select(x=>x*scale).ToArray();var direction=Vector(d["ViewDirection"]);double distance=Convert.ToDouble(d["TargetDistance"])*scale;
   return new CameraPacket{schema="mht-acc-camera-1",eye=eye,target=eye.Select((x,i)=>x+direction[i]*distance).ToArray(),up=Vector(d["UpDirection"]),orthographic=ortho,height=ortho?v.HeightField*scale:0,fov=ortho?45:v.HeightField*180/Math.PI,source="Navisworks"};
  }
  static void Check(double[] a){if(a==null||a.Length!=3||a.Any(x=>double.IsNaN(x)||double.IsInfinity(x)||Math.Abs(x)>1e12))throw new Exception("Invalid camera vector");}
  void ApplyCamera(CameraPacket p,bool live=false) {
   if(p==null||p.schema!="mht-acc-camera-1")throw new Exception("A valid camera packet is required.");
   Check(p.eye);Check(p.target);Check(p.up);
   if(p.orthographic&&!(p.height>1e-8&&p.height<1e12))throw new Exception("Invalid orthographic height");
   if(!p.orthographic&&!(p.fov>0.01&&p.fov<179))throw new Exception("Invalid field of view");
   var dir=p.target.Select((x,i)=>x-p.eye[i]).ToArray();double dist=Math.Sqrt(dir.Sum(x=>x*x));
   double cx=dir[1]*p.up[2]-dir[2]*p.up[1],cy=dir[2]*p.up[0]-dir[0]*p.up[2],cz=dir[0]*p.up[1]-dir[1]*p.up[0];
   if(dist<1e-8||cx*cx+cy*cy+cz*cz<1e-16)throw new Exception("Degenerate camera orientation");
   if(p.section!=null)SectionTransfer.Validate(p.section);
   if(live){var now=ReadCamera();if(p.section!=null)now.section=SectionTransfer.Read(document.CurrentViewpoint.Value,UnitConversion.ScaleFactor(document.Units,Units.Meters));if(CameraComparison.Same(p,now))return;}
   double s=UnitConversion.ScaleFactor(Units.Meters,document.Units);var v=document.CurrentViewpoint.CreateCopy();
   v.Position=new Point3D(p.eye[0]*s,p.eye[1]*s,p.eye[2]*s);v.AlignDirection(new Vector3D(dir[0],dir[1],dir[2]));v.AlignUp(new Vector3D(p.up[0],p.up[1],p.up[2]));
   v.Projection=p.orthographic?ViewpointProjection.Orthographic:ViewpointProjection.Perspective;v.FocalDistance=dist*s;v.HeightField=p.orthographic?p.height*s:p.fov*Math.PI/180;
#if LEGACY_SECTION
   var before=document.CurrentViewpoint.CreateCopy();string beforeSection=document.ActiveView.GetClippingPlanes();
   try{document.CurrentViewpoint.CopyFrom(v);if(p.section!=null)SectionTransfer.Apply(v,p.section,s);else document.ActiveView.SetClippingPlanes(beforeSection);}
   catch{document.CurrentViewpoint.CopyFrom(before);document.ActiveView.SetClippingPlanes(beforeSection);throw;}
   if(!live||!sync.BaselineCaptured){previous=before;previousSection=beforeSection;previousIncludesSection=p.section!=null;}
   else if(p.section!=null&&!previousIncludesSection&&previous!=null){previousSection=beforeSection;previousIncludesSection=true;}
   if(live)sync.BaselineCaptured=true;else Log("ACC -> Navis camera transferred");
#else
   if(p.section!=null)SectionTransfer.Apply(v,p.section,s);
   var before=document.CurrentViewpoint.CreateCopy();document.CurrentViewpoint.CopyFrom(v);if(!live||!sync.BaselineCaptured){previous=before;previousIncludesSection=p.section!=null;}else if(p.section!=null&&!previousIncludesSection&&previous!=null){previous.ClipPlanes.CopyFrom(before.ClipPlanes);previousIncludesSection=true;}if(live)sync.BaselineCaptured=true;else Log("ACC -> Navis camera transferred");
#endif
  }
  public string Bookmark(){return "javascript:"+Uri.EscapeDataString("void "+File.ReadAllText(Path.Combine(BinDir,"Browser.js")).Replace("__PAIRING_TOKEN__",token));}
  public string WriteSetup(){
   string html=File.ReadAllText(Path.Combine(BinDir,"Setup.html")).Replace("__BOOKMARK__",WebUtility.HtmlEncode(Bookmark()));
   string path=Path.Combine(DataDir,"Browser Setup.html");File.WriteAllText(path,html,Encoding.UTF8);return path;
  }
  public static void Log(string message){try{Directory.CreateDirectory(DataDir);string p=Path.Combine(DataDir,"diagnostic.log");if(File.Exists(p)&&new FileInfo(p).Length>1000000)File.Move(p,p+"."+DateTime.UtcNow.Ticks);File.AppendAllText(p,DateTime.UtcNow.ToString("o")+" "+message+Environment.NewLine);}catch{}}
 }
 public sealed class LinkForm : Form {
  readonly LinkServer server;readonly Label status;readonly Button toggle;
  public LinkForm(LinkServer s){
   server=s;Text="ACC View Link";ClientSize=new Size(465,285);FormBorderStyle=FormBorderStyle.FixedDialog;MaximizeBox=false;MinimizeBox=false;StartPosition=FormStartPosition.CenterScreen;Font=new Font("Segoe UI",10);BackColor=Color.FromArgb(246,249,252);
   var image=new PictureBox{Left=18,Top=17,Width=48,Height=48,SizeMode=PictureBoxSizeMode.Zoom};image.Image=Image.FromFile(Path.Combine(LinkServer.BinDir,"Icons","acclink64.png"));Controls.Add(image);
   Controls.Add(new Label{Left=78,Top=20,Width=360,Height=30,Text="ACC View Link",Font=new Font("Segoe UI",16,FontStyle.Bold)});
   Controls.Add(new Label{Left=79,Top=52,Width=360,Height=23,Text="Camera + section · Manual or live · Version 1.6.0"});
   status=new Label{Left=20,Top=91,Width=425,Height=55};Controls.Add(status);
   var setup=new Button{Left=20,Top=155,Width=205,Height=40,Text="Browser setup"};setup.Click+=(a,b)=>Run(()=>{server.Start();System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(server.WriteSetup()){UseShellExecute=true});});Controls.Add(setup);
   var copy=new Button{Left=239,Top=155,Width=205,Height=40,Text="Copy bookmark URL"};copy.Click+=(a,b)=>Run(()=>{Clipboard.SetText(server.Bookmark());MessageBox.Show(this,"Bookmark URL copied. Paste it into the URL field when editing a favorite.","ACC View Link");});Controls.Add(copy);
   toggle=new Button{Left=20,Top=207,Width=205,Height=34};toggle.Click+=(a,b)=>Run(()=>{if(server.Running)server.Stop();else server.Start();});Controls.Add(toggle);
   var close=new Button{Left=239,Top=207,Width=205,Height=34,Text="Close"};close.Click+=(a,b)=>Close();Controls.Add(close);
   Controls.Add(new Label{Left=20,Top=253,Width=430,Height=22,Text="Closing this window keeps the connection available.",ForeColor=Color.DimGray});
   server.StateChanged+=OnState;FormClosed+=(a,b)=>{server.StateChanged-=OnState;image.Image.Dispose();};RefreshStatus();
  }
  void Run(Action action){try{action();RefreshStatus();}catch(Exception e){LinkServer.Log(e.ToString());MessageBox.Show(this,e.Message,"ACC View Link",MessageBoxButtons.OK,MessageBoxIcon.Warning);}}
  void OnState(object s,EventArgs e){RefreshStatus();}
  public void RefreshStatus(){status.Text=(server.Running?"Connected locally · Port "+server.Port:"Connection stopped")+Environment.NewLine+server.DocumentName;toggle.Text=server.Running?"Stop connection":"Start connection";}
 }
}
