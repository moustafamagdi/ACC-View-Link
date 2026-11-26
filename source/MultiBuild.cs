using System;using System.IO;using System.Linq;using System.Collections.Generic;using System.Reflection;using System.CodeDom.Compiler;using Microsoft.CSharp;using Microsoft.Win32;using System.Xml;
internal static class MultiBuild {
 public const string Version="1.6.0";
 public static Dictionary<int,string> Detect(){var result=new Dictionary<int,string>();for(int year=2024;year<=2027;year++){
  string path=null;using(var k=Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Autodesk\Navisworks Manage\"+(year-2003)+@".0\Location")){if(k!=null)path=k.GetValue("Path") as string;}
  if(String.IsNullOrEmpty(path))path=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"Autodesk","Navisworks Manage "+year);
  string api=Path.Combine(path,"Autodesk.Navisworks.Api.dll");if(File.Exists(api)&&File.Exists(Path.Combine(path,"Roamer.exe"))){if(AssemblyName.GetAssemblyName(api).Version.Major!=year-2003)throw new Exception("Unexpected Navisworks API version in "+path);result.Add(year,path);}
 }return result;}
 public static string Prepare(string payload,Dictionary<int,string> versions,Action<int,string> progress){
  if(versions.Count==0)throw new Exception("Install Navisworks Manage 2024, 2025, 2026 or 2027 first.");
  string output=Path.Combine(payload,"Built-"+Guid.NewGuid().ToString("N")),deploy=Version+"-"+Guid.NewGuid().ToString("N");Directory.CreateDirectory(output);
  for(int i=0;i<InstallerEngine.Names.Length;i++){
   string bundle=Path.Combine(output,InstallerEngine.Names[i]);var xml=new XmlDocument();xml.LoadXml("<ApplicationPackage SchemaVersion='1.0' AutodeskProduct='Naviswork' ProductType='Application' Author='Moustafa Magdi'/>");var package=xml.DocumentElement;
   package.SetAttribute("Name",i==0?"ACC View Link":"My Navis Tools");package.SetAttribute("AppVersion",Version);
   package.SetAttribute("ProductCode",i==0?"{EF47EE8D-F8CC-45D0-A35F-F1E47FA2EDB5}":"{A691A0E5-3F80-4A56-985A-8A126A35FBB2}");package.SetAttribute("UpgradeCode",i==0?"{16EB76F7-53D8-4556-BDB8-64216529A675}":"{5D73D506-62B1-482F-8C67-03B87C6564A3}");
   foreach(var item in versions.OrderBy(x=>x.Key)){
    int year=item.Key;if(year<2024||year>2027)throw new Exception("Unsupported year");progress(5,"Preparing Navisworks Manage "+year);
    string relative="./Contents/"+deploy+"/"+year+"/",folder=Path.Combine(bundle,"Contents",deploy,year.ToString());Directory.CreateDirectory(folder);
    string dll=i==0?"MMTools.AccViewLink.dll":"MMTools.FloatingTools.dll";string src=Path.Combine(payload,"source");
    var files=i==0?new[]{"AccViewLink.cs",year<2027?"SectionTransferLegacy.cs":"SectionTransfer.cs","SyncLease.cs","CameraComparison.cs","SelectionBridge.cs"}:new[]{"FloatingRibbon.cs"};
    var options=new CompilerParameters{GenerateExecutable=false,GenerateInMemory=false,OutputAssembly=Path.Combine(folder,dll),CompilerOptions="/optimize+ /platform:x64"+(year<2027?" /define:LEGACY_SECTION":"")};
    options.ReferencedAssemblies.AddRange(new[]{Path.Combine(item.Value,"Autodesk.Navisworks.Api.dll"),"System.dll","System.Core.dll","System.Web.Extensions.dll","System.Windows.Forms.dll","System.Drawing.dll","System.Security.dll"});
    using(var compiler=new CSharpCodeProvider()){var result=compiler.CompileAssemblyFromFile(options,files.Select(f=>Path.Combine(src,f)).ToArray());if(result.Errors.HasErrors)throw new Exception("Build for "+year+" failed: "+String.Join("; ",result.Errors.Cast<CompilerError>().Where(e=>!e.IsWarning).Select(e=>e.ErrorText)));}
    Copy(Path.Combine(src,"Icons"),Path.Combine(folder,"Icons"));
    if(i==0){foreach(string f in new[]{"Browser.js","Setup.html"})File.Copy(Path.Combine(src,f),Path.Combine(folder,f));}
    else{File.Copy(Path.Combine(src,"FloatingTools.xaml"),Path.Combine(folder,"FloatingTools.xaml"));Directory.CreateDirectory(Path.Combine(folder,"en-US"));File.Copy(Path.Combine(src,"FloatingTools.xaml"),Path.Combine(folder,"en-US","FloatingTools.xaml"));Copy(Path.Combine(src,"Icons"),Path.Combine(folder,"en-US","Icons"));}
    var component=xml.CreateElement("Components");var runtime=xml.CreateElement("RuntimeRequirements");runtime.SetAttribute("OS","Win64");runtime.SetAttribute("Platform","NAVMAN");runtime.SetAttribute("SeriesMin","Nw"+(year-2003));runtime.SetAttribute("SeriesMax","Nw"+(year-2003));component.AppendChild(runtime);
    var entry=xml.CreateElement("ComponentEntry");entry.SetAttribute("AppName",i==0?"ACC View Link":"My Navis Tools");entry.SetAttribute("AppType","ManagedPlugin");entry.SetAttribute("ModuleName",relative+dll);component.AppendChild(entry);package.AppendChild(component);
   }xml.Save(Path.Combine(bundle,"PackageContents.xml"));
  }return output;
 }
 public static void Copy(string from,string to){foreach(string f in Directory.GetFiles(from,"*",SearchOption.AllDirectories)){string target=Path.Combine(to,f.Substring(from.Length+1));Directory.CreateDirectory(Path.GetDirectoryName(target));File.Copy(f,target,false);}}
}
