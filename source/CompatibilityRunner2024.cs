using System;
using System.IO;
using System.Reflection;
using Autodesk.Navisworks.Api.Automation;
class StartupRunner {
 static string nav=@"C:\Program Files\Autodesk\Navisworks Manage 2024";
 [STAThread] static int Main(string[] args){AppDomain.CurrentDomain.AssemblyResolve+=(s,e)=>Assembly.LoadFrom(Path.Combine(nav,new AssemblyName(e.Name).Name+".dll"));return Run(args);}
 [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
 static int Run(string[] args){using(var app=new NavisworksApplication()){app.DisableProgress();app.Visible=true;app.OpenFile(nav+@"\avatars\Construction_Worker\Construction Worker 01.nwd");app.AddPluginAssembly(args[0]);int result=app.ExecuteAddInPlugin("MMTools.CompatibilityTest.MHTL",args[1]);System.Threading.Thread.Sleep(55000);return result;}}
}
